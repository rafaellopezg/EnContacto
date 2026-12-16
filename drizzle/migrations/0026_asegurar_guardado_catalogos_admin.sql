CREATE OR REPLACE FUNCTION public.guardar_catalogo_admin(
 _catalogo text,
 _id uuid,
 _nombre text,
 _archivado boolean,
 _industria uuid DEFAULT NULL::uuid,
 _aplica text DEFAULT NULL::text,
 _orden integer DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE
 org uuid := public.mi_organizacion();
 resultado uuid;
BEGIN
 IF org IS NULL OR NOT public.tiene_rol('administrador') THEN
  RAISE EXCEPTION 'Solo el administrador puede gestionar catálogos';
 END IF;
 IF _catalogo NOT IN ('industrias','giros','grupos','zonas','estados_mx','lineas_producto','razones','preguntas') THEN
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

REVOKE ALL ON FUNCTION public.guardar_catalogo_admin(text,uuid,text,boolean,uuid,text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_catalogo_admin(text,uuid,text,boolean,uuid,text,integer) TO authenticated, service_role;
COMMENT ON FUNCTION public.guardar_catalogo_admin(text,uuid,text,boolean,uuid,text,integer) IS 'Admin-only tenant catalog writes using static SQL and caller row-level permissions.';