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
 IF EXISTS (SELECT 1 FROM nota_cuentas nc JOIN notas n ON n.id=nc.nota_id WHERE nc.cuenta_id=_id AND NOT nc.archivado AND NOT n.archivado AND n.tipo='riesgo' AND coalesce(n.estado_riesgo,'abierto')<>'cerrado') THEN rojos := array_append(rojos, 'Nota de riesgo abierta'); END IF;
 IF EXISTS (SELECT 1 FROM personas p WHERE p.cuenta_id=_id AND NOT p.archivado AND p.rol_compra='decisor_economico' AND p.estado='salio_empresa')
  AND NOT EXISTS (SELECT 1 FROM personas p WHERE p.cuenta_id=_id AND NOT p.archivado AND p.rol_compra='decisor_economico' AND p.estado='activa') THEN rojos := array_append(rojos, 'El decisor económico salió y no hay otro activo'); END IF;
 IF EXISTS (SELECT 1 FROM compromisos k WHERE k.cuenta_id=_id AND NOT k.archivado AND k.estado<>'cumplido' AND k.fecha_limite < hoy) THEN amar := array_append(amar, 'Compromisos vencidos'); END IF;
 IF NOT EXISTS (SELECT 1 FROM nota_cuentas nc JOIN notas n ON n.id=nc.nota_id WHERE nc.cuenta_id=_id AND NOT nc.archivado AND NOT n.archivado AND n.fecha_ultima_validacion >= hoy - 90) THEN amar := array_append(amar, 'Conocimiento sin validar en 90 días'); END IF;
 IF (SELECT count(DISTINCT r.persona_id) FROM relaciones_internas r JOIN personas p ON p.id=r.persona_id WHERE p.cuenta_id=_id AND NOT r.archivado AND NOT p.archivado) < 2 THEN amar := array_append(amar, 'Menos de dos personas con relación interna'); END IF;
 IF coalesce(array_length(rojos,1),0) > 0 THEN estado := 'rojo'; motivo := array_to_string(rojos || amar, ' · ');
 ELSIF coalesce(array_length(amar,1),0) > 0 THEN estado := 'amarillo'; motivo := array_to_string(amar, ' · ');
 ELSE estado := 'verde'; motivo := NULL; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.calcular_salud(uuid,uuid,integer) FROM anon, public;

CREATE OR REPLACE FUNCTION public.salud_cuenta_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE s record; BEGIN
 SELECT * INTO s FROM public.calcular_salud(NEW.id, NEW.respaldo_id, NEW.dias_sin_contacto);
 NEW.estado_salud := s.estado; NEW.motivo_salud := s.motivo; RETURN NEW; END $$;
CREATE TRIGGER zz_salud BEFORE INSERT OR UPDATE ON public.cuentas FOR EACH ROW EXECUTE FUNCTION public.salud_cuenta_trigger();

CREATE OR REPLACE FUNCTION public.recalcular_salud(_cuenta uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE prev text := current_setting('contacto.sistema', true); BEGIN
 IF _cuenta IS NULL THEN RETURN; END IF;
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.cuentas SET actualizado_en=now() WHERE id=_cuenta;
 PERFORM set_config('contacto.sistema',coalesce(prev,''),true);
END $$;
REVOKE EXECUTE ON FUNCTION public.recalcular_salud(uuid) FROM anon, public;

CREATE OR REPLACE FUNCTION public.salud_relacionada() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r jsonb := to_jsonb(coalesce(NEW, OLD)); c uuid; BEGIN
 IF TG_TABLE_NAME='relaciones_internas' THEN SELECT cuenta_id INTO c FROM personas WHERE id=(r->>'persona_id')::uuid;
 ELSIF TG_TABLE_NAME='notas' THEN
  FOR c IN SELECT cuenta_id FROM nota_cuentas WHERE nota_id=(r->>'id')::uuid LOOP PERFORM public.recalcular_salud(c); END LOOP; RETURN NULL;
 ELSE c := (r->>'cuenta_id')::uuid; END IF;
 PERFORM public.recalcular_salud(c); RETURN NULL; END $$;
CREATE TRIGGER zz_salud AFTER INSERT OR UPDATE ON public.interacciones FOR EACH ROW EXECUTE FUNCTION public.salud_relacionada();
CREATE TRIGGER zz_salud AFTER INSERT OR UPDATE ON public.compromisos FOR EACH ROW EXECUTE FUNCTION public.salud_relacionada();
CREATE TRIGGER zz_salud AFTER INSERT OR UPDATE ON public.personas FOR EACH ROW EXECUTE FUNCTION public.salud_relacionada();
CREATE TRIGGER zz_salud AFTER INSERT OR UPDATE ON public.relaciones_internas FOR EACH ROW EXECUTE FUNCTION public.salud_relacionada();
CREATE TRIGGER zz_salud AFTER INSERT OR UPDATE ON public.nota_cuentas FOR EACH ROW EXECUTE FUNCTION public.salud_relacionada();
CREATE TRIGGER zz_salud AFTER UPDATE ON public.notas FOR EACH ROW EXECUTE FUNCTION public.salud_relacionada();

CREATE OR REPLACE FUNCTION public.recalcular_salud_todas() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN PERFORM set_config('contacto.sistema','on',true); UPDATE public.cuentas SET actualizado_en=now() WHERE NOT archivado; END $$;
REVOKE EXECUTE ON FUNCTION public.recalcular_salud_todas() FROM anon, authenticated, public;

CREATE TABLE public.envios_resumen (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id),
 perfil_id uuid NOT NULL REFERENCES public.profiles(id),
 fecha timestamptz NOT NULL DEFAULT now(),
 razones integer NOT NULL,
 claves text[] NOT NULL DEFAULT '{}'
);
GRANT SELECT ON public.envios_resumen TO authenticated;
GRANT ALL ON public.envios_resumen TO service_role;
ALTER TABLE public.envios_resumen ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Gestores leen envíos de su organización" ON public.envios_resumen FOR SELECT TO authenticated
 USING (organizacion_id = public.mi_organizacion() AND (public.tiene_rol('administrador') OR public.tiene_rol('director')));

SELECT public.recalcular_salud_todas();