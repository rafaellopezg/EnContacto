CREATE OR REPLACE FUNCTION public.listar_catalogos_admin()
RETURNS TABLE(catalogo text, id uuid, nombre text, archivado boolean, industria_id uuid, aplica_a text, orden integer)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO public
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
 ) r ORDER BY r.catalogo,r.nombre;
END
$function$;
REVOKE EXECUTE ON FUNCTION public.listar_catalogos_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_catalogos_admin() TO authenticated, service_role;
COMMENT ON FUNCTION public.listar_catalogos_admin() IS 'Admin-only tenant catalog reads using static queries and caller row-level permissions.';