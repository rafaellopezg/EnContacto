CREATE OR REPLACE FUNCTION public.es_superadmin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.superadministradores s JOIN public.profiles p ON p.id=s.perfil_id WHERE s.perfil_id = auth.uid() AND p.activo AND NOT p.archivado) $$;

CREATE OR REPLACE FUNCTION public.validar_tenant_global()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP='UPDATE' AND auth.uid() IS NOT NULL AND NEW.id=(SELECT p.organizacion_id FROM public.profiles p WHERE p.id=auth.uid()) AND public.es_superadmin() AND (NEW.estado<>'activa' OR NEW.fecha_fin_prueba IS NOT NULL) THEN
  RAISE EXCEPTION 'Tu organización de superadministrador debe permanecer activa y sin vencimiento';
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.validar_tenant_global() FROM public, anon;
CREATE TRIGGER validar_tenant_global BEFORE UPDATE ON public.organizaciones FOR EACH ROW EXECUTE FUNCTION public.validar_tenant_global();

CREATE OR REPLACE FUNCTION public.preparar_catalogo_tenant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.industrias (organizacion_id,nombre,creado_por) VALUES (NEW.id,coalesce(nullif(trim(NEW.sector),''),'General'),NEW.creado_por);
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.preparar_catalogo_tenant() FROM public, anon;
CREATE TRIGGER preparar_catalogo_tenant AFTER INSERT ON public.organizaciones FOR EACH ROW EXECUTE FUNCTION public.preparar_catalogo_tenant();
