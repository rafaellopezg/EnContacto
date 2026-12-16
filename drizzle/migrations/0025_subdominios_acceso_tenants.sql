ALTER TABLE public.organizaciones ADD COLUMN subdominio text;

ALTER TABLE public.organizaciones ADD CONSTRAINT organizaciones_subdominio_valido CHECK (
 subdominio IS NULL OR (
  length(subdominio) BETWEEN 1 AND 63
  AND subdominio = lower(subdominio)
  AND subdominio ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$'
  AND subdominio NOT IN ('www','demo','api','mail','smtp','imap','pop','ftp','localhost')
 )
);

CREATE UNIQUE INDEX organizaciones_subdominio_disponible_idx
 ON public.organizaciones (lower(subdominio))
 WHERE subdominio IS NOT NULL AND NOT archivado;

CREATE FUNCTION public.listar_tenants_accesos()
RETURNS TABLE (
 id uuid, nombre text, sector text, subdominio text, estado text, fecha_fin_prueba date, creado_en timestamptz,
 usuarios integer, cuentas integer, invitaciones_pendientes integer,
 responsable_nombre text, responsable_correo text, invitacion_id uuid, invitacion_estado text
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT o.id, o.nombre, o.sector, o.subdominio, o.estado, o.fecha_fin_prueba, o.creado_en,
  (SELECT count(*) FROM public.profiles pr WHERE pr.organizacion_id=o.id AND NOT pr.archivado)::integer AS usuarios,
  (SELECT count(*) FROM public.cuentas c WHERE c.organizacion_id=o.id AND NOT c.archivado)::integer AS cuentas,
  (SELECT count(*) FROM public.invitaciones iv WHERE iv.organizacion_id=o.id AND NOT iv.archivado AND iv.estado='pendiente')::integer AS invitaciones_pendientes,
  coalesce(resp.nombre, inv.nombre) AS responsable_nombre,
  coalesce(resp.correo, inv.correo) AS responsable_correo,
  inv.id AS invitacion_id, inv.estado AS invitacion_estado
 FROM public.organizaciones o
 LEFT JOIN LATERAL (
  SELECT pr.nombre, pr.correo FROM public.profiles pr
  JOIN public.usuario_roles ur ON ur.perfil_id=pr.id AND ur.organizacion_id=pr.organizacion_id
  WHERE pr.organizacion_id=o.id AND pr.activo AND NOT pr.archivado AND ur.rol='administrador' AND NOT ur.archivado
  ORDER BY pr.creado_en LIMIT 1
 ) resp ON true
 LEFT JOIN LATERAL (
  SELECT iv.id, iv.nombre, iv.correo, iv.estado FROM public.invitaciones iv
  WHERE iv.organizacion_id=o.id AND NOT iv.archivado ORDER BY iv.creado_en DESC LIMIT 1
 ) inv ON true
 WHERE public.es_superadmin() AND NOT o.archivado
 ORDER BY o.creado_en DESC;
$$;
REVOKE EXECUTE ON FUNCTION public.listar_tenants_accesos() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.listar_tenants_accesos() TO authenticated, service_role;
COMMENT ON FUNCTION public.listar_tenants() IS 'DEPRECATED: replaced by listar_tenants_accesos, which includes the tenant access subdomain.';

CREATE FUNCTION public.crear_tenant(
 _nombre text, _sector text, _fecha_fin_prueba date, _responsable_nombre text, _responsable_correo text, _subdominio text
) RETURNS TABLE (organizacion_id uuid, invitacion_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 v_org uuid;
 v_inv uuid;
 v_correo text := lower(trim(_responsable_correo));
 v_subdominio text := nullif(lower(trim(_subdominio)),'');
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede crear tenants'; END IF;
 IF length(trim(_nombre)) < 2 OR length(trim(_responsable_nombre)) < 2 THEN RAISE EXCEPTION 'Escribe el nombre de la organización y del responsable'; END IF;
 IF _fecha_fin_prueba IS NULL OR _fecha_fin_prueba < public.hoy_mx() THEN RAISE EXCEPTION 'La fecha de fin debe ser hoy o posterior'; END IF;
 IF v_correo !~ '^[^@]+@[^@]+\.[^@]+$' THEN RAISE EXCEPTION 'Escribe un correo válido'; END IF;
 IF v_subdominio IS NOT NULL AND (length(v_subdominio)>63 OR v_subdominio !~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$' OR v_subdominio IN ('www','demo','api','mail','smtp','imap','pop','ftp','localhost')) THEN RAISE EXCEPTION 'Escribe un subdominio válido'; END IF;
 IF EXISTS (SELECT 1 FROM public.organizaciones o WHERE lower(o.nombre)=lower(trim(_nombre)) AND NOT o.archivado) THEN RAISE EXCEPTION 'Ya existe una organización con ese nombre'; END IF;
 IF v_subdominio IS NOT NULL AND EXISTS (SELECT 1 FROM public.organizaciones o WHERE lower(o.subdominio)=v_subdominio AND NOT o.archivado) THEN RAISE EXCEPTION 'Ese subdominio ya pertenece a otra organización'; END IF;
 IF EXISTS (SELECT 1 FROM public.profiles p WHERE lower(p.correo)=v_correo AND NOT p.archivado) THEN RAISE EXCEPTION 'Ese correo ya tiene acceso a una organización'; END IF;
 IF EXISTS (SELECT 1 FROM public.invitaciones i WHERE lower(i.correo)=v_correo AND i.estado='pendiente' AND NOT i.archivado) THEN RAISE EXCEPTION 'Ese correo ya tiene una invitación pendiente'; END IF;
 INSERT INTO public.organizaciones (nombre,sector,estado,fecha_fin_prueba,subdominio,creado_por)
 VALUES (trim(_nombre),nullif(trim(_sector),''),'activa',_fecha_fin_prueba,v_subdominio,auth.uid()) RETURNING id INTO v_org;
 INSERT INTO public.invitaciones (organizacion_id,nombre,correo,roles,estado,creado_por)
 VALUES (v_org,trim(_responsable_nombre),v_correo,ARRAY['administrador'],'pendiente',auth.uid()) RETURNING id INTO v_inv;
 RETURN QUERY SELECT v_org,v_inv;
END $$;
REVOKE EXECUTE ON FUNCTION public.crear_tenant(text,text,date,text,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.crear_tenant(text,text,date,text,text,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.crear_tenant(
 _nombre text, _sector text, _fecha_fin_prueba date, _responsable_nombre text, _responsable_correo text
) RETURNS TABLE (organizacion_id uuid, invitacion_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 SELECT * FROM public.crear_tenant(_nombre,_sector,_fecha_fin_prueba,_responsable_nombre,_responsable_correo,NULL::text);
$$;
COMMENT ON FUNCTION public.crear_tenant(text,text,date,text,text) IS 'DEPRECATED: replaced by the six-argument crear_tenant with access subdomain.';

CREATE FUNCTION public.guardar_tenant_responsable(_org uuid,_nombre text,_sector text,_fin date,_estado text,_perfil uuid,_invitacion uuid,_correo_anterior text,_responsable_nombre text,_responsable_correo text,_subdominio text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 r record;
 nuevo text:=lower(trim(_responsable_correo));
 v_subdominio text:=nullif(lower(trim(_subdominio)),'');
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede gestionar tenants'; END IF;
 PERFORM 1 FROM public.organizaciones WHERE id=_org AND NOT archivado FOR UPDATE;
 SELECT * INTO r FROM public.responsable_tenant(_org);
 IF r.correo IS NULL OR r.perfil_id IS DISTINCT FROM _perfil OR r.invitacion_id IS DISTINCT FROM _invitacion OR lower(r.correo) IS DISTINCT FROM lower(_correo_anterior) THEN RAISE EXCEPTION 'El responsable cambió; vuelve a abrir el tenant'; END IF;
 IF length(trim(_responsable_nombre)) NOT BETWEEN 2 AND 120 OR length(nuevo)>254 OR nuevo !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Revisa el nombre y correo del administrador'; END IF;
 IF v_subdominio IS NOT NULL AND (length(v_subdominio)>63 OR v_subdominio !~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$' OR v_subdominio IN ('www','demo','api','mail','smtp','imap','pop','ftp','localhost')) THEN RAISE EXCEPTION 'Escribe un subdominio válido'; END IF;
 IF v_subdominio IS NOT NULL AND EXISTS(SELECT 1 FROM public.organizaciones WHERE lower(subdominio)=v_subdominio AND id<>_org AND NOT archivado) THEN RAISE EXCEPTION 'Ese subdominio ya pertenece a otra organización'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE lower(correo)=nuevo AND id IS DISTINCT FROM _perfil) OR EXISTS(SELECT 1 FROM auth.users WHERE lower(email)=nuevo AND id IS DISTINCT FROM _perfil) OR EXISTS(SELECT 1 FROM public.invitaciones WHERE lower(correo)=nuevo AND NOT archivado AND estado IN ('pendiente','fallida') AND id IS DISTINCT FROM _invitacion) THEN RAISE EXCEPTION 'Ese correo ya lo usa otra persona o invitación'; END IF;
 IF _perfil IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users WHERE id=_perfil AND lower(email)=nuevo) THEN RAISE EXCEPTION 'Primero debe actualizarse el correo de acceso'; END IF;
 PERFORM public.actualizar_tenant(_org,_nombre,_sector,_fin,_estado);
 UPDATE public.organizaciones SET subdominio=v_subdominio,actualizado_en=now() WHERE id=_org AND NOT archivado;
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.profiles SET nombre=trim(_responsable_nombre),correo=nuevo,actualizado_en=now() WHERE id=_perfil AND organizacion_id=_org;
 UPDATE public.invitaciones SET nombre=trim(_responsable_nombre),correo=nuevo,actualizado_en=now() WHERE id=_invitacion AND organizacion_id=_org;
END $$;
REVOKE ALL ON FUNCTION public.guardar_tenant_responsable(uuid,text,text,date,text,uuid,uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.guardar_tenant_responsable(uuid,text,text,date,text,uuid,uuid,text,text,text,text) TO authenticated,service_role;
COMMENT ON FUNCTION public.guardar_tenant_responsable(uuid,text,text,date,text,uuid,uuid,text,text,text) IS 'DEPRECATED: replaced by the eleven-argument guardar_tenant_responsable with access subdomain.';