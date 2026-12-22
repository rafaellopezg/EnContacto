CREATE OR REPLACE FUNCTION public.proteger_evidencia_compromiso() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.estado='cumplido' AND
  (NEW.evidencia_cumplimiento IS DISTINCT FROM OLD.evidencia_cumplimiento OR NEW.cumplido_en IS DISTINCT FROM OLD.cumplido_en OR NEW.cumplido_por IS DISTINCT FROM OLD.cumplido_por) THEN
  RAISE EXCEPTION 'La evidencia de cumplimiento no se puede cambiar';
 END IF;
 IF (TG_OP='INSERT' AND NEW.estado='cumplido') OR (TG_OP='UPDATE' AND NEW.estado='cumplido' AND OLD.estado IS DISTINCT FROM 'cumplido') THEN
  IF NEW.evidencia_cumplimiento IS NULL OR char_length(btrim(NEW.evidencia_cumplimiento)) < 5 OR char_length(NEW.evidencia_cumplimiento) > 2000 THEN
   RAISE EXCEPTION 'Describe la evidencia de cumplimiento, entre 5 y 2000 caracteres';
  END IF;
  NEW.evidencia_cumplimiento:=btrim(NEW.evidencia_cumplimiento);
  NEW.cumplido_en:=now();
  NEW.cumplido_por:=auth.uid();
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER aaa_proteger_evidencia_compromiso BEFORE INSERT OR UPDATE ON public.compromisos
FOR EACH ROW EXECUTE FUNCTION public.proteger_evidencia_compromiso();