CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE OR REPLACE FUNCTION public.notas_de_cuenta(_id uuid) RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
SELECT n.id FROM notas n WHERE NOT n.archivado AND (
 EXISTS (SELECT 1 FROM nota_cuentas l WHERE l.nota_id=n.id AND l.cuenta_id=_id AND NOT l.archivado)
 OR EXISTS (SELECT 1 FROM nota_industrias l JOIN cuentas c ON c.industria_id=l.industria_id WHERE c.id=_id AND l.nota_id=n.id AND NOT l.archivado)
 OR EXISTS (SELECT 1 FROM nota_personas l JOIN personas p ON p.id=l.persona_id WHERE p.cuenta_id=_id AND l.nota_id=n.id AND NOT l.archivado AND NOT p.archivado)); $$;
REVOKE EXECUTE ON FUNCTION public.notas_de_cuenta(uuid) FROM public, anon, authenticated;
CREATE OR REPLACE FUNCTION public.calcular_salud(_id uuid, _respaldo uuid, _dias integer, OUT estado text, OUT motivo text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE ult date; hoy date := public.hoy_mx(); rojos text[] := '{}'; amar text[] := '{}'; sin integer;
BEGIN
 SELECT max((i.fecha AT TIME ZONE 'America/Mexico_City')::date) INTO ult FROM interacciones i WHERE i.cuenta_id=_id AND NOT i.archivado;
 sin := CASE WHEN ult IS NULL THEN NULL ELSE hoy - ult END;
 IF _respaldo IS NULL THEN rojos := array_append(rojos, 'Sin respaldo'); END IF;
 IF sin IS NULL THEN rojos := array_append(rojos, 'Sin interacciones registradas');
 ELSIF sin > 2*_dias THEN rojos := array_append(rojos, format('%s días sin interacción', sin));
 ELSIF sin > _dias THEN amar := array_append(amar, format('%s días sin interacción', sin)); END IF;
 IF EXISTS (SELECT 1 FROM notas n WHERE n.id IN (SELECT public.notas_de_cuenta(_id)) AND n.tipo='riesgo' AND coalesce(n.estado_riesgo,'abierto')<>'cerrado') THEN rojos := array_append(rojos, 'Nota de riesgo abierta'); END IF;
 IF EXISTS (SELECT 1 FROM personas p WHERE p.cuenta_id=_id AND NOT p.archivado AND p.rol_compra='decisor_economico' AND p.estado='salio_empresa')
 AND NOT EXISTS (SELECT 1 FROM personas p WHERE p.cuenta_id=_id AND NOT p.archivado AND p.rol_compra='decisor_economico' AND p.estado='activa') THEN rojos := array_append(rojos, 'El decisor económico salió y no hay otro activo'); END IF;
 IF EXISTS (SELECT 1 FROM compromisos k WHERE k.cuenta_id=_id AND NOT k.archivado AND k.estado<>'cumplido' AND k.fecha_limite < hoy) THEN amar := array_append(amar, 'Compromisos vencidos'); END IF;
 IF NOT EXISTS (SELECT 1 FROM notas n WHERE n.id IN (SELECT public.notas_de_cuenta(_id)) AND n.tipo IN ('historia_relacion','como_compra','preferencias','ventaja_competitiva') AND n.fecha_ultima_validacion >= hoy - 90) THEN amar := array_append(amar, 'Conocimiento sin validar en 90 días'); END IF;
 IF (SELECT count(DISTINCT r.persona_id) FROM relaciones_internas r JOIN personas p ON p.id=r.persona_id WHERE p.cuenta_id=_id AND NOT r.archivado AND NOT p.archivado) < 2 THEN amar := array_append(amar, 'Menos de dos personas con relación interna'); END IF;
 IF coalesce(array_length(rojos,1),0) > 0 THEN estado := 'rojo'; motivo := array_to_string(rojos || amar, ' · ');
 ELSIF coalesce(array_length(amar,1),0) > 0 THEN estado := 'amarillo'; motivo := array_to_string(amar, ' · ');
 ELSE estado := 'verde'; motivo := NULL; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.calcular_salud(uuid,uuid,integer) FROM public, anon, authenticated;
CREATE OR REPLACE FUNCTION public.salud_relacionada() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c uuid; org uuid := NEW.organizacion_id; prev text := current_setting('contacto.sistema', true); BEGIN
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.cuentas SET actualizado_en=now() WHERE organizacion_id=org AND NOT archivado;
 PERFORM set_config('contacto.sistema',coalesce(prev,''),true); RETURN NULL; END $$;
CREATE TRIGGER zz_salud AFTER INSERT OR UPDATE ON public.nota_industrias FOR EACH ROW EXECUTE FUNCTION public.salud_relacionada();
CREATE TRIGGER zz_salud AFTER INSERT OR UPDATE ON public.nota_personas FOR EACH ROW EXECUTE FUNCTION public.salud_relacionada();
CREATE OR REPLACE FUNCTION public.recalcular_salud_todas() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE prev text := current_setting('contacto.sistema', true); BEGIN
 PERFORM set_config('contacto.sistema','on',true); UPDATE public.cuentas SET actualizado_en=now() WHERE NOT archivado;
 PERFORM set_config('contacto.sistema',coalesce(prev,''),true);
END $$;
REVOKE EXECUTE ON FUNCTION public.recalcular_salud_todas() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recalcular_salud_todas() TO service_role;
SELECT public.recalcular_salud_todas();