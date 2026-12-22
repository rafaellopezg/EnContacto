CREATE TABLE public.usuario_relaciones_visibles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE,
 perfil_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 relacion_id uuid NOT NULL REFERENCES public.relaciones_cuenta(id) ON DELETE CASCADE,
 creado_por uuid DEFAULT auth.uid(),
 creado_en timestamptz NOT NULL DEFAULT now(),
 UNIQUE(perfil_id,relacion_id)
);
CREATE INDEX usuario_relaciones_visibles_org_idx ON public.usuario_relaciones_visibles(organizacion_id);
CREATE INDEX usuario_relaciones_visibles_relacion_idx ON public.usuario_relaciones_visibles(relacion_id);
GRANT SELECT ON public.usuario_relaciones_visibles TO authenticated;
GRANT ALL ON public.usuario_relaciones_visibles TO service_role;
ALTER TABLE public.usuario_relaciones_visibles ENABLE ROW LEVEL SECURITY;
CREATE POLICY lectura_administrativa_o_propia ON public.usuario_relaciones_visibles FOR SELECT TO authenticated
 USING(organizacion_id=public.mi_organizacion() AND (perfil_id=auth.uid() OR public.tiene_rol('administrador')));

CREATE FUNCTION public.visibilidad_restringida(_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT _org=public.mi_organizacion()
  AND (public.tiene_rol('ejecutivo') OR public.tiene_rol('analista'))
  AND NOT (public.tiene_rol('administrador') OR public.tiene_rol('director'))
  AND EXISTS(SELECT 1 FROM public.usuario_relaciones_visibles u WHERE u.perfil_id=auth.uid() AND u.organizacion_id=_org);
$$;
REVOKE ALL ON FUNCTION public.visibilidad_restringida(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.puede_ver_relacion(_org uuid,_relacion uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT _org=public.mi_organizacion() AND (
  NOT public.visibilidad_restringida(_org)
  OR EXISTS(SELECT 1 FROM public.usuario_relaciones_visibles u WHERE u.perfil_id=auth.uid() AND u.organizacion_id=_org AND u.relacion_id=_relacion)
 );
$$;
CREATE FUNCTION public.puede_ver_cuenta(_cuenta uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.cuentas; BEGIN
 SELECT * INTO c FROM public.cuentas WHERE id=_cuenta AND organizacion_id=public.mi_organizacion();
 IF NOT FOUND THEN RETURN false; END IF;
 RETURN public.puede_ver_relacion(c.organizacion_id,c.relacion_id);
END $$;
CREATE FUNCTION public.puede_ver_persona(_persona uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.puede_ver_cuenta(p.cuenta_id) FROM public.personas p WHERE p.id=_persona AND p.organizacion_id=public.mi_organizacion();
$$;
CREATE FUNCTION public.puede_ver_interaccion(_interaccion uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.puede_ver_cuenta(i.cuenta_id) FROM public.interacciones i WHERE i.id=_interaccion AND i.organizacion_id=public.mi_organizacion();
$$;
CREATE FUNCTION public.puede_ver_nota(_nota uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid; BEGIN
 SELECT organizacion_id INTO org FROM public.notas WHERE id=_nota AND organizacion_id=public.mi_organizacion();
 IF org IS NULL THEN RETURN false; END IF;
 IF NOT public.visibilidad_restringida(org) THEN RETURN true; END IF;
 RETURN NOT EXISTS(
  SELECT 1 FROM public.nota_cuentas nc JOIN public.cuentas c ON c.id=nc.cuenta_id
  WHERE nc.nota_id=_nota AND NOT nc.archivado AND NOT public.puede_ver_relacion(c.organizacion_id,c.relacion_id)
 ) AND NOT EXISTS(
  SELECT 1 FROM public.nota_personas np JOIN public.personas p ON p.id=np.persona_id JOIN public.cuentas c ON c.id=p.cuenta_id
  WHERE np.nota_id=_nota AND NOT np.archivado AND NOT public.puede_ver_relacion(c.organizacion_id,c.relacion_id)
 );
END $$;
CREATE FUNCTION public.puede_ver_adjunto(_tipo text,_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE c uuid; BEGIN
 IF _tipo='cuentas' THEN RETURN public.puede_ver_cuenta(_id); END IF;
 IF _tipo='notas' THEN RETURN public.puede_ver_nota(_id); END IF;
 c:=public.cuenta_de_registro('adjuntos',jsonb_build_object('entidad_tipo',_tipo,'entidad_id',_id));
 RETURN c IS NOT NULL AND public.puede_ver_cuenta(c);
END $$;
CREATE FUNCTION public.puede_ver_archivo(_ruta text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE partes text[]; BEGIN
 partes:=string_to_array(_ruta,'/');
 IF array_length(partes,1)<3 OR partes[1] IS DISTINCT FROM public.mi_organizacion()::text THEN RETURN false; END IF;
 IF partes[2]='notas' THEN
  RETURN EXISTS(SELECT 1 FROM public.adjuntos a WHERE a.ruta_storage=_ruta AND a.entidad_tipo='notas' AND NOT a.archivado AND public.puede_ver_nota(a.entidad_id));
 END IF;
 IF partes[2] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN false; END IF;
 RETURN public.puede_ver_cuenta(partes[2]::uuid);
END $$;
DO $$ DECLARE n text; BEGIN
 FOREACH n IN ARRAY ARRAY['puede_ver_cuenta','puede_ver_persona','puede_ver_interaccion','puede_ver_nota'] LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION public.%I(uuid) FROM PUBLIC,anon',n);
  EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(uuid) TO authenticated,service_role',n);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.puede_ver_relacion(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.puede_ver_relacion(uuid,uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.puede_ver_adjunto(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.puede_ver_adjunto(text,uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.puede_ver_archivo(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.puede_ver_archivo(text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.puede_editar_cuenta(_cuenta_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.cuentas c WHERE c.id=_cuenta_id AND c.organizacion_id=public.mi_organizacion() AND NOT c.archivado AND public.puede_ver_cuenta(c.id)
 AND (auth.uid() IN(c.titular_id,c.respaldo_id) OR EXISTS(SELECT 1 FROM public.coberturas co WHERE co.organizacion_id=c.organizacion_id AND NOT co.archivado AND co.ausente_id IN(c.titular_id,c.respaldo_id) AND co.cubre_id=auth.uid() AND (now() AT TIME ZONE 'America/Mexico_City')::date BETWEEN co.fecha_inicio AND co.fecha_fin)));
$$;
CREATE OR REPLACE FUNCTION public.puede_operar_cuenta(_cuenta_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.cuentas WHERE id=_cuenta_id AND organizacion_id=public.mi_organizacion() AND NOT archivado AND public.puede_ver_cuenta(id))
 AND (public.tiene_rol('administrador') OR public.tiene_rol('director') OR (public.tiene_rol('ejecutivo') AND public.puede_editar_cuenta(_cuenta_id)));
$$;
CREATE OR REPLACE FUNCTION public.puede_escribir(_tabla text,_registro jsonb,_inserta boolean) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE c uuid; BEGIN
 IF (_registro->>'organizacion_id')::uuid IS DISTINCT FROM public.mi_organizacion() THEN RETURN false; END IF;
 c:=public.cuenta_de_registro(_tabla,_registro);
 IF c IS NOT NULL AND NOT public.puede_ver_cuenta(c) THEN RETURN false; END IF;
 IF _tabla='cuentas' AND NOT public.puede_ver_relacion((_registro->>'organizacion_id')::uuid,(_registro->>'relacion_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='notas' AND NOT _inserta AND NOT public.puede_ver_nota((_registro->>'id')::uuid) THEN RETURN false; END IF;
 IF _tabla IN('nota_industrias','usos_nota') AND NOT public.puede_ver_nota((_registro->>'nota_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='adjuntos' AND _registro->>'entidad_tipo'='notas' AND NOT public.puede_ver_nota((_registro->>'entidad_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='grupos' AND _inserta THEN RETURN public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista'); END IF;
 IF _tabla IN('industrias','giros','zonas','grupos','estados_mx','lineas_producto','razones','organizaciones') THEN RETURN public.tiene_rol('administrador'); END IF;
 IF _tabla='coberturas' OR (_tabla='preguntas' AND _registro->>'origen'='plantilla') THEN RETURN public.tiene_rol('administrador') OR public.tiene_rol('director'); END IF;
 IF public.tiene_rol('administrador') OR public.tiene_rol('director') THEN RETURN true; END IF;
 IF public.tiene_rol('analista') AND _tabla IN('cuentas','personas','relaciones_internas','notas','nota_cuentas','nota_personas','nota_industrias') THEN RETURN true; END IF;
 IF public.tiene_rol('analista') AND _tabla='adjuntos' AND _registro->>'entidad_tipo' IN('cuentas','personas','notas') THEN RETURN true; END IF;
 IF _tabla IN('notas','nota_industrias') THEN RETURN false; END IF;
 IF _inserta AND _tabla='cuentas' THEN RETURN public.tiene_rol('ejecutivo') AND auth.uid() IN((_registro->>'titular_id')::uuid,(_registro->>'respaldo_id')::uuid) AND (_registro->>'creado_por')::uuid=auth.uid(); END IF;
 RETURN public.tiene_rol('ejecutivo') AND public.puede_editar_cuenta(c) AND ((_registro->>'creado_por')::uuid=auth.uid() OR (NOT _inserta AND public.es_titular(c)));
END $$;

CREATE OR REPLACE FUNCTION public.crear_nota(_datos jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid:=public.mi_organizacion(); nid uuid; t text:=_datos->>'tipo'; gestor boolean:=public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista');
 ind jsonb:=coalesce(_datos->'industrias','[]'::jsonb); cts jsonb:=coalesce(_datos->'cuentas','[]'::jsonb); pers jsonb:=coalesce(_datos->'personas','[]'::jsonb); v uuid;
BEGIN
 IF org IS NULL THEN RAISE EXCEPTION 'Sin organización'; END IF;
 IF jsonb_array_length(ind)+jsonb_array_length(cts)+jsonb_array_length(pers)=0 THEN RAISE EXCEPTION 'Liga la nota al menos a una industria, cuenta o persona'; END IF;
 IF NOT gestor THEN
  IF NOT public.tiene_rol('ejecutivo') OR jsonb_array_length(ind)>0 THEN RAISE EXCEPTION 'No puedes crear esta nota'; END IF;
  FOR v IN SELECT p::uuid FROM jsonb_array_elements_text(cts) p LOOP IF NOT public.puede_editar_cuenta(v) THEN RAISE EXCEPTION 'Solo puedes ligar notas a tus cuentas'; END IF; END LOOP;
  FOR v IN SELECT pe.cuenta_id FROM jsonb_array_elements_text(pers) p JOIN public.personas pe ON pe.id=p::uuid LOOP IF NOT public.puede_editar_cuenta(v) THEN RAISE EXCEPTION 'Solo puedes ligar notas a personas de tus cuentas'; END IF; END LOOP;
 END IF;
 FOR v IN SELECT p::uuid FROM jsonb_array_elements_text(cts) p LOOP IF NOT public.puede_ver_cuenta(v) THEN RAISE EXCEPTION 'No puedes ligar notas a esta relación de cuenta'; END IF; END LOOP;
 FOR v IN SELECT pe.cuenta_id FROM jsonb_array_elements_text(pers) p JOIN public.personas pe ON pe.id=p::uuid LOOP IF NOT public.puede_ver_cuenta(v) THEN RAISE EXCEPTION 'No puedes ligar notas a personas de esta relación de cuenta'; END IF; END LOOP;
 INSERT INTO public.notas(organizacion_id,tipo,titulo,contenido,fuente,enlace,fecha_ultima_validacion,estado_riesgo,creado_por)
 VALUES(org,t,trim(_datos->>'titulo'),nullif(trim(coalesce(_datos->>'contenido','')),''),nullif(trim(coalesce(_datos->>'fuente','')),''),nullif(trim(coalesce(_datos->>'enlace','')),''),CASE WHEN t IN('historia_relacion','como_compra','preferencias','ventaja_competitiva') THEN public.hoy_mx() END,CASE WHEN t='riesgo' THEN 'abierto' END,auth.uid()) RETURNING id INTO nid;
 INSERT INTO public.nota_industrias(organizacion_id,nota_id,industria_id,creado_por) SELECT org,nid,p::uuid,auth.uid() FROM jsonb_array_elements_text(ind) p;
 INSERT INTO public.nota_cuentas(organizacion_id,nota_id,cuenta_id,creado_por) SELECT org,nid,p::uuid,auth.uid() FROM jsonb_array_elements_text(cts) p;
 INSERT INTO public.nota_personas(organizacion_id,nota_id,persona_id,creado_por) SELECT org,nid,p::uuid,auth.uid() FROM jsonb_array_elements_text(pers) p;
 RETURN nid;
END $$;
CREATE OR REPLACE FUNCTION public.usar_nota(_nota uuid,_accion text,_persona uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid:=public.mi_organizacion(); BEGIN
 IF _accion NOT IN('usada','descartada') THEN RAISE EXCEPTION 'Acción inválida'; END IF;
 IF NOT public.puede_ver_nota(_nota) OR NOT EXISTS(SELECT 1 FROM public.notas WHERE id=_nota AND organizacion_id=org AND NOT archivado) THEN RAISE EXCEPTION 'Nota no encontrada'; END IF;
 IF _persona IS NOT NULL AND(NOT public.puede_ver_persona(_persona) OR NOT EXISTS(SELECT 1 FROM public.personas WHERE id=_persona AND organizacion_id=org)) THEN RAISE EXCEPTION 'Persona no encontrada'; END IF;
 INSERT INTO public.usos_nota(organizacion_id,nota_id,perfil_id,persona_id,accion,fecha,creado_por) VALUES(org,_nota,auth.uid(),_persona,_accion,now(),auth.uid());
END $$;
CREATE OR REPLACE FUNCTION public.cumplir_compromiso_con_evidencia(_id uuid,_evidencia text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.compromisos; prev text:=current_setting('contacto.sistema',true); texto text:=btrim(coalesce(_evidencia,'')); BEGIN
 IF char_length(texto)<5 OR char_length(texto)>2000 THEN RAISE EXCEPTION 'Describe la evidencia de cumplimiento, entre 5 y 2000 caracteres'; END IF;
 SELECT * INTO r FROM public.compromisos WHERE id=_id AND organizacion_id=public.mi_organizacion() AND NOT archivado FOR UPDATE;
 IF NOT FOUND OR NOT public.puede_ver_cuenta(r.cuenta_id) THEN RAISE EXCEPTION 'Compromiso no encontrado'; END IF;
 IF r.estado='cumplido' THEN RAISE EXCEPTION 'El compromiso ya está cumplido'; END IF;
 IF NOT(r.responsable_id=auth.uid() OR public.es_titular(r.cuenta_id) OR public.tiene_rol('administrador') OR public.tiene_rol('director')) THEN RAISE EXCEPTION 'Solo el responsable o el titular puede marcarlo cumplido'; END IF;
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.compromisos SET estado='cumplido',evidencia_cumplimiento=texto,cumplido_en=now(),cumplido_por=auth.uid() WHERE id=r.id;
 PERFORM set_config('contacto.sistema',coalesce(prev,''),true);
END $$;
CREATE OR REPLACE FUNCTION public.importar_cuenta(_datos jsonb,_industria text,_grupo text,_titular_vacio boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid:=public.mi_organizacion(); ind uuid; gru uuid; titular uuid; nueva uuid; relacion uuid; c public.cuentas; industria text:=btrim(coalesce(_industria,'')); grupo text:=btrim(coalesce(_grupo,'')); BEGIN
 IF org IS NULL OR NOT(public.tiene_rol('administrador') OR public.tiene_rol('analista')) THEN RAISE EXCEPTION 'Solo administradores y analistas pueden importar'; END IF;
 IF length(industria)<2 OR length(industria)>500 THEN RAISE EXCEPTION 'La industria debe tener entre 2 y 500 caracteres'; END IF;
 IF grupo<>'' AND(length(grupo)<2 OR length(grupo)>500) THEN RAISE EXCEPTION 'El grupo debe tener entre 2 y 500 caracteres'; END IF;
 c:=jsonb_populate_record(NULL::public.cuentas,_datos);
 IF c.nombre IS NULL OR length(btrim(c.nombre))<2 OR length(c.nombre)>160 THEN RAISE EXCEPTION 'Escribe el nombre de la cuenta'; END IF;
 relacion:=c.relacion_id;
 IF relacion IS NULL THEN SELECT id INTO relacion FROM public.relaciones_cuenta WHERE organizacion_id=org AND clave='cliente' AND NOT archivado; END IF;
 IF NOT public.puede_ver_relacion(org,relacion) THEN RAISE EXCEPTION 'No puedes importar cuentas de esta relación'; END IF;
 IF _titular_vacio THEN SELECT a.id INTO titular FROM public.administrador_importacion() a; ELSE titular:=c.titular_id; END IF;
 IF titular IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=titular AND p.organizacion_id=org AND p.activo AND NOT p.archivado) THEN RAISE EXCEPTION 'No hay un titular activo válido en la empresa'; END IF;
 IF c.respaldo_id IS NOT NULL AND(c.respaldo_id=titular OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=c.respaldo_id AND p.organizacion_id=org AND p.activo AND NOT p.archivado)) THEN RAISE EXCEPTION 'El respaldo debe ser activo y distinto del titular'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('importar-cuenta:'||org::text,0));
 SELECT i.id INTO ind FROM public.industrias i WHERE i.organizacion_id=org AND NOT i.archivado AND lower(btrim(i.nombre))=lower(industria) ORDER BY i.creado_en,i.id LIMIT 1;
 IF ind IS NULL THEN INSERT INTO public.industrias(organizacion_id,nombre,creado_por) VALUES(org,industria,auth.uid()) RETURNING id INTO ind; END IF;
 IF grupo<>'' THEN SELECT g.id INTO gru FROM public.grupos g WHERE g.organizacion_id=org AND NOT g.archivado AND lower(btrim(g.nombre))=lower(grupo) ORDER BY g.creado_en,g.id LIMIT 1; END IF;
 IF grupo<>'' AND gru IS NULL THEN INSERT INTO public.grupos(organizacion_id,nombre,creado_por) VALUES(org,grupo,auth.uid()) RETURNING id INTO gru; END IF;
 INSERT INTO public.cuentas(organizacion_id,nombre,id_erp,rfc,industria_id,giro,grupo_id,sitio_web,potencial,potencial_rango,zona_id,pais,estado,municipio,calle_numero,colonia,codigo_postal,valor_estimado_anual,etapa_relacion,titular_id,respaldo_id,dias_sin_contacto,relacion_id,creado_por)
 VALUES(org,btrim(c.nombre),c.id_erp,c.rfc,ind,c.giro,gru,c.sitio_web,c.potencial,coalesce(c.potencial_rango,'medio'),c.zona_id,coalesce(c.pais,'México'),c.estado,c.municipio,c.calle_numero,c.colonia,c.codigo_postal,c.valor_estimado_anual,c.etapa_relacion,titular,c.respaldo_id,coalesce(c.dias_sin_contacto,30),relacion,auth.uid()) RETURNING id INTO nueva;
 RETURN nueva;
END $$;

CREATE FUNCTION public.gestionar_usuario(_perfil_id uuid,_roles text[],_activo boolean,_reasignaciones jsonb,_relaciones uuid[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target public.profiles; c record; new_owner uuid; r text; sin_limite boolean; BEGIN
 IF NOT public.tiene_rol('administrador') THEN RAISE EXCEPTION 'Solo un administrador puede gestionar usuarios'; END IF;
 IF cardinality(_roles)<1 OR NOT(_roles<@ARRAY['administrador','director','analista','ejecutivo']::text[]) THEN RAISE EXCEPTION 'Selecciona al menos un rol válido'; END IF;
 SELECT * INTO target FROM public.profiles WHERE id=_perfil_id AND organizacion_id=public.mi_organizacion() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Usuario no disponible'; END IF;
 IF _perfil_id=auth.uid() AND(NOT _activo OR NOT 'administrador'=ANY(_roles)) THEN RAISE EXCEPTION 'No puedes quitar tu propio acceso de administrador'; END IF;
 IF NOT _activo THEN FOR c IN SELECT id FROM public.cuentas WHERE titular_id=_perfil_id AND NOT archivado FOR UPDATE LOOP
  new_owner:=(_reasignaciones->>c.id::text)::uuid;
  IF new_owner IS NULL OR new_owner=_perfil_id OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=new_owner AND organizacion_id=target.organizacion_id AND activo AND NOT archivado) THEN RAISE EXCEPTION 'Reasigna todas las cuentas del titular antes de desactivarlo'; END IF;
  UPDATE public.cuentas SET titular_id=new_owner,respaldo_id=CASE WHEN respaldo_id=new_owner THEN NULL ELSE respaldo_id END WHERE id=c.id;
 END LOOP; END IF;
 sin_limite:=_roles&&ARRAY['administrador','director']::text[];
 IF NOT sin_limite AND _relaciones IS NOT NULL THEN
  IF cardinality(_relaciones)<1 THEN RAISE EXCEPTION 'Selecciona al menos una relación o Todos'; END IF;
  IF (SELECT count(DISTINCT x) FROM unnest(_relaciones) x)<>(SELECT count(*) FROM public.relaciones_cuenta r WHERE r.organizacion_id=target.organizacion_id AND r.id=ANY(_relaciones)) THEN RAISE EXCEPTION 'Las relaciones seleccionadas no pertenecen a esta empresa'; END IF;
 END IF;
 UPDATE public.usuario_roles SET archivado=true WHERE perfil_id=_perfil_id;
 FOREACH r IN ARRAY _roles LOOP INSERT INTO public.usuario_roles(organizacion_id,perfil_id,rol,creado_por) VALUES(target.organizacion_id,_perfil_id,r,auth.uid()) ON CONFLICT(perfil_id,rol) DO UPDATE SET archivado=false; END LOOP;
 UPDATE public.profiles SET activo=_activo WHERE id=_perfil_id;
 DELETE FROM public.usuario_relaciones_visibles WHERE perfil_id=_perfil_id;
 IF NOT sin_limite AND _relaciones IS NOT NULL THEN
  INSERT INTO public.usuario_relaciones_visibles(organizacion_id,perfil_id,relacion_id,creado_por)
  SELECT DISTINCT target.organizacion_id,_perfil_id,x,auth.uid() FROM unnest(_relaciones) x;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.gestionar_usuario(uuid,text[],boolean,jsonb,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.gestionar_usuario(uuid,text[],boolean,jsonb,uuid[]) TO authenticated,service_role;

DROP POLICY org_read ON public.cuentas;
CREATE POLICY org_read ON public.cuentas FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion() AND public.puede_ver_relacion(organizacion_id,relacion_id));
DROP POLICY org_insert ON public.cuentas;
CREATE POLICY org_insert ON public.cuentas FOR INSERT TO authenticated WITH CHECK(creado_por=auth.uid() AND public.puede_ver_relacion(organizacion_id,relacion_id) AND public.puede_escribir('cuentas',to_jsonb(cuentas),true));
DROP POLICY org_update ON public.cuentas;
CREATE POLICY org_update ON public.cuentas FOR UPDATE TO authenticated USING(public.puede_ver_relacion(organizacion_id,relacion_id) AND public.puede_escribir('cuentas',to_jsonb(cuentas),false)) WITH CHECK(public.puede_ver_relacion(organizacion_id,relacion_id) AND public.puede_escribir('cuentas',to_jsonb(cuentas),false));
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['personas','interacciones','compromisos','transacciones','respuestas'] LOOP
  EXECUTE format('DROP POLICY org_read ON public.%I',t);
  EXECUTE format('CREATE POLICY org_read ON public.%I FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion() AND public.puede_ver_cuenta(cuenta_id))',t);
  EXECUTE format('DROP POLICY org_insert ON public.%I',t);
  EXECUTE format('CREATE POLICY org_insert ON public.%I FOR INSERT TO authenticated WITH CHECK(creado_por=auth.uid() AND public.puede_ver_cuenta(cuenta_id) AND public.puede_escribir(%L,to_jsonb(%I),true))',t,t,t);
  EXECUTE format('DROP POLICY org_update ON public.%I',t);
  EXECUTE format('CREATE POLICY org_update ON public.%I FOR UPDATE TO authenticated USING(public.puede_ver_cuenta(cuenta_id) AND public.puede_escribir(%L,to_jsonb(%I),false)) WITH CHECK(public.puede_ver_cuenta(cuenta_id) AND public.puede_escribir(%L,to_jsonb(%I),false))',t,t,t,t,t);
 END LOOP;
END $$;
DO $$ DECLARE t text; regla text; pares text[][]:=ARRAY[
 ['preguntas','(cuenta_id IS NULL OR public.puede_ver_cuenta(cuenta_id))'],
 ['relaciones_internas','public.puede_ver_persona(persona_id)'],
 ['interaccion_personas','public.puede_ver_interaccion(interaccion_id) AND public.puede_ver_persona(persona_id)'],
 ['nota_cuentas','public.puede_ver_cuenta(cuenta_id) AND public.puede_ver_nota(nota_id)'],
 ['nota_personas','public.puede_ver_persona(persona_id) AND public.puede_ver_nota(nota_id)'],
 ['nota_industrias','public.puede_ver_nota(nota_id)']
]; BEGIN
 FOR i IN 1..array_length(pares,1) LOOP
  t:=pares[i][1]; regla:=pares[i][2];
  EXECUTE format('DROP POLICY org_read ON public.%I',t);
  EXECUTE format('CREATE POLICY org_read ON public.%I FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion() AND %s)',t,regla);
  EXECUTE format('DROP POLICY org_insert ON public.%I',t);
  EXECUTE format('CREATE POLICY org_insert ON public.%I FOR INSERT TO authenticated WITH CHECK(creado_por=auth.uid() AND %s AND public.puede_escribir(%L,to_jsonb(%I),true))',t,regla,t,t);
  EXECUTE format('DROP POLICY org_update ON public.%I',t);
  EXECUTE format('CREATE POLICY org_update ON public.%I FOR UPDATE TO authenticated USING(%s AND public.puede_escribir(%L,to_jsonb(%I),false)) WITH CHECK(%s AND public.puede_escribir(%L,to_jsonb(%I),false))',t,regla,t,t,regla,t,t);
 END LOOP;
END $$;
DROP POLICY org_read ON public.notas;
CREATE POLICY org_read ON public.notas FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion() AND public.puede_ver_nota(id));
DROP POLICY org_update ON public.notas;
CREATE POLICY org_update ON public.notas FOR UPDATE TO authenticated USING(public.puede_ver_nota(id) AND public.puede_escribir('notas',to_jsonb(notas),false)) WITH CHECK(public.puede_ver_nota(id) AND public.puede_escribir('notas',to_jsonb(notas),false));
DROP POLICY org_read ON public.usos_nota;
CREATE POLICY org_read ON public.usos_nota FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion() AND public.puede_ver_nota(nota_id) AND (public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista')));
DROP POLICY propia_read ON public.usos_nota;
CREATE POLICY propia_read ON public.usos_nota FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion() AND perfil_id=auth.uid() AND public.puede_ver_nota(nota_id));
DROP POLICY org_insert ON public.usos_nota;
CREATE POLICY org_insert ON public.usos_nota FOR INSERT TO authenticated WITH CHECK(creado_por=auth.uid() AND public.puede_ver_nota(nota_id) AND public.puede_escribir('usos_nota',to_jsonb(usos_nota),true));
DROP POLICY org_update ON public.usos_nota;
CREATE POLICY org_update ON public.usos_nota FOR UPDATE TO authenticated USING(public.puede_ver_nota(nota_id) AND public.puede_escribir('usos_nota',to_jsonb(usos_nota),false)) WITH CHECK(public.puede_ver_nota(nota_id) AND public.puede_escribir('usos_nota',to_jsonb(usos_nota),false));
DROP POLICY org_read ON public.adjuntos;
CREATE POLICY org_read ON public.adjuntos FOR SELECT TO authenticated USING(organizacion_id=public.mi_organizacion() AND public.puede_ver_adjunto(entidad_tipo,entidad_id));
DROP POLICY org_insert ON public.adjuntos;
CREATE POLICY org_insert ON public.adjuntos FOR INSERT TO authenticated WITH CHECK(creado_por=auth.uid() AND public.puede_ver_adjunto(entidad_tipo,entidad_id) AND public.puede_escribir('adjuntos',to_jsonb(adjuntos),true));
DROP POLICY org_update ON public.adjuntos;
CREATE POLICY org_update ON public.adjuntos FOR UPDATE TO authenticated USING(public.puede_ver_adjunto(entidad_tipo,entidad_id) AND public.puede_escribir('adjuntos',to_jsonb(adjuntos),false)) WITH CHECK(public.puede_ver_adjunto(entidad_tipo,entidad_id) AND public.puede_escribir('adjuntos',to_jsonb(adjuntos),false));
DROP POLICY archivos_read ON storage.objects;
CREATE POLICY archivos_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='adjuntos' AND public.puede_ver_archivo(name));
DROP POLICY archivos_insert ON storage.objects;
CREATE POLICY archivos_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(
 bucket_id='adjuntos' AND (storage.foldername(name))[1]=public.mi_organizacion()::text
 AND (public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista') OR public.puede_editar_cuenta((storage.foldername(name))[2]::uuid))
 AND ((storage.foldername(name))[2]='notas' OR public.puede_ver_cuenta((storage.foldername(name))[2]::uuid))
);