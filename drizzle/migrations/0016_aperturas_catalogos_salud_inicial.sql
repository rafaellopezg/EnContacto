CREATE TABLE public.aperturas_ficha (
 id uuid PRIMARY KEY,
 organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id),
 perfil_id uuid NOT NULL REFERENCES public.profiles(id),
 entidad_tipo text NOT NULL CHECK (entidad_tipo IN ('cuentas','personas','notas')),
 entidad_id uuid NOT NULL,
 nombre_ficha text NOT NULL,
 fecha timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.aperturas_ficha TO authenticated;
GRANT ALL ON public.aperturas_ficha TO service_role;
ALTER TABLE public.aperturas_ficha ENABLE ROW LEVEL SECURITY;
CREATE POLICY administrador_consulta ON public.aperturas_ficha FOR SELECT TO authenticated USING (organizacion_id=public.mi_organizacion() AND public.tiene_rol('administrador'));
CREATE INDEX aperturas_org_fecha ON public.aperturas_ficha(organizacion_id,fecha DESC);
CREATE OR REPLACE FUNCTION public.registrar_apertura(_evento uuid,_tipo text,_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid:=public.mi_organizacion(); nombre text; BEGIN
 IF org IS NULL OR auth.uid() IS NULL THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF _tipo NOT IN ('cuentas','personas','notas') THEN RAISE EXCEPTION 'Ficha inválida'; END IF;
 EXECUTE format('SELECT %I FROM public.%I WHERE id=$1 AND organizacion_id=$2 AND NOT archivado',CASE WHEN _tipo='notas' THEN 'titulo' ELSE 'nombre' END,_tipo) INTO nombre USING _id,org;
 IF nombre IS NULL THEN RAISE EXCEPTION 'Ficha no disponible'; END IF;
 INSERT INTO public.aperturas_ficha(id,organizacion_id,perfil_id,entidad_tipo,entidad_id,nombre_ficha) VALUES(_evento,org,auth.uid(),_tipo,_id,nombre) ON CONFLICT(id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.registrar_apertura(uuid,text,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.registrar_apertura(uuid,text,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.salud_cuenta_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s record; edad integer; BEGIN
 edad:=public.hoy_mx()-(NEW.creado_en AT TIME ZONE 'America/Mexico_City')::date;
 IF edad>=0 AND edad<30 THEN NEW.estado_salud:='amarillo'; NEW.motivo_salud:='Cuenta nueva · primeros 30 días';
 ELSE SELECT * INTO s FROM public.calcular_salud(NEW.id,NEW.respaldo_id,NEW.dias_sin_contacto); NEW.estado_salud:=s.estado; NEW.motivo_salud:=s.motivo; END IF;
 RETURN NEW; END $$;
DO $outer$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public.calcular_salud(uuid,uuid,integer)'::regprocedure) INTO def;
 def:=replace(def,E'BEGIN\n',E'BEGIN\n IF EXISTS (SELECT 1 FROM public.cuentas c WHERE c.id=_id AND public.hoy_mx()-(c.creado_en AT TIME ZONE ''America/Mexico_City'')::date BETWEEN 0 AND 29) THEN estado:=''amarillo''; motivo:=''Cuenta nueva · primeros 30 días''; RETURN; END IF;\n');
 EXECUTE def;
END $outer$;
SELECT public.recalcular_salud_todas();
CREATE OR REPLACE FUNCTION public.listar_catalogos_admin() RETURNS TABLE(catalogo text,id uuid,nombre text,archivado boolean,industria_id uuid,aplica_a text,orden integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t text; org uuid:=public.mi_organizacion(); BEGIN
 IF org IS NULL OR NOT public.tiene_rol('administrador') THEN RAISE EXCEPTION 'Solo el administrador puede gestionar catálogos'; END IF;
 FOREACH t IN ARRAY ARRAY['industrias','giros','grupos','zonas','estados_mx','lineas_producto','razones','preguntas'] LOOP
 RETURN QUERY EXECUTE format('SELECT %L::text,id,%I,archivado,%s,%s,%s FROM public.%I WHERE organizacion_id=$1 %s ORDER BY %I',t,CASE WHEN t='preguntas' THEN 'texto' ELSE 'nombre' END,CASE WHEN t='giros' THEN 'industria_id' ELSE 'NULL::uuid' END,CASE WHEN t='razones' THEN 'aplica_a' ELSE 'NULL::text' END,CASE WHEN t='preguntas' THEN 'orden' ELSE 'NULL::integer' END,t,CASE WHEN t='preguntas' THEN 'AND origen=''plantilla''' ELSE '' END,CASE WHEN t='preguntas' THEN 'texto' ELSE 'nombre' END) USING org;
 END LOOP; END $$;
REVOKE ALL ON FUNCTION public.listar_catalogos_admin() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.listar_catalogos_admin() TO authenticated;
CREATE OR REPLACE FUNCTION public.guardar_catalogo_admin(_catalogo text,_id uuid,_nombre text,_archivado boolean,_industria uuid DEFAULT NULL,_aplica text DEFAULT NULL,_orden integer DEFAULT 0) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid:=public.mi_organizacion(); resultado uuid; columna text; BEGIN
 IF org IS NULL OR NOT public.tiene_rol('administrador') THEN RAISE EXCEPTION 'Solo el administrador puede gestionar catálogos'; END IF;
 IF _catalogo NOT IN ('industrias','giros','grupos','zonas','estados_mx','lineas_producto','razones','preguntas') THEN RAISE EXCEPTION 'Catálogo inválido'; END IF;
 IF length(trim(_nombre))<2 OR length(trim(_nombre))>500 THEN RAISE EXCEPTION 'Revisa el nombre'; END IF;
 IF _catalogo='giros' AND NOT EXISTS(SELECT 1 FROM public.industrias WHERE id=_industria AND organizacion_id=org AND (NOT archivado OR _archivado)) THEN RAISE EXCEPTION 'Selecciona una industria activa'; END IF;
 IF _catalogo='razones' AND _aplica NOT IN ('ganada','perdida','ambas') THEN RAISE EXCEPTION 'Selecciona a qué aplica la razón'; END IF;
 columna:=CASE WHEN _catalogo='preguntas' THEN 'texto' ELSE 'nombre' END;
 IF _id IS NULL THEN
 EXECUTE format('INSERT INTO public.%I(organizacion_id,%I,creado_por,archivado%s) VALUES($1,$2,$3,$4%s) RETURNING id',_catalogo,columna,CASE _catalogo WHEN 'giros' THEN ',industria_id' WHEN 'razones' THEN ',aplica_a' WHEN 'preguntas' THEN ',origen,orden' ELSE '' END,CASE _catalogo WHEN 'giros' THEN ',$5' WHEN 'razones' THEN ',$6' WHEN 'preguntas' THEN ',''plantilla'',$7' ELSE '' END) INTO resultado USING org,trim(_nombre),auth.uid(),_archivado,_industria,_aplica,_orden;
 ELSE
 EXECUTE format('UPDATE public.%I SET %I=$2,archivado=$4%s WHERE id=$8 AND organizacion_id=$1 %s RETURNING id',_catalogo,columna,CASE _catalogo WHEN 'giros' THEN ',industria_id=$5' WHEN 'razones' THEN ',aplica_a=$6' WHEN 'preguntas' THEN ',orden=$7' ELSE '' END,CASE WHEN _catalogo='preguntas' THEN 'AND origen=''plantilla''' ELSE '' END) INTO resultado USING org,trim(_nombre),auth.uid(),_archivado,_industria,_aplica,_orden,_id;
 END IF;
 IF resultado IS NULL THEN RAISE EXCEPTION 'Registro no disponible'; END IF;
 RETURN resultado;
END $$;
REVOKE ALL ON FUNCTION public.guardar_catalogo_admin(text,uuid,text,boolean,uuid,text,integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.guardar_catalogo_admin(text,uuid,text,boolean,uuid,text,integer) TO authenticated;