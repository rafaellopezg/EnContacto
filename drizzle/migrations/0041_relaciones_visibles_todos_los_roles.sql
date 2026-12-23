CREATE OR REPLACE FUNCTION public.visibilidad_restringida(_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT _org=public.mi_organizacion()
  AND EXISTS(SELECT 1 FROM public.usuario_relaciones_visibles u WHERE u.perfil_id=auth.uid() AND u.organizacion_id=_org);
$$;

CREATE OR REPLACE FUNCTION public.gestionar_usuario(_perfil_id uuid,_roles text[],_activo boolean,_reasignaciones jsonb,_relaciones uuid[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE target public.profiles; c record; new_owner uuid; r text; BEGIN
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
 IF _relaciones IS NOT NULL THEN
  IF cardinality(_relaciones)<1 THEN RAISE EXCEPTION 'Selecciona al menos una relación o Todos'; END IF;
  IF (SELECT count(DISTINCT x) FROM unnest(_relaciones) x)<>(SELECT count(*) FROM public.relaciones_cuenta r WHERE r.organizacion_id=target.organizacion_id AND r.id=ANY(_relaciones)) THEN RAISE EXCEPTION 'Las relaciones seleccionadas no pertenecen a esta empresa'; END IF;
 END IF;
 UPDATE public.usuario_roles SET archivado=true WHERE perfil_id=_perfil_id;
 FOREACH r IN ARRAY _roles LOOP INSERT INTO public.usuario_roles(organizacion_id,perfil_id,rol,creado_por) VALUES(target.organizacion_id,_perfil_id,r,auth.uid()) ON CONFLICT(perfil_id,rol) DO UPDATE SET archivado=false; END LOOP;
 UPDATE public.profiles SET activo=_activo WHERE id=_perfil_id;
 DELETE FROM public.usuario_relaciones_visibles WHERE perfil_id=_perfil_id;
 IF _relaciones IS NOT NULL THEN
  INSERT INTO public.usuario_relaciones_visibles(organizacion_id,perfil_id,relacion_id,creado_por)
  SELECT DISTINCT target.organizacion_id,_perfil_id,x,auth.uid() FROM unnest(_relaciones) x;
 END IF;
END $$;