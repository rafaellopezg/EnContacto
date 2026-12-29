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
 IF _catalogo NOT IN ('industrias','giros','grupos','zonas','estados_mx','lineas_producto','razones','preguntas','preguntas_persona','relaciones_cuenta','etapas_relacion') THEN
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
   VALUES (org,trim(_nombre),auth.uid(),_archivado,CASE WHEN _catalogo='preguntas_persona' THEN 'persona' ELSE 'plantilla' END,_orden) RETURNING id INTO resultado;
  ELSE
   UPDATE public.preguntas SET texto=trim(_nombre),archivado=_archivado,orden=_orden
   WHERE id=_id AND organizacion_id=org AND ((_catalogo='preguntas' AND origen IN ('plantilla','cuenta')) OR (_catalogo='preguntas_persona' AND origen='persona')) RETURNING id INTO resultado;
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
  UNION ALL SELECT 'preguntas'::text,p.id,p.texto,p.archivado,NULL::uuid,c.nombre,p.orden FROM public.preguntas p LEFT JOIN public.cuentas c ON c.id=p.cuenta_id AND c.organizacion_id=org WHERE p.organizacion_id=org AND p.origen IN ('plantilla','cuenta')
  UNION ALL SELECT 'preguntas_persona'::text,p.id,p.texto,p.archivado,NULL::uuid,NULL::text,p.orden FROM public.preguntas p WHERE p.organizacion_id=org AND p.origen='persona'
  UNION ALL SELECT 'relaciones_cuenta'::text,e.id,e.nombre,e.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.relaciones_cuenta e WHERE e.organizacion_id=org
  UNION ALL SELECT 'etapas_relacion'::text,e.id,e.nombre,e.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.etapas_relacion e WHERE e.organizacion_id=org
 ) r ORDER BY r.catalogo,r.nombre;
END
$function$;

REVOKE ALL ON FUNCTION public.guardar_catalogo_admin(text,uuid,text,boolean,uuid,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.guardar_catalogo_admin(text,uuid,text,boolean,uuid,text,integer) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.listar_catalogos_admin() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.listar_catalogos_admin() TO authenticated,service_role;
