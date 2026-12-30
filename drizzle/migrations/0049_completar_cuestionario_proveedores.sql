ALTER TABLE public.preguntas DROP CONSTRAINT preguntas_origen_check;
ALTER TABLE public.preguntas ADD CONSTRAINT preguntas_origen_check CHECK (origen IN ('plantilla','cuenta','persona','proveedor'));
ALTER TABLE public.preguntas DROP CONSTRAINT preguntas_check;
ALTER TABLE public.preguntas ADD CONSTRAINT preguntas_check CHECK ((origen IN ('plantilla','persona','proveedor') AND cuenta_id IS NULL) OR (origen='cuenta' AND cuenta_id IS NOT NULL));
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
 IF _catalogo NOT IN ('industrias','giros','grupos','zonas','estados_mx','lineas_producto','razones','preguntas','preguntas_proveedor','preguntas_persona','relaciones_cuenta','etapas_relacion') THEN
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
   VALUES (org,trim(_nombre),auth.uid(),_archivado,CASE WHEN _catalogo='preguntas_persona' THEN 'persona' WHEN _catalogo='preguntas_proveedor' THEN 'proveedor' ELSE 'plantilla' END,_orden) RETURNING id INTO resultado;
  ELSE
   UPDATE public.preguntas SET texto=trim(_nombre),archivado=_archivado,orden=_orden
   WHERE id=_id AND organizacion_id=org AND ((_catalogo='preguntas' AND origen IN ('plantilla','cuenta')) OR (_catalogo='preguntas_persona' AND origen='persona') OR (_catalogo='preguntas_proveedor' AND origen='proveedor')) RETURNING id INTO resultado;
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
  UNION ALL SELECT 'preguntas_proveedor'::text,p.id,p.texto,p.archivado,NULL::uuid,NULL::text,p.orden FROM public.preguntas p WHERE p.organizacion_id=org AND p.origen='proveedor'
  UNION ALL SELECT 'preguntas_persona'::text,p.id,p.texto,p.archivado,NULL::uuid,NULL::text,p.orden FROM public.preguntas p WHERE p.organizacion_id=org AND p.origen='persona'
  UNION ALL SELECT 'relaciones_cuenta'::text,e.id,e.nombre,e.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.relaciones_cuenta e WHERE e.organizacion_id=org
  UNION ALL SELECT 'etapas_relacion'::text,e.id,e.nombre,e.archivado,NULL::uuid,NULL::text,NULL::integer FROM public.etapas_relacion e WHERE e.organizacion_id=org
 ) r ORDER BY r.catalogo,r.nombre;
END
$function$;
CREATE OR REPLACE FUNCTION public.preparar_catalogo_tenant()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 INSERT INTO public.industrias (organizacion_id,nombre,creado_por)
 VALUES (NEW.id,coalesce(nullif(trim(NEW.sector),''),'General'),NEW.creado_por);
 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT NEW.id,t.texto,'plantilla',t.orden,NEW.creado_por FROM (VALUES
 (1,'Retener: ¿Por qué nos eligieron la última vez y esa razón sigue vigente?'),
 (2,'Retener: ¿Qué competidor está activo, con quién habla y qué ofrece?'),
 (3,'Retener: ¿Qué haría que nos compraran menos o nos cambiaran, y cuándo podría pasar?'),
 (4,'Continuidad: ¿Qué compromiso tenemos pendiente, quién responde y para cuándo?'),
 (5,'Continuidad: ¿Quién decide realmente, quién influye y quién puede frenar la compra?'),
 (6,'Continuidad: ¿Quién nos respalda dentro del cliente y qué pasa si se va?'),
 (7,'Continuidad: ¿Qué resultado espera el equipo técnico y cómo sabrá que lo logró?'),
 (8,'Continuidad: ¿Qué sabes de esta cuenta que no está en el CRM y que tu reemplazo necesitaría?'),
 (9,'Crecer: ¿Qué le preocupa hoy al decisor y qué pasa si no lo resuelve?'),
 (10,'Crecer: ¿Qué prioridades de negocio tiene la cuenta este año y en cuál podemos ayudar?'),
 (11,'Crecer: ¿Qué compran a otros, o resuelven internamente, que podríamos darles nosotros?'),
 (12,'Recuperar: ¿Cómo evalúan hoy nuestro desempeño y en qué les hemos fallado?'),
 (13,'Recuperar: ¿Qué dejaron de comprarnos, desde cuándo y por qué?'),
 (14,'Recuperar: ¿Qué tendría que cambiar para que volvieran a comprarlo y quién lo decide?')
 ) AS t(orden,texto);
 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT NEW.id,t.texto,'persona',t.orden,NEW.creado_por FROM (VALUES
 (1001,'Poder: ¿A quién escucha antes de decidir y quién le hace caso?'),
 (1002,'Resultados: ¿De qué resultados responde y cómo se los miden?'),
 (1003,'Resultados: ¿Qué problema le urge resolver en los próximos meses?'),
 (1004,'Resultados: ¿Qué espera de nosotros y qué le hemos cumplido?'),
 (1005,'Motivación: ¿Qué arriesga si el proyecto con nosotros sale mal y qué le daría tranquilidad?'),
 (1006,'Relación: ¿Nos apoya, es neutral o prefiere a otro proveedor, y en qué hecho te basas?'),
 (1007,'Relación: ¿Quién de nosotros tiene la mejor relación con esta persona y quién podría suplirle?'),
 (1008,'Relación: ¿Qué momento, bueno o malo, marcó la relación y qué aprendimos?'),
 (1009,'Trato: ¿Qué necesita ver para decidir y qué le molesta de un proveedor?'),
 (1010,'Trayectoria: ¿Qué experiencia previa influye en cómo ve nuestro tema o a nuestros competidores?'),
 (1011,'Trayectoria: ¿Hay señales de que cambie de puesto o de empresa, y quién ocuparía su lugar?')
 ) AS t(orden,texto);
 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT NEW.id,t.texto,'proveedor',t.orden,NEW.creado_por FROM (VALUES
 (1,'Dependencia: ¿Qué nos suministra y qué se detiene si falla?'),
 (2,'Dependencia: ¿Qué alternativa tenemos y cuánto tardaríamos en cambiar?'),
 (3,'Desempeño: ¿Cómo cumple en calidad, tiempo y servicio, y con qué evidencia?'),
 (4,'Desempeño: ¿Qué incumplimiento o compromiso sigue abierto, quién responde y para cuándo?'),
 (5,'Riesgo: ¿Qué señales hay de problemas financieros, operativos, legales o de capacidad?'),
 (6,'Riesgo: ¿De quién depende el proveedor para cumplirnos?'),
 (7,'Negociación: ¿Cuándo vence el acuerdo y qué condiciones queremos cambiar?'),
 (8,'Negociación: ¿Qué tan importantes somos para el proveedor y qué valora de nosotros?'),
 (9,'Negociación: ¿Quién decide allá sobre precio, prioridad y excepciones?'),
 (10,'Desarrollo: ¿Qué mejora, ahorro o innovación podría aportarnos?'),
 (11,'Desarrollo: ¿Qué deberíamos cambiar nosotros para que nos atienda mejor?'),
 (12,'Desarrollo: ¿Qué sabes de este proveedor que tu reemplazo necesitaría?')
 ) AS t(orden,texto);
 RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.puede_escribir(_tabla text, _registro jsonb, _inserta boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c uuid; BEGIN
 IF (_registro->>'organizacion_id')::uuid IS DISTINCT FROM public.mi_organizacion() THEN RETURN false; END IF;
 c:=public.cuenta_de_registro(_tabla,_registro);
 -- A new account has an id before it is saved, but it cannot be looked up yet.
 -- Its organization and selected relationship are checked independently below.
 IF c IS NOT NULL AND NOT (_tabla='cuentas' AND _inserta) AND NOT public.puede_ver_cuenta(c) THEN RETURN false; END IF;
 IF _tabla='cuentas' AND NOT public.puede_ver_relacion((_registro->>'organizacion_id')::uuid,(_registro->>'relacion_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='notas' AND NOT _inserta AND NOT public.puede_ver_nota((_registro->>'id')::uuid) THEN RETURN false; END IF;
 IF _tabla IN('nota_industrias','usos_nota') AND NOT public.puede_ver_nota((_registro->>'nota_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='adjuntos' AND _registro->>'entidad_tipo'='notas' AND NOT public.puede_ver_nota((_registro->>'entidad_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='grupos' AND _inserta THEN RETURN public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista'); END IF;
 IF _tabla IN('industrias','giros','zonas','grupos','estados_mx','lineas_producto','razones','organizaciones') THEN RETURN public.tiene_rol('administrador'); END IF;
 IF _tabla='coberturas' OR (_tabla='preguntas' AND _registro->>'origen' IN ('plantilla','proveedor')) THEN RETURN public.tiene_rol('administrador') OR public.tiene_rol('director'); END IF;
 IF public.tiene_rol('administrador') OR public.tiene_rol('director') THEN RETURN true; END IF;
 IF public.tiene_rol('analista') AND _tabla IN('cuentas','personas','relaciones_internas','notas','nota_cuentas','nota_personas','nota_industrias') THEN RETURN true; END IF;
 IF public.tiene_rol('analista') AND _tabla='adjuntos' AND _registro->>'entidad_tipo' IN('cuentas','personas','notas') THEN RETURN true; END IF;
 IF _tabla IN('notas','nota_industrias') THEN RETURN false; END IF;
 IF _inserta AND _tabla='cuentas' THEN RETURN public.tiene_rol('ejecutivo') AND auth.uid() IN((_registro->>'titular_id')::uuid,(_registro->>'respaldo_id')::uuid) AND (_registro->>'creado_por')::uuid=auth.uid(); END IF;
 RETURN public.tiene_rol('ejecutivo') AND public.puede_editar_cuenta(c) AND ((_registro->>'creado_por')::uuid=auth.uid() OR (NOT _inserta AND public.es_titular(c)));
END $function$;
