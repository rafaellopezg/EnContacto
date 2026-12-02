CREATE TABLE public.superadministradores (
 perfil_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 creado_en timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.superadministradores TO authenticated;
GRANT ALL ON public.superadministradores TO service_role;
ALTER TABLE public.superadministradores ENABLE ROW LEVEL SECURITY;
CREATE POLICY propio_superadmin ON public.superadministradores FOR SELECT TO authenticated USING (perfil_id = auth.uid());

ALTER TABLE public.organizaciones ADD COLUMN fecha_fin_prueba date;

CREATE OR REPLACE FUNCTION public.es_superadmin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.superadministradores s WHERE s.perfil_id = auth.uid()) $$;
REVOKE EXECUTE ON FUNCTION public.es_superadmin() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.es_superadmin() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.listar_tenants()
RETURNS TABLE (
 id uuid, nombre text, sector text, estado text, fecha_fin_prueba date, creado_en timestamptz,
 usuarios integer, cuentas integer, invitaciones_pendientes integer,
 responsable_nombre text, responsable_correo text, invitacion_id uuid, invitacion_estado text
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT o.id, o.nombre, o.sector, o.estado, o.fecha_fin_prueba, o.creado_en,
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
REVOKE EXECUTE ON FUNCTION public.listar_tenants() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.listar_tenants() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.crear_tenant(
 _nombre text, _sector text, _fecha_fin_prueba date, _responsable_nombre text, _responsable_correo text
) RETURNS TABLE (organizacion_id uuid, invitacion_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_org uuid; v_inv uuid; v_correo text := lower(trim(_responsable_correo));
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede crear tenants'; END IF;
 IF length(trim(_nombre)) < 2 OR length(trim(_responsable_nombre)) < 2 THEN RAISE EXCEPTION 'Escribe el nombre de la organización y del responsable'; END IF;
 IF _fecha_fin_prueba IS NULL OR _fecha_fin_prueba < public.hoy_mx() THEN RAISE EXCEPTION 'La fecha de fin debe ser hoy o posterior'; END IF;
 IF v_correo !~ '^[^@]+@[^@]+\.[^@]+$' THEN RAISE EXCEPTION 'Escribe un correo válido'; END IF;
 IF EXISTS (SELECT 1 FROM public.organizaciones o WHERE lower(o.nombre)=lower(trim(_nombre)) AND NOT o.archivado) THEN RAISE EXCEPTION 'Ya existe una organización con ese nombre'; END IF;
 IF EXISTS (SELECT 1 FROM public.profiles p WHERE lower(p.correo)=v_correo AND NOT p.archivado) THEN RAISE EXCEPTION 'Ese correo ya tiene acceso a una organización'; END IF;
 IF EXISTS (SELECT 1 FROM public.invitaciones i WHERE lower(i.correo)=v_correo AND i.estado='pendiente' AND NOT i.archivado) THEN RAISE EXCEPTION 'Ese correo ya tiene una invitación pendiente'; END IF;
 INSERT INTO public.organizaciones (nombre,sector,estado,fecha_fin_prueba,creado_por)
 VALUES (trim(_nombre),nullif(trim(_sector),''),'activa',_fecha_fin_prueba,auth.uid()) RETURNING id INTO v_org;
 INSERT INTO public.invitaciones (organizacion_id,nombre,correo,roles,estado,creado_por)
 VALUES (v_org,trim(_responsable_nombre),v_correo,ARRAY['administrador'],'pendiente',auth.uid()) RETURNING id INTO v_inv;
 RETURN QUERY SELECT v_org,v_inv;
END $$;
REVOKE EXECUTE ON FUNCTION public.crear_tenant(text,text,date,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.crear_tenant(text,text,date,text,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.actualizar_tenant(
 _id uuid, _nombre text, _sector text, _fecha_fin_prueba date, _estado text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede editar tenants'; END IF;
 IF length(trim(_nombre)) < 2 THEN RAISE EXCEPTION 'Escribe el nombre de la organización'; END IF;
 IF _estado NOT IN ('activa','inactiva') THEN RAISE EXCEPTION 'Estado de organización inválido'; END IF;
 IF _estado='activa' AND _fecha_fin_prueba IS NOT NULL AND _fecha_fin_prueba < public.hoy_mx() THEN RAISE EXCEPTION 'Para reactivar la prueba, elige una fecha de fin vigente'; END IF;
 IF _estado='inactiva' AND _id=(SELECT p.organizacion_id FROM public.profiles p WHERE p.id=auth.uid()) THEN RAISE EXCEPTION 'No puedes suspender tu propia organización'; END IF;
 IF EXISTS (SELECT 1 FROM public.organizaciones o WHERE lower(o.nombre)=lower(trim(_nombre)) AND o.id<>_id AND NOT o.archivado) THEN RAISE EXCEPTION 'Ya existe una organización con ese nombre'; END IF;
 UPDATE public.organizaciones o SET nombre=trim(_nombre),sector=nullif(trim(_sector),''),fecha_fin_prueba=_fecha_fin_prueba,estado=_estado,actualizado_en=now()
 WHERE o.id=_id AND NOT o.archivado;
 IF NOT FOUND THEN RAISE EXCEPTION 'Organización no encontrada'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.actualizar_tenant(uuid,text,text,date,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.actualizar_tenant(uuid,text,text,date,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.marcar_invitacion_tenant(_invitacion_id uuid, _estado text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede gestionar invitaciones'; END IF;
 IF _estado NOT IN ('pendiente','fallida') THEN RAISE EXCEPTION 'Estado de invitación inválido'; END IF;
 UPDATE public.invitaciones i SET estado=_estado,actualizado_en=now() WHERE i.id=_invitacion_id AND NOT i.archivado;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invitación no encontrada'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.marcar_invitacion_tenant(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.marcar_invitacion_tenant(uuid,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mi_organizacion()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT p.organizacion_id FROM public.profiles p JOIN public.organizaciones o ON o.id=p.organizacion_id WHERE p.id=auth.uid() AND p.activo AND NOT p.archivado AND o.estado='activa' AND NOT o.archivado AND (o.fecha_fin_prueba IS NULL OR o.fecha_fin_prueba >= public.hoy_mx()) $$;

INSERT INTO public.superadministradores (perfil_id)
SELECT p.id FROM public.profiles p WHERE lower(p.correo)='rafael@strata.mx' AND NOT p.archivado
ON CONFLICT (perfil_id) DO NOTHING;