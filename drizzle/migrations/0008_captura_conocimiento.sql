ALTER TABLE public.adjuntos ADD COLUMN IF NOT EXISTS fuente text;

CREATE TABLE public.vistas_razones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id),
 perfil_id uuid NOT NULL REFERENCES public.profiles(id),
 clave text NOT NULL,
 creado_en timestamptz NOT NULL DEFAULT now(),
 UNIQUE (perfil_id, clave)
);
GRANT SELECT, INSERT ON public.vistas_razones TO authenticated;
GRANT ALL ON public.vistas_razones TO service_role;
ALTER TABLE public.vistas_razones ENABLE ROW LEVEL SECURITY;
CREATE POLICY propias_read ON public.vistas_razones FOR SELECT TO authenticated USING (perfil_id = auth.uid() AND organizacion_id = public.mi_organizacion());
CREATE POLICY propias_insert ON public.vistas_razones FOR INSERT TO authenticated WITH CHECK (perfil_id = auth.uid() AND organizacion_id = public.mi_organizacion());

CREATE OR REPLACE FUNCTION public.validar_registro()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE f record; val uuid; org uuid; c uuid; row_old jsonb; row_new jsonb; active_owner boolean; v_sis boolean := coalesce(current_setting('contacto.sistema', true),'')='on'; BEGIN
row_new:=to_jsonb(NEW);
IF TG_OP='UPDATE' THEN row_old:=to_jsonb(OLD); IF NEW.organizacion_id IS DISTINCT FROM OLD.organizacion_id OR NEW.creado_por IS DISTINCT FROM OLD.creado_por OR NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'La organización, autor e identificador no se pueden cambiar'; END IF;
IF NOT v_sis AND auth.uid() IS NOT NULL AND NOT public.tiene_rol('administrador') AND NOT public.tiene_rol('director') AND NOT public.tiene_rol('analista') AND row_old->>'creado_por' IS DISTINCT FROM auth.uid()::text THEN c:=public.cuenta_de_registro(TG_TABLE_NAME,row_old); IF NOT public.es_titular(c) OR (row_new - ARRAY['archivado','actualizado_en']) IS DISTINCT FROM (row_old - ARRAY['archivado','actualizado_en']) OR NOT NEW.archivado THEN RAISE EXCEPTION 'Solo puedes archivar registros de tu cuenta o editar los que creaste'; END IF; END IF;
IF NOT v_sis AND TG_TABLE_NAME='cuentas' AND auth.uid() IS NOT NULL AND NOT public.tiene_rol('administrador') AND NOT public.tiene_rol('director') AND (row_new->>'titular_id' IS DISTINCT FROM row_old->>'titular_id' OR row_new->>'respaldo_id' IS DISTINCT FROM row_old->>'respaldo_id') THEN RAISE EXCEPTION 'No puedes reasignar la cuenta'; END IF;
END IF;
FOR f IN SELECT a.attname AS col,cl.relname AS tabla FROM pg_constraint co JOIN pg_class cl ON cl.oid=co.confrelid JOIN pg_namespace ns ON ns.oid=cl.relnamespace JOIN pg_attribute a ON a.attrelid=co.conrelid AND a.attnum=co.conkey[1] WHERE co.conrelid=TG_RELID AND co.contype='f' AND ns.nspname='public' AND cl.relname<>'organizaciones' LOOP
val:=(row_new->>f.col)::uuid; IF val IS NOT NULL THEN EXECUTE format('SELECT organizacion_id FROM public.%I WHERE id=$1',f.tabla) INTO org USING val; IF org IS DISTINCT FROM NEW.organizacion_id THEN RAISE EXCEPTION 'Referencia fuera de la organización'; END IF; END IF; END LOOP;
IF TG_TABLE_NAME='cuentas' THEN
IF NEW.giro_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.giros g WHERE g.id=NEW.giro_id AND g.industria_id=NEW.industria_id) THEN RAISE EXCEPTION 'El giro debe pertenecer a la industria'; END IF;
SELECT activo AND NOT archivado INTO active_owner FROM public.profiles WHERE id=NEW.titular_id FOR UPDATE;
IF NOT active_owner THEN RAISE EXCEPTION 'El titular debe estar activo'; END IF;
END IF;
IF TG_TABLE_NAME='adjuntos' THEN EXECUTE format('SELECT organizacion_id FROM public.%I WHERE id=$1',NEW.entidad_tipo) INTO org USING NEW.entidad_id; IF org IS DISTINCT FROM NEW.organizacion_id THEN RAISE EXCEPTION 'Adjunto fuera de la organización'; END IF; IF NEW.ruta_storage IS NOT NULL AND split_part(NEW.ruta_storage,'/',1)<>NEW.organizacion_id::text THEN RAISE EXCEPTION 'Carpeta de archivo inválida'; END IF; END IF;
NEW.actualizado_en:=now(); RETURN NEW; END $function$;

CREATE OR REPLACE FUNCTION public.hoy_mx() RETURNS date LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT (now() AT TIME ZONE 'America/Mexico_City')::date $$;

CREATE OR REPLACE FUNCTION public.puede_operar_cuenta(_cuenta_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS(SELECT 1 FROM public.cuentas WHERE id=_cuenta_id AND organizacion_id=public.mi_organizacion() AND NOT archivado)
 AND (public.tiene_rol('administrador') OR public.tiene_rol('director') OR (public.tiene_rol('ejecutivo') AND public.puede_editar_cuenta(_cuenta_id))) $$;

CREATE OR REPLACE FUNCTION public.validar_transaccion() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE ap text; BEGIN
IF TG_OP='UPDATE' AND NEW.estado IS DISTINCT FROM OLD.estado AND NOT ((OLD.estado='cotizada' AND NEW.estado IN ('ganada','perdida')) OR (OLD.estado='ganada' AND NEW.estado='entregada')) THEN
 RAISE EXCEPTION 'No se puede pasar de % a %', OLD.estado, NEW.estado; END IF;
IF NEW.estado IN ('ganada','entregada','perdida') THEN
 IF NEW.razon_id IS NULL THEN RAISE EXCEPTION 'La razón principal es obligatoria para marcar la transacción como ganada o perdida'; END IF;
 SELECT aplica_a INTO ap FROM public.razones WHERE id=NEW.razon_id;
 IF ap IS DISTINCT FROM (CASE WHEN NEW.estado='perdida' THEN 'no_compra' ELSE 'compra' END) THEN RAISE EXCEPTION 'La razón no corresponde al resultado de la transacción'; END IF;
END IF;
RETURN NEW; END $$;
CREATE TRIGGER transaccion_estados BEFORE INSERT OR UPDATE ON public.transacciones FOR EACH ROW EXECUTE FUNCTION public.validar_transaccion();

CREATE OR REPLACE FUNCTION public.actualizar_vencidos() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN PERFORM set_config('contacto.sistema','on',true);
UPDATE public.compromisos SET estado='vencido' WHERE organizacion_id=public.mi_organizacion() AND estado='pendiente' AND fecha_limite < public.hoy_mx() AND NOT archivado;
PERFORM set_config('contacto.sistema','off',true); END $$;

CREATE OR REPLACE FUNCTION public.cumplir_compromiso(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r record; BEGIN
SELECT * INTO r FROM public.compromisos WHERE id=_id AND organizacion_id=public.mi_organizacion() AND NOT archivado;
IF NOT FOUND THEN RAISE EXCEPTION 'Compromiso no encontrado'; END IF;
IF NOT (r.responsable_id=auth.uid() OR public.es_titular(r.cuenta_id) OR public.tiene_rol('administrador') OR public.tiene_rol('director')) THEN RAISE EXCEPTION 'Solo el responsable o el titular puede marcarlo cumplido'; END IF;
PERFORM set_config('contacto.sistema','on',true);
UPDATE public.compromisos SET estado='cumplido' WHERE id=_id;
PERFORM set_config('contacto.sistema','off',true); END $$;

CREATE OR REPLACE FUNCTION public.registrar_interaccion(_datos jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE org uuid := public.mi_organizacion(); cta uuid := (_datos->>'cuenta_id')::uuid; f date := (_datos->>'fecha')::date; nid uuid; pid uuid; x jsonb; n int; voz text := nullif(trim(coalesce(_datos->>'nota_voz_url','')),''); txt text := nullif(trim(coalesce(_datos->>'que_paso','')),'');
BEGIN
IF org IS NULL OR NOT public.puede_operar_cuenta(cta) THEN RAISE EXCEPTION 'No puedes registrar interacciones en esta cuenta'; END IF;
IF f IS NULL OR f > public.hoy_mx() THEN RAISE EXCEPTION 'La fecha no puede ser futura'; END IF;
IF txt IS NULL AND voz IS NULL THEN RAISE EXCEPTION 'Escribe qué pasó o graba una nota de voz'; END IF;
IF voz IS NOT NULL AND split_part(voz,'/',1)<>org::text THEN RAISE EXCEPTION 'Nota de voz inválida'; END IF;
SELECT count(*) INTO n FROM jsonb_array_elements_text(coalesce(_datos->'personas','[]'::jsonb)) p JOIN public.personas pe ON pe.id=p::uuid AND pe.cuenta_id=cta AND NOT pe.archivado;
IF n < 1 OR n <> jsonb_array_length(coalesce(_datos->'personas','[]'::jsonb)) THEN RAISE EXCEPTION 'Elige al menos una persona de esta cuenta'; END IF;
INSERT INTO public.interacciones(organizacion_id,cuenta_id,fecha,tipo,que_paso,nota_voz_url,nota_origen_id,creado_por)
 VALUES (org,cta,(f::timestamp + time '12:00') AT TIME ZONE 'America/Mexico_City',coalesce(nullif(_datos->>'tipo',''),'reunion'),txt,voz,nullif(_datos->>'nota_origen_id','')::uuid,auth.uid()) RETURNING id INTO nid;
INSERT INTO public.interaccion_personas(organizacion_id,interaccion_id,persona_id,creado_por) SELECT org,nid,p::uuid,auth.uid() FROM jsonb_array_elements_text(_datos->'personas') p;
FOR x IN SELECT * FROM jsonb_array_elements(coalesce(_datos->'compromisos','[]'::jsonb)) LOOP
 IF nullif(trim(x->>'descripcion'),'') IS NULL OR (x->>'fecha_limite') IS NULL THEN RAISE EXCEPTION 'Cada compromiso necesita descripción y fecha límite'; END IF;
 INSERT INTO public.compromisos(organizacion_id,cuenta_id,interaccion_id,descripcion,responsable_id,fecha_limite,estado,creado_por)
 VALUES (org,cta,nid,trim(x->>'descripcion'),coalesce(nullif(x->>'responsable_id','')::uuid,auth.uid()),(x->>'fecha_limite')::date,CASE WHEN (x->>'fecha_limite')::date < public.hoy_mx() THEN 'vencido' ELSE 'pendiente' END,auth.uid());
END LOOP;
x := _datos->'respuesta';
IF x IS NOT NULL AND jsonb_typeof(x)='object' AND nullif(trim(x->>'contenido'),'') IS NOT NULL THEN
 IF NOT EXISTS(SELECT 1 FROM public.preguntas WHERE id=(x->>'pregunta_id')::uuid AND organizacion_id=org AND NOT archivado AND (origen='plantilla' OR cuenta_id=cta)) THEN RAISE EXCEPTION 'Pregunta no válida para esta cuenta'; END IF;
 INSERT INTO public.respuestas(organizacion_id,pregunta_id,cuenta_id,persona_id,contenido,autor_id,fecha,creado_por)
 VALUES (org,(x->>'pregunta_id')::uuid,cta,nullif(x->>'persona_id','')::uuid,trim(x->>'contenido'),auth.uid(),now(),auth.uid());
END IF;
PERFORM set_config('contacto.sistema','on',true);
FOR x IN SELECT * FROM jsonb_array_elements(coalesce(_datos->'posturas','[]'::jsonb)) LOOP
 UPDATE public.personas SET postura=x->>'postura' WHERE id=(x->>'persona_id')::uuid AND cuenta_id=cta AND id IN (SELECT p::uuid FROM jsonb_array_elements_text(_datos->'personas') p);
END LOOP;
UPDATE public.cuentas SET fecha_ultimo_contacto=greatest(coalesce(fecha_ultimo_contacto,f),f) WHERE id=cta;
UPDATE public.personas SET fecha_ultimo_contacto=greatest(coalesce(fecha_ultimo_contacto,f),f) WHERE id IN (SELECT p::uuid FROM jsonb_array_elements_text(_datos->'personas') p);
PERFORM set_config('contacto.sistema','off',true);
RETURN nid; END $$;

CREATE OR REPLACE FUNCTION public.crear_nota(_datos jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE org uuid := public.mi_organizacion(); nid uuid; t text := _datos->>'tipo'; gestor boolean := public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista');
 ind jsonb := coalesce(_datos->'industrias','[]'::jsonb); cts jsonb := coalesce(_datos->'cuentas','[]'::jsonb); pers jsonb := coalesce(_datos->'personas','[]'::jsonb); v uuid;
BEGIN
IF org IS NULL THEN RAISE EXCEPTION 'Sin organización'; END IF;
IF jsonb_array_length(ind)+jsonb_array_length(cts)+jsonb_array_length(pers) = 0 THEN RAISE EXCEPTION 'Liga la nota al menos a una industria, cuenta o persona'; END IF;
IF NOT gestor THEN
 IF NOT public.tiene_rol('ejecutivo') OR jsonb_array_length(ind) > 0 THEN RAISE EXCEPTION 'No puedes crear esta nota'; END IF;
 FOR v IN SELECT p::uuid FROM jsonb_array_elements_text(cts) p LOOP IF NOT public.puede_editar_cuenta(v) THEN RAISE EXCEPTION 'Solo puedes ligar notas a tus cuentas'; END IF; END LOOP;
 FOR v IN SELECT pe.cuenta_id FROM jsonb_array_elements_text(pers) p JOIN public.personas pe ON pe.id=p::uuid LOOP IF NOT public.puede_editar_cuenta(v) THEN RAISE EXCEPTION 'Solo puedes ligar notas a personas de tus cuentas'; END IF; END LOOP;
END IF;
INSERT INTO public.notas(organizacion_id,tipo,titulo,contenido,fuente,enlace,fecha_ultima_validacion,estado_riesgo,creado_por)
 VALUES (org,t,trim(_datos->>'titulo'),nullif(trim(coalesce(_datos->>'contenido','')),''),nullif(trim(coalesce(_datos->>'fuente','')),''),nullif(trim(coalesce(_datos->>'enlace','')),''),
 CASE WHEN t IN ('historia_relacion','como_compra','preferencias','ventaja_competitiva') THEN public.hoy_mx() END, CASE WHEN t='riesgo' THEN 'abierto' END, auth.uid()) RETURNING id INTO nid;
INSERT INTO public.nota_industrias(organizacion_id,nota_id,industria_id,creado_por) SELECT org,nid,p::uuid,auth.uid() FROM jsonb_array_elements_text(ind) p;
INSERT INTO public.nota_cuentas(organizacion_id,nota_id,cuenta_id,creado_por) SELECT org,nid,p::uuid,auth.uid() FROM jsonb_array_elements_text(cts) p;
INSERT INTO public.nota_personas(organizacion_id,nota_id,persona_id,creado_por) SELECT org,nid,p::uuid,auth.uid() FROM jsonb_array_elements_text(pers) p;
RETURN nid; END $$;

CREATE OR REPLACE FUNCTION public.usar_nota(_nota uuid, _accion text, _persona uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE org uuid := public.mi_organizacion(); BEGIN
IF _accion NOT IN ('usada','descartada') THEN RAISE EXCEPTION 'Acción inválida'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.notas WHERE id=_nota AND organizacion_id=org AND NOT archivado) THEN RAISE EXCEPTION 'Nota no encontrada'; END IF;
IF _persona IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.personas WHERE id=_persona AND organizacion_id=org) THEN RAISE EXCEPTION 'Persona no encontrada'; END IF;
INSERT INTO public.usos_nota(organizacion_id,nota_id,perfil_id,persona_id,accion,fecha,creado_por) VALUES (org,_nota,auth.uid(),_persona,_accion,now(),auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.validar_nota(_nota uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
IF NOT EXISTS(SELECT 1 FROM public.notas WHERE id=_nota AND organizacion_id=public.mi_organizacion() AND NOT archivado AND tipo IN ('historia_relacion','como_compra','preferencias','ventaja_competitiva')) THEN RAISE EXCEPTION 'Esta nota no se valida'; END IF;
PERFORM set_config('contacto.sistema','on',true);
UPDATE public.notas SET fecha_ultima_validacion=public.hoy_mx() WHERE id=_nota;
PERFORM set_config('contacto.sistema','off',true); END $$;

REVOKE EXECUTE ON FUNCTION public.hoy_mx(), public.puede_operar_cuenta(uuid), public.validar_transaccion(), public.actualizar_vencidos(), public.cumplir_compromiso(uuid), public.registrar_interaccion(jsonb), public.crear_nota(jsonb), public.usar_nota(uuid,text,uuid), public.validar_nota(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hoy_mx(), public.puede_operar_cuenta(uuid), public.actualizar_vencidos(), public.cumplir_compromiso(uuid), public.registrar_interaccion(jsonb), public.crear_nota(jsonb), public.usar_nota(uuid,text,uuid), public.validar_nota(uuid) TO authenticated;