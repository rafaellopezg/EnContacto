CREATE FUNCTION public.responsable_tenant(_org uuid) RETURNS TABLE(perfil_id uuid, invitacion_id uuid, nombre text, correo text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede gestionar tenants'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organizaciones WHERE id=_org AND NOT archivado) THEN RAISE EXCEPTION 'Organización no encontrada'; END IF;
 RETURN QUERY SELECT p.id, i.id, coalesce(p.nombre,i.nombre), coalesce(p.correo,i.correo)
 FROM (SELECT 1) base
 LEFT JOIN LATERAL (SELECT pr.id,pr.nombre,pr.correo FROM public.profiles pr WHERE pr.organizacion_id=_org AND pr.activo AND NOT pr.archivado AND EXISTS(SELECT 1 FROM public.usuario_roles ur WHERE ur.perfil_id=pr.id AND ur.organizacion_id=_org AND ur.rol='administrador' AND NOT ur.archivado) ORDER BY pr.creado_en,pr.id LIMIT 1) p ON true
 LEFT JOIN LATERAL (SELECT iv.id,iv.nombre,iv.correo FROM public.invitaciones iv WHERE iv.organizacion_id=_org AND NOT iv.archivado AND (p.id IS NULL OR lower(iv.correo)=lower(p.correo)) ORDER BY iv.creado_en DESC,iv.id LIMIT 1) i ON true;
END $$;
REVOKE ALL ON FUNCTION public.responsable_tenant(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.responsable_tenant(uuid) TO authenticated;
CREATE FUNCTION public.guardar_tenant_responsable(_org uuid,_nombre text,_sector text,_fin date,_estado text,_perfil uuid,_invitacion uuid,_correo_anterior text,_responsable_nombre text,_responsable_correo text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; nuevo text:=lower(trim(_responsable_correo));
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede gestionar tenants'; END IF;
 PERFORM 1 FROM public.organizaciones WHERE id=_org AND NOT archivado FOR UPDATE;
 SELECT * INTO r FROM public.responsable_tenant(_org);
 IF r.correo IS NULL OR r.perfil_id IS DISTINCT FROM _perfil OR r.invitacion_id IS DISTINCT FROM _invitacion OR lower(r.correo) IS DISTINCT FROM lower(_correo_anterior) THEN RAISE EXCEPTION 'El responsable cambió; vuelve a abrir el tenant'; END IF;
 IF length(trim(_responsable_nombre)) NOT BETWEEN 2 AND 120 OR length(nuevo)>254 OR nuevo !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Revisa el nombre y correo del administrador'; END IF;
 IF EXISTS(SELECT 1 FROM public.profiles WHERE lower(correo)=nuevo AND id IS DISTINCT FROM _perfil) OR EXISTS(SELECT 1 FROM auth.users WHERE lower(email)=nuevo AND id IS DISTINCT FROM _perfil) OR EXISTS(SELECT 1 FROM public.invitaciones WHERE lower(correo)=nuevo AND NOT archivado AND estado IN ('pendiente','fallida') AND id IS DISTINCT FROM _invitacion) THEN RAISE EXCEPTION 'Ese correo ya lo usa otra persona o invitación'; END IF;
 IF _perfil IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users WHERE id=_perfil AND lower(email)=nuevo) THEN RAISE EXCEPTION 'Primero debe actualizarse el correo de acceso'; END IF;
 PERFORM public.actualizar_tenant(_org,_nombre,_sector,_fin,_estado);
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.profiles SET nombre=trim(_responsable_nombre),correo=nuevo,actualizado_en=now() WHERE id=_perfil AND organizacion_id=_org;
 UPDATE public.invitaciones SET nombre=trim(_responsable_nombre),correo=nuevo,actualizado_en=now() WHERE id=_invitacion AND organizacion_id=_org;
END $$;
REVOKE ALL ON FUNCTION public.guardar_tenant_responsable(uuid,text,text,date,text,uuid,uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.guardar_tenant_responsable(uuid,text,text,date,text,uuid,uuid,text,text,text) TO authenticated;