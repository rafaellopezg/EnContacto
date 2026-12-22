CREATE TABLE public.relaciones_cuenta (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id),
 nombre text NOT NULL CHECK(length(btrim(nombre)) BETWEEN 2 AND 500), clave text,
 archivado boolean NOT NULL DEFAULT false, creado_por uuid, creado_en timestamptz NOT NULL DEFAULT now(), actualizado_en timestamptz NOT NULL DEFAULT now(),
 UNIQUE(organizacion_id,clave));
 CREATE UNIQUE INDEX relaciones_cuenta_nombre ON public.relaciones_cuenta(organizacion_id,lower(btrim(nombre)));
 GRANT SELECT, INSERT, UPDATE ON public.relaciones_cuenta TO authenticated;
 GRANT ALL ON public.relaciones_cuenta TO service_role;
 ALTER TABLE public.relaciones_cuenta ENABLE ROW LEVEL SECURITY;
 CREATE POLICY leer ON public.relaciones_cuenta FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion());
 CREATE POLICY insertar ON public.relaciones_cuenta FOR INSERT TO authenticated WITH CHECK(organizacion_id=public.mi_organizacion() AND public.tiene_rol('administrador'));
 CREATE POLICY editar ON public.relaciones_cuenta FOR UPDATE TO authenticated USING(organizacion_id=public.mi_organizacion() AND public.tiene_rol('administrador')) WITH CHECK(organizacion_id=public.mi_organizacion() AND public.tiene_rol('administrador'));
 CREATE TRIGGER validar BEFORE INSERT OR UPDATE ON public.relaciones_cuenta FOR EACH ROW EXECUTE FUNCTION public.validar_registro();
CREATE TABLE public.etapas_relacion (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id),
 nombre text NOT NULL CHECK(length(btrim(nombre)) BETWEEN 2 AND 500), clave text,
 archivado boolean NOT NULL DEFAULT false, creado_por uuid, creado_en timestamptz NOT NULL DEFAULT now(), actualizado_en timestamptz NOT NULL DEFAULT now(),
 UNIQUE(organizacion_id,clave));
 CREATE UNIQUE INDEX etapas_relacion_nombre ON public.etapas_relacion(organizacion_id,lower(btrim(nombre)));
 GRANT SELECT, INSERT, UPDATE ON public.etapas_relacion TO authenticated;
 GRANT ALL ON public.etapas_relacion TO service_role;
 ALTER TABLE public.etapas_relacion ENABLE ROW LEVEL SECURITY;
 CREATE POLICY leer ON public.etapas_relacion FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion());
 CREATE POLICY insertar ON public.etapas_relacion FOR INSERT TO authenticated WITH CHECK(organizacion_id=public.mi_organizacion() AND public.tiene_rol('administrador'));
 CREATE POLICY editar ON public.etapas_relacion FOR UPDATE TO authenticated USING(organizacion_id=public.mi_organizacion() AND public.tiene_rol('administrador')) WITH CHECK(organizacion_id=public.mi_organizacion() AND public.tiene_rol('administrador'));
 CREATE TRIGGER validar BEFORE INSERT OR UPDATE ON public.etapas_relacion FOR EACH ROW EXECUTE FUNCTION public.validar_registro();
INSERT INTO public.relaciones_cuenta(organizacion_id,nombre,clave)
 SELECT o.id,v.nombre,v.clave FROM public.organizaciones o CROSS JOIN (VALUES ('Cliente','cliente'),('Proveedor','proveedor'),('Otros','otros')) v(nombre,clave);
 INSERT INTO public.etapas_relacion(organizacion_id,nombre)
 SELECT o.id,v.nombre FROM public.organizaciones o CROSS JOIN (VALUES ('Prospecto'),('En desarrollo'),('Relación consolidada'),('En riesgo')) v(nombre);
 INSERT INTO public.etapas_relacion(organizacion_id,nombre)
 SELECT DISTINCT c.organizacion_id,btrim(c.etapa_relacion) FROM public.cuentas c WHERE nullif(btrim(c.etapa_relacion),'') IS NOT NULL
 ON CONFLICT DO NOTHING;
 ALTER TABLE public.cuentas ADD COLUMN relacion_id uuid REFERENCES public.relaciones_cuenta(id), ADD COLUMN etapa_relacion_id uuid REFERENCES public.etapas_relacion(id);
 CREATE INDEX cuentas_relacion_id ON public.cuentas(relacion_id);
 CREATE INDEX cuentas_etapa_relacion_id ON public.cuentas(etapa_relacion_id);
 UPDATE public.cuentas c SET relacion_id=r.id FROM public.relaciones_cuenta r WHERE r.organizacion_id=c.organizacion_id AND r.clave='cliente';
 UPDATE public.cuentas c SET etapa_relacion_id=e.id FROM public.etapas_relacion e WHERE e.organizacion_id=c.organizacion_id AND lower(btrim(c.etapa_relacion))=lower(btrim(e.nombre));
 CREATE FUNCTION public.inicializar_relaciones_etapas() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
 BEGIN
 INSERT INTO public.relaciones_cuenta(organizacion_id,nombre,clave) VALUES (NEW.id,'Cliente','cliente'),(NEW.id,'Proveedor','proveedor'),(NEW.id,'Otros','otros');
 INSERT INTO public.etapas_relacion(organizacion_id,nombre) VALUES (NEW.id,'Prospecto'),(NEW.id,'En desarrollo'),(NEW.id,'Relación consolidada'),(NEW.id,'En riesgo');
 RETURN NEW; END $$;
 REVOKE ALL ON FUNCTION public.inicializar_relaciones_etapas() FROM PUBLIC,anon,authenticated;
 CREATE TRIGGER relaciones_etapas_iniciales AFTER INSERT ON public.organizaciones FOR EACH ROW EXECUTE FUNCTION public.inicializar_relaciones_etapas();
 CREATE FUNCTION public.validar_relacion_etapa_cuenta() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
 DECLARE etapa text; ar boolean; previo uuid; BEGIN
 IF TG_OP='UPDATE' THEN previo:=OLD.relacion_id; END IF;
 IF NEW.relacion_id IS NULL AND (TG_OP='INSERT' OR previo IS NOT NULL) THEN
 SELECT id INTO NEW.relacion_id FROM public.relaciones_cuenta WHERE organizacion_id=NEW.organizacion_id AND clave='cliente' AND NOT archivado;
 END IF;
 IF NEW.relacion_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.relaciones_cuenta r WHERE r.id=NEW.relacion_id AND r.organizacion_id=NEW.organizacion_id AND (NOT r.archivado OR r.id=previo)) THEN RAISE EXCEPTION 'Selecciona una relación activa de tu empresa'; END IF;
 -- Legacy clients/imports may supply text; new forms use the stable catalog ID.
 IF TG_OP='INSERT' THEN
 IF NEW.etapa_relacion_id IS NULL AND nullif(btrim(NEW.etapa_relacion),'') IS NOT NULL THEN
 SELECT id INTO NEW.etapa_relacion_id FROM public.etapas_relacion WHERE organizacion_id=NEW.organizacion_id AND lower(btrim(nombre))=lower(btrim(NEW.etapa_relacion)) AND NOT archivado;
 IF NEW.etapa_relacion_id IS NULL THEN RAISE EXCEPTION 'Selecciona una etapa activa de tu empresa'; END IF;
 END IF;
 ELSE
 IF NEW.etapa_relacion_id IS NOT DISTINCT FROM OLD.etapa_relacion_id AND NEW.etapa_relacion IS DISTINCT FROM OLD.etapa_relacion THEN
 NEW.etapa_relacion_id:=NULL;
 IF nullif(btrim(NEW.etapa_relacion),'') IS NOT NULL THEN
 SELECT id INTO NEW.etapa_relacion_id FROM public.etapas_relacion WHERE organizacion_id=NEW.organizacion_id AND lower(btrim(nombre))=lower(btrim(NEW.etapa_relacion)) AND (NOT archivado OR id=OLD.etapa_relacion_id);
 IF NEW.etapa_relacion_id IS NULL THEN RAISE EXCEPTION 'Selecciona una etapa activa de tu empresa'; END IF;
 END IF; END IF;
 END IF;
 IF NEW.etapa_relacion_id IS NOT NULL THEN
 SELECT nombre,archivado INTO etapa,ar FROM public.etapas_relacion WHERE id=NEW.etapa_relacion_id AND organizacion_id=NEW.organizacion_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Etapa fuera de la organización'; END IF;
 IF ar THEN IF TG_OP='INSERT' THEN RAISE EXCEPTION 'Selecciona una etapa activa'; ELSIF NEW.etapa_relacion_id IS DISTINCT FROM OLD.etapa_relacion_id THEN RAISE EXCEPTION 'Selecciona una etapa activa'; END IF; END IF;
 NEW.etapa_relacion:=etapa;
 ELSE NEW.etapa_relacion:=NULL; END IF;
 RETURN NEW; END $$;
 REVOKE ALL ON FUNCTION public.validar_relacion_etapa_cuenta() FROM PUBLIC,anon,authenticated;
 CREATE TRIGGER aab_relacion_etapa BEFORE INSERT OR UPDATE ON public.cuentas FOR EACH ROW EXECUTE FUNCTION public.validar_relacion_etapa_cuenta();
 CREATE FUNCTION public.sincronizar_nombre_etapa() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
 DECLARE anterior text:=coalesce(current_setting('contacto.sistema',true),''); BEGIN
 IF NEW.nombre IS DISTINCT FROM OLD.nombre THEN
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.cuentas SET etapa_relacion=NEW.nombre WHERE etapa_relacion_id=NEW.id AND organizacion_id=NEW.organizacion_id;
 PERFORM set_config('contacto.sistema',anterior,true);
 END IF; RETURN NEW; END $$;
 REVOKE ALL ON FUNCTION public.sincronizar_nombre_etapa() FROM PUBLIC,anon,authenticated;
 CREATE TRIGGER sincronizar_nombre AFTER UPDATE OF nombre ON public.etapas_relacion FOR EACH ROW EXECUTE FUNCTION public.sincronizar_nombre_etapa();
CREATE OR REPLACE FUNCTION public.guardar_catalogo_admin(_catalogo text, _id uuid, _nombre text, _archivado boolean, _industria uuid DEFAULT NULL::uuid, _aplica text DEFAULT NULL::text, _orden integer DEFAULT 0)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
 org uuid := public.mi_organizacion();
 resultado uuid;
BEGIN
 IF org IS NULL OR NOT public.tiene_rol('administrador') THEN
  RAISE EXCEPTION 'Solo el administrador puede gestionar catálogos';
 END IF;
 IF _catalogo NOT IN ('industrias','giros','grupos','zonas','estados_mx','lineas_producto','razones','preguntas','relaciones_cuenta','etapas_relacion') THEN
  RAISE EXCEPTION 'Catálogo inválido';
 END IF;
 IF length(trim(_nombre)) < 2 OR length(trim(_nombre)) > 500 THEN
  RAISE EXCEPTION 'Revisa el nombre';
 END IF;
 IF _catalogo = 'giros' AND NOT EXISTS (
  SELECT 1 FROM public.industrias
  WHERE id = _industria AND organizacion_id = org AND (NOT archivado OR _archivado)
 ) THEN
  RAISE EXCEPTION 'Selecciona una industria activa';
 END IF;
 IF _catalogo = 'razones' AND _aplica NOT IN ('compra','no_compra') THEN
  RAISE EXCEPTION 'Selecciona a qué aplica la razón';
 END IF;

 IF _catalogo = 'industrias' THEN
  IF _id IS NULL THEN
   INSERT INTO public.industrias (organizacion_id,nombre,creado_por,archivado)
   VALUES (org,trim(_nombre),auth.uid(),_archivado) RETURNING id INTO resultado;
  ELSE
   UPDATE public.industrias SET nombre=trim(_nombre),archivado=_archivado
   WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado;
  END IF;
 ELSIF _catalogo = 'giros' THEN
  IF _id IS NULL THEN
   INSERT INTO public.giros (organizacion_id,nombre,creado_por,archivado,industria_id)
   VALUES (org,trim(_nombre),auth.uid(),_archivado,_industria) RETURNING id INTO resultado;
  ELSE
   UPDATE public.giros SET nombre=trim(_nombre),archivado=_archivado,industria_id=_industria
   WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado;
  END IF;
 ELSIF _catalogo = 'grupos' THEN
  IF _id IS NULL THEN
   INSERT INTO public.grupos (organizacion_id,nombre,creado_por,archivado)
   VALUES (org,trim(_nombre),auth.uid(),_archivado) RETURNING id INTO resultado;
  ELSE
   UPDATE public.grupos SET nombre=trim(_nombre),archivado=_archivado
   WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado;
  END IF;
 ELSIF _catalogo = 'zonas' THEN
  IF _id IS NULL THEN
   INSERT INTO public.zonas (organizacion_id,nombre,creado_por,archivado)
   VALUES (org,trim(_nombre),auth.uid(),_archivado) RETURNING id INTO resultado;
  ELSE
   UPDATE public.zonas SET nombre=trim(_nombre),archivado=_archivado
   WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado;
  END IF;
 ELSIF _catalogo = 'estados_mx' THEN
  IF _id IS NULL THEN
   INSERT INTO public.estados_mx (organizacion_id,nombre,creado_por,archivado)
   VALUES (org,trim(_nombre),auth.uid(),_archivado) RETURNING id INTO resultado;
  ELSE
   UPDATE public.estados_mx SET nombre=trim(_nombre),archivado=_archivado
   WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado;
  END IF;
 ELSIF _catalogo = 'lineas_producto' THEN
  IF _id IS NULL THEN
   INSERT INTO public.lineas_producto (organizacion_id,nombre,creado_por,archivado)
   VALUES (org,trim(_nombre),auth.uid(),_archivado) RETURNING id INTO resultado;
  ELSE
   UPDATE public.lineas_producto SET nombre=trim(_nombre),archivado=_archivado
   WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado;
  END IF;
 ELSIF _catalogo = 'razones' THEN
  IF _id IS NULL THEN
   INSERT INTO public.razones (organizacion_id,nombre,creado_por,archivado,aplica_a)
   VALUES (org,trim(_nombre),auth.uid(),_archivado,_aplica) RETURNING id INTO resultado;
  ELSE
   UPDATE public.razones SET nombre=trim(_nombre),archivado=_archivado,aplica_a=_aplica
   WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado;
  END IF;
 ELSIF _catalogo = 'relaciones_cuenta' THEN
 IF _id IS NULL THEN INSERT INTO public.relaciones_cuenta(organizacion_id,nombre,creado_por,archivado) VALUES(org,trim(_nombre),auth.uid(),_archivado) RETURNING id INTO resultado;
 ELSE UPDATE public.relaciones_cuenta SET nombre=trim(_nombre),archivado=_archivado WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado; END IF;
 ELSIF _catalogo = 'etapas_relacion' THEN
 IF _id IS NULL THEN INSERT INTO public.etapas_relacion(organizacion_id,nombre,creado_por,archivado) VALUES(org,trim(_nombre),auth.uid(),_archivado) RETURNING id INTO resultado;
 ELSE UPDATE public.etapas_relacion SET nombre=trim(_nombre),archivado=_archivado WHERE id=_id AND organizacion_id=org RETURNING id INTO resultado; END IF;
 ELSE
  IF _id IS NULL THEN
   INSERT INTO public.preguntas (organizacion_id,texto,creado_por,archivado,origen,orden)
   VALUES (org,trim(_nombre),auth.uid(),_archivado,'plantilla',_orden) RETURNING id INTO resultado;
  ELSE
   UPDATE public.preguntas SET texto=trim(_nombre),archivado=_archivado,orden=_orden
   WHERE id=_id AND organizacion_id=org AND origen='plantilla' RETURNING id INTO resultado;
  END IF;
 END IF;

 IF resultado IS NULL THEN
  RAISE EXCEPTION 'Registro no disponible';
 END IF;
 RETURN resultado;
END
$function$;
CREATE OR REPLACE FUNCTION public.listar_catalogos_admin()
 RETURNS TABLE(catalogo text, id uuid, nombre text, archivado boolean, industria_id uuid, aplica_a text, orden integer)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE org uuid := public.mi_organizacion();
BEGIN
 IF org IS NULL OR auth.uid() IS NULL OR NOT public.tiene_rol('administrador') THEN
  RAISE EXCEPTION 'Solo el administrador puede gestionar catálogos';
 END IF;
 RETURN QUERY
 SELECT r.catalogo,r.id,r.nombre,r.archivado,r.industria_id,r.aplica_a,r.orden
 FROM (
  SELECT 'industrias'::text AS catalogo,i.id,i.nombre,i.archivado,NULL::uuid AS industria_id,NULL::text AS aplica_a,NULL::integer AS orden FROM public.industrias i WHERE i.organizacion_id=org
  UNION ALL SELECT 'giros'::text,g.id,g.nombre,g.archivado,g.industria_id,NULL::text,NULL::integer FROM public.giros g WHERE g.organizacion_id=org
  UNION ALL SELECT 'grupos'::text,g.id,g.nombre,g.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.grupos g WHERE g.organizacion_id=org
  UNION ALL SELECT 'zonas'::text,z.id,z.nombre,z.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.zonas z WHERE z.organizacion_id=org
  UNION ALL SELECT 'estados_mx'::text,e.id,e.nombre,e.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.estados_mx e WHERE e.organizacion_id=org
  UNION ALL SELECT 'lineas_producto'::text,l.id,l.nombre,l.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.lineas_producto l WHERE l.organizacion_id=org
  UNION ALL SELECT 'razones'::text,r.id,r.nombre,r.archivado,NULL::uuid,r.aplica_a,NULL::integer FROM public.razones r WHERE r.organizacion_id=org
  UNION ALL SELECT 'preguntas'::text,p.id,p.texto,p.archivado,NULL::uuid,NULL::text,p.orden FROM public.preguntas p WHERE p.organizacion_id=org AND p.origen='plantilla'
  UNION ALL SELECT 'relaciones_cuenta'::text,e.id,e.nombre,e.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.relaciones_cuenta e WHERE e.organizacion_id=org
  UNION ALL SELECT 'etapas_relacion'::text,e.id,e.nombre,e.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.etapas_relacion e WHERE e.organizacion_id=org
 ) r ORDER BY r.catalogo,r.nombre;
END
$function$;
CREATE OR REPLACE FUNCTION public.limpiar_tenant(_org uuid, _confirmacion text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
 DELETE FROM public.relaciones_cuenta WHERE organizacion_id=_org;
 DELETE FROM public.etapas_relacion WHERE organizacion_id=_org;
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
END $function$;
