ALTER TABLE public.compromisos
 ADD COLUMN IF NOT EXISTS evidencia_cumplimiento text,
 ADD COLUMN IF NOT EXISTS cumplido_en timestamptz,
 ADD COLUMN IF NOT EXISTS cumplido_por uuid REFERENCES public.profiles(id);

ALTER TABLE public.compromisos
 ADD CONSTRAINT compromisos_evidencia_longitud CHECK (evidencia_cumplimiento IS NULL OR char_length(btrim(evidencia_cumplimiento)) BETWEEN 5 AND 2000);

CREATE INDEX IF NOT EXISTS compromisos_cumplido_por_idx ON public.compromisos(cumplido_por);

CREATE OR REPLACE FUNCTION public.configurar_ia(_org uuid, _activa boolean, _visita boolean, _voz boolean, _cuota integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE global boolean := public.es_superadmin(); actual public.ia_configuracion;
BEGIN
 IF NOT global AND (public.mi_organizacion() IS NULL OR _org IS DISTINCT FROM public.mi_organizacion() OR NOT public.tiene_rol('administrador')) THEN
  RAISE EXCEPTION 'Solo el administrador puede configurar IA de su propia empresa';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.organizaciones WHERE id=_org AND NOT archivado) THEN RAISE EXCEPTION 'Empresa no disponible'; END IF;
 IF _cuota IS NULL OR _cuota < 0 OR _cuota > 10000 OR _activa IS NULL OR _visita IS NULL OR _voz IS NULL OR (_activa AND _cuota=0) THEN RAISE EXCEPTION 'Cuota o activación de IA no válida'; END IF;
 SELECT * INTO actual FROM public.ia_configuracion WHERE organizacion_id=_org FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Configuración de IA no disponible'; END IF;
 IF NOT global AND _cuota IS DISTINCT FROM actual.cuota_mensual THEN RAISE EXCEPTION 'Solo el superadministrador puede cambiar la cuota mensual de IA'; END IF;
 IF NOT global AND (_visita IS DISTINCT FROM actual.preparar_visita OR _voz IS DISTINCT FROM actual.transcribir_voz) THEN RAISE EXCEPTION 'Solo el superadministrador puede autorizar funciones de IA'; END IF;
 UPDATE public.ia_configuracion SET activa=_activa,preparar_visita=_visita,transcribir_voz=_voz,cuota_mensual=CASE WHEN global THEN _cuota ELSE actual.cuota_mensual END,pausa=CASE WHEN global THEN NULL ELSE actual.pausa END,actualizado_en=now() WHERE organizacion_id=_org;
 INSERT INTO public.ia_config_cambios(organizacion_id,perfil_id,configuracion) VALUES(_org,auth.uid(),jsonb_build_object('activa',_activa,'preparar_visita',_visita,'transcribir_voz',_voz,'cuota_mensual',CASE WHEN global THEN _cuota ELSE actual.cuota_mensual END));
END $$;
REVOKE EXECUTE ON FUNCTION public.configurar_ia(uuid,boolean,boolean,boolean,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.configurar_ia(uuid,boolean,boolean,boolean,integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.proteger_salud_persona() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF auth.uid() IS NOT NULL
  AND (NEW.estado IS DISTINCT FROM OLD.estado OR NEW.rol_compra IS DISTINCT FROM OLD.rol_compra)
  AND NOT (public.tiene_rol('administrador') OR public.tiene_rol('director')) THEN
  RAISE EXCEPTION 'Solo un director o administrador puede cambiar el estado o el rol en la compra';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.proteger_salud_persona() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER aaa_proteger_salud_persona BEFORE UPDATE ON public.personas
FOR EACH ROW EXECUTE FUNCTION public.proteger_salud_persona();

CREATE OR REPLACE FUNCTION public.proteger_vinculo_salud_nota() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT (public.tiene_rol('administrador') OR public.tiene_rol('director')) THEN
  IF TG_OP='UPDATE' AND (NEW.nota_id IS DISTINCT FROM OLD.nota_id OR NEW.persona_id IS DISTINCT FROM OLD.persona_id OR NEW.archivado IS DISTINCT FROM OLD.archivado) THEN
   RAISE EXCEPTION 'Solo un director o administrador puede cambiar las personas vinculadas a una nota';
  ELSIF TG_OP='INSERT' AND NEW.archivado THEN
   RAISE EXCEPTION 'Solo un director o administrador puede crear un vínculo archivado';
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.proteger_vinculo_salud_nota() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER aaa_proteger_vinculo_salud_nota BEFORE INSERT OR UPDATE ON public.nota_personas
FOR EACH ROW EXECUTE FUNCTION public.proteger_vinculo_salud_nota();

CREATE OR REPLACE FUNCTION public.proteger_evidencia_compromiso() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.estado='cumplido' AND
  (NEW.evidencia_cumplimiento IS DISTINCT FROM OLD.evidencia_cumplimiento OR NEW.cumplido_en IS DISTINCT FROM OLD.cumplido_en OR NEW.cumplido_por IS DISTINCT FROM OLD.cumplido_por) THEN
  RAISE EXCEPTION 'La evidencia de cumplimiento no se puede cambiar';
 END IF;
 IF TG_OP='UPDATE' AND NEW.estado='cumplido' AND OLD.estado IS DISTINCT FROM 'cumplido' THEN
  IF NEW.evidencia_cumplimiento IS NULL OR char_length(btrim(NEW.evidencia_cumplimiento)) < 5 OR char_length(NEW.evidencia_cumplimiento) > 2000 THEN
   RAISE EXCEPTION 'Describe la evidencia de cumplimiento, entre 5 y 2000 caracteres';
  END IF;
  NEW.evidencia_cumplimiento:=btrim(NEW.evidencia_cumplimiento);
  NEW.cumplido_en:=now();
  NEW.cumplido_por:=auth.uid();
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.proteger_evidencia_compromiso() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER aaa_proteger_evidencia_compromiso BEFORE UPDATE ON public.compromisos
FOR EACH ROW EXECUTE FUNCTION public.proteger_evidencia_compromiso();

CREATE OR REPLACE FUNCTION public.cumplir_compromiso_con_evidencia(_id uuid, _evidencia text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r public.compromisos; prev text := current_setting('contacto.sistema', true); texto text := btrim(coalesce(_evidencia,''));
BEGIN
 IF char_length(texto) < 5 OR char_length(texto) > 2000 THEN RAISE EXCEPTION 'Describe la evidencia de cumplimiento, entre 5 y 2000 caracteres'; END IF;
 SELECT * INTO r FROM public.compromisos WHERE id=_id AND organizacion_id=public.mi_organizacion() AND NOT archivado FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Compromiso no encontrado'; END IF;
 IF r.estado='cumplido' THEN RAISE EXCEPTION 'El compromiso ya está cumplido'; END IF;
 IF NOT (r.responsable_id=auth.uid() OR public.es_titular(r.cuenta_id) OR public.tiene_rol('administrador') OR public.tiene_rol('director')) THEN RAISE EXCEPTION 'Solo el responsable o el titular puede marcarlo cumplido'; END IF;
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.compromisos SET estado='cumplido',evidencia_cumplimiento=texto,cumplido_en=now(),cumplido_por=auth.uid() WHERE id=r.id;
 PERFORM set_config('contacto.sistema',coalesce(prev,''),true);
END $$;
REVOKE EXECUTE ON FUNCTION public.cumplir_compromiso_con_evidencia(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cumplir_compromiso_con_evidencia(uuid,text) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.cumplir_compromiso(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cumplir_compromiso(uuid) TO service_role;
COMMENT ON FUNCTION public.cumplir_compromiso(uuid) IS 'DEPRECATED: reemplazado por cumplir_compromiso_con_evidencia(uuid,text); no disponible para usuarios autenticados.';