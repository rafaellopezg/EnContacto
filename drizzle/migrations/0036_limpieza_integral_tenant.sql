CREATE TABLE public.ia_consumo_conservado (
 organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id),
 mes date NOT NULL,
 solicitudes integer NOT NULL CHECK (solicitudes >= 0),
 actualizado_en timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (organizacion_id, mes)
);
REVOKE ALL ON public.ia_consumo_conservado FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ia_consumo_conservado TO service_role;
ALTER TABLE public.ia_consumo_conservado ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.tenant_limpiezas (
 organizacion_id uuid PRIMARY KEY REFERENCES public.organizaciones(id),
 perfiles uuid[] NOT NULL DEFAULT '{}',
 creado_en timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.tenant_limpiezas FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.tenant_limpiezas TO service_role;
ALTER TABLE public.tenant_limpiezas ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.estado_ia() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o uuid:=public.mi_organizacion(); c public.ia_configuracion; n integer;
BEGIN
 IF o IS NULL THEN RAISE EXCEPTION 'Sin acceso a empresa activa'; END IF;
 SELECT * INTO c FROM public.ia_configuracion WHERE organizacion_id=o;
 SELECT count(*) + COALESCE((SELECT h.solicitudes FROM public.ia_consumo_conservado h WHERE h.organizacion_id=o AND h.mes=date_trunc('month',public.hoy_mx()::timestamp)::date),0) INTO n
 FROM public.ia_solicitudes WHERE organizacion_id=o AND fecha >= (date_trunc('month',public.hoy_mx()::timestamp) AT TIME ZONE 'America/Mexico_City');
 RETURN jsonb_build_object('activa',c.activa,'preparar_visita',c.preparar_visita,'transcribir_voz',c.transcribir_voz,'cuota_mensual',c.cuota_mensual,'consumidas',n,'pausa',c.pausa);
END $$;
REVOKE ALL ON FUNCTION public.estado_ia() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.estado_ia() TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.reservar_ia(_id uuid,_cuenta uuid,_funcion text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o uuid:=public.mi_organizacion(); c public.ia_configuracion; n integer;
BEGIN
 IF o IS NULL THEN RAISE EXCEPTION 'Sin acceso a empresa activa'; END IF;
 IF _funcion NOT IN('preparar_visita','transcribir_voz') THEN RAISE EXCEPTION 'Función no autorizada'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.cuentas WHERE id=_cuenta AND organizacion_id=o AND NOT archivado) THEN RAISE EXCEPTION 'Cuenta no disponible'; END IF;
 IF _funcion='transcribir_voz' AND NOT public.puede_operar_cuenta(_cuenta) THEN RAISE EXCEPTION 'Sin permiso para registrar una interacción'; END IF;
 SELECT * INTO c FROM public.ia_configuracion WHERE organizacion_id=o FOR UPDATE;
 IF NOT FOUND OR NOT c.activa THEN RAISE EXCEPTION 'IA desactivada para esta empresa'; END IF;
 IF c.pausa IS NOT NULL THEN RAISE EXCEPTION 'IA pausada: requiere revisión del superadministrador'; END IF;
 IF (_funcion='preparar_visita' AND NOT c.preparar_visita) OR (_funcion='transcribir_voz' AND NOT c.transcribir_voz) THEN RAISE EXCEPTION 'Función de IA desactivada'; END IF;
 IF EXISTS(SELECT 1 FROM public.ia_solicitudes WHERE id=_id) THEN RAISE EXCEPTION 'Esta solicitud ya fue iniciada; no se repetirá'; END IF;
 SELECT count(*) + COALESCE((SELECT h.solicitudes FROM public.ia_consumo_conservado h WHERE h.organizacion_id=o AND h.mes=date_trunc('month',public.hoy_mx()::timestamp)::date),0) INTO n
 FROM public.ia_solicitudes WHERE organizacion_id=o AND fecha >= (date_trunc('month',public.hoy_mx()::timestamp) AT TIME ZONE 'America/Mexico_City');
 IF n>=c.cuota_mensual THEN RAISE EXCEPTION 'Cuota mensual de IA agotada'; END IF;
 IF EXISTS(SELECT 1 FROM public.ia_solicitudes WHERE perfil_id=auth.uid() AND cuenta_id=_cuenta AND funcion=_funcion AND estado='en_curso') THEN RAISE EXCEPTION 'Ya hay una solicitud en curso para esta cuenta'; END IF;
 INSERT INTO public.ia_solicitudes(id,organizacion_id,perfil_id,cuenta_id,funcion,modelo) VALUES(_id,o,auth.uid(),_cuenta,_funcion,CASE WHEN _funcion='preparar_visita' THEN 'openai/gpt-6-astra' ELSE 'openai/gpt-transcribe' END);
 RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.reservar_ia(uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reservar_ia(uuid,uuid,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.consultar_control_ia(_org uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE global boolean:=public.es_superadmin(); propia uuid:=public.mi_organizacion(); configs jsonb; usos jsonb; cambios jsonb;
BEGIN
 IF NOT global AND (propia IS NULL OR NOT public.tiene_rol('administrador')) THEN RAISE EXCEPTION 'Solo administradores pueden consultar el uso de IA'; END IF;
 IF NOT global AND _org IS NOT NULL AND _org<>propia THEN RAISE EXCEPTION 'No puedes consultar otra empresa'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.nombre),'[]') INTO configs FROM(
  SELECT c.*,o.nombre,(
   (SELECT count(*) FROM public.ia_solicitudes s WHERE s.organizacion_id=c.organizacion_id AND s.fecha >= (date_trunc('month',public.hoy_mx()::timestamp) AT TIME ZONE 'America/Mexico_City'))
   + COALESCE((SELECT h.solicitudes FROM public.ia_consumo_conservado h WHERE h.organizacion_id=c.organizacion_id AND h.mes=date_trunc('month',public.hoy_mx()::timestamp)::date),0)
  ) AS consumidas
  FROM public.ia_configuracion c JOIN public.organizaciones o ON o.id=c.organizacion_id
  WHERE NOT o.archivado AND (global OR o.id=propia) AND (_org IS NULL OR o.id=_org)
 ) t;
 SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.fecha DESC),'[]') INTO usos FROM(
  SELECT s.*,p.nombre AS usuario,c.nombre AS cuenta,o.nombre AS empresa FROM public.ia_solicitudes s JOIN public.profiles p ON p.id=s.perfil_id JOIN public.cuentas c ON c.id=s.cuenta_id JOIN public.organizaciones o ON o.id=s.organizacion_id
  WHERE (global OR s.organizacion_id=propia) AND (_org IS NULL OR s.organizacion_id=_org) ORDER BY s.fecha DESC,s.id LIMIT 500
 ) t;
 SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.fecha DESC),'[]') INTO cambios FROM(
  SELECT a.*,p.nombre AS usuario,o.nombre AS empresa FROM public.ia_config_cambios a JOIN public.profiles p ON p.id=a.perfil_id JOIN public.organizaciones o ON o.id=a.organizacion_id
  WHERE (global OR a.organizacion_id=propia) AND (_org IS NULL OR a.organizacion_id=_org) ORDER BY a.fecha DESC LIMIT 100
 ) t;
 RETURN jsonb_build_object('configuraciones',configs,'solicitudes',usos,'cambios',cambios);
END $$;
REVOKE ALL ON FUNCTION public.consultar_control_ia(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.consultar_control_ia(uuid) TO authenticated,service_role;

CREATE FUNCTION public.limpiar_tenant(_org uuid,_confirmacion text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 responsable record;
 _perfiles uuid[];
 _existentes uuid[];
 _responsable_conservado boolean:=false;
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede limpiar tenants'; END IF;
 IF _confirmacion IS DISTINCT FROM 'LIMPIAR' THEN RAISE EXCEPTION 'Escribe LIMPIAR en mayúsculas para confirmar'; END IF;
 PERFORM 1 FROM public.organizaciones WHERE id=_org AND NOT archivado FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Organización no encontrada'; END IF;

 SELECT l.perfiles INTO _existentes FROM public.tenant_limpiezas l WHERE l.organizacion_id=_org FOR UPDATE;
 IF FOUND THEN
  RETURN jsonb_build_object('perfiles',(SELECT COALESCE(jsonb_agg(u.id),'[]'::jsonb) FROM unnest(_existentes) AS u(id)));
 END IF;

 PERFORM 1 FROM public.ia_configuracion WHERE organizacion_id=_org FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.ia_solicitudes WHERE organizacion_id=_org AND estado='en_curso') THEN
  RAISE EXCEPTION 'Espera a que terminen las solicitudes de IA en curso antes de limpiar';
 END IF;
 SELECT * INTO responsable FROM public.responsable_tenant(_org);
 _responsable_conservado := responsable.correo IS NOT NULL AND EXISTS(
  SELECT 1 FROM public.profiles p JOIN public.superadministradores s ON s.perfil_id=p.id
  WHERE p.organizacion_id=_org AND lower(p.correo)=lower(responsable.correo)
 );

 INSERT INTO public.ia_consumo_conservado(organizacion_id,mes,solicitudes)
 SELECT s.organizacion_id,date_trunc('month',s.fecha AT TIME ZONE 'America/Mexico_City')::date,count(*)
 FROM public.ia_solicitudes s WHERE s.organizacion_id=_org
 GROUP BY s.organizacion_id,date_trunc('month',s.fecha AT TIME ZONE 'America/Mexico_City')::date
 ON CONFLICT (organizacion_id,mes) DO UPDATE SET solicitudes=public.ia_consumo_conservado.solicitudes+EXCLUDED.solicitudes,actualizado_en=now();

 SELECT COALESCE(array_agg(p.id),'{}'::uuid[]) INTO _perfiles FROM public.profiles p
 WHERE p.organizacion_id=_org AND NOT EXISTS(SELECT 1 FROM public.superadministradores s WHERE s.perfil_id=p.id);

 DELETE FROM public.respuestas WHERE organizacion_id=_org;
 DELETE FROM public.compromisos WHERE organizacion_id=_org;
 DELETE FROM public.transacciones WHERE organizacion_id=_org;
 DELETE FROM public.interaccion_personas WHERE organizacion_id=_org;
 DELETE FROM public.adjuntos WHERE organizacion_id=_org;
 DELETE FROM public.usos_nota WHERE organizacion_id=_org;
 DELETE FROM public.aperturas_ficha WHERE organizacion_id=_org;
 DELETE FROM public.envios_resumen WHERE organizacion_id=_org;
 DELETE FROM public.vistas_razones WHERE organizacion_id=_org;
 DELETE FROM public.relaciones_internas WHERE organizacion_id=_org;
 DELETE FROM public.coberturas WHERE organizacion_id=_org;
 DELETE FROM public.ia_config_cambios WHERE organizacion_id=_org;
 DELETE FROM public.ia_solicitudes WHERE organizacion_id=_org;
 DELETE FROM public.interacciones WHERE organizacion_id=_org;
 DELETE FROM public.nota_cuentas WHERE organizacion_id=_org;
 DELETE FROM public.nota_industrias WHERE organizacion_id=_org;
 DELETE FROM public.nota_personas WHERE organizacion_id=_org;
 DELETE FROM public.notas WHERE organizacion_id=_org;
 DELETE FROM public.personas WHERE organizacion_id=_org;
 DELETE FROM public.preguntas WHERE organizacion_id=_org;
 DELETE FROM public.cuentas WHERE organizacion_id=_org;
 DELETE FROM public.giros WHERE organizacion_id=_org;
 DELETE FROM public.grupos WHERE organizacion_id=_org;
 DELETE FROM public.zonas WHERE organizacion_id=_org;
 DELETE FROM public.estados_mx WHERE organizacion_id=_org;
 DELETE FROM public.lineas_producto WHERE organizacion_id=_org;
 DELETE FROM public.razones WHERE organizacion_id=_org;
 DELETE FROM public.industrias WHERE organizacion_id=_org;
 DELETE FROM public.invitaciones WHERE organizacion_id=_org;
 DELETE FROM public.usuario_roles r WHERE r.organizacion_id=_org AND NOT EXISTS(SELECT 1 FROM public.superadministradores s WHERE s.perfil_id=r.perfil_id);
 DELETE FROM public.profiles p WHERE p.organizacion_id=_org AND NOT EXISTS(SELECT 1 FROM public.superadministradores s WHERE s.perfil_id=p.id);

 IF responsable.correo IS NOT NULL AND NOT _responsable_conservado THEN
  INSERT INTO public.invitaciones(organizacion_id,nombre,correo,roles,estado,creado_por)
  VALUES(_org,responsable.nombre,responsable.correo,ARRAY['administrador'],'pendiente',auth.uid());
 END IF;

 INSERT INTO public.tenant_limpiezas(organizacion_id,perfiles) VALUES(_org,_perfiles);
 RETURN jsonb_build_object('perfiles',(SELECT COALESCE(jsonb_agg(u.id),'[]'::jsonb) FROM unnest(_perfiles) AS u(id)));
END $$;
REVOKE ALL ON FUNCTION public.limpiar_tenant(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.limpiar_tenant(uuid,text) TO authenticated,service_role;

CREATE FUNCTION public.finalizar_limpieza_tenant(_org uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 DELETE FROM public.tenant_limpiezas WHERE organizacion_id=_org;
$$;
REVOKE ALL ON FUNCTION public.finalizar_limpieza_tenant(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalizar_limpieza_tenant(uuid) TO service_role;