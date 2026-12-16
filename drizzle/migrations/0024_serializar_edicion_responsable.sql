CREATE TABLE public.tenant_edicion_locks (organizacion_id uuid PRIMARY KEY REFERENCES public.organizaciones(id), operacion uuid NOT NULL, creado_en timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.tenant_edicion_locks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_edicion_locks FROM anon,authenticated;
GRANT ALL ON public.tenant_edicion_locks TO service_role;
CREATE FUNCTION public.bloquear_edicion_tenant(_org uuid,_operacion uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 INSERT INTO public.tenant_edicion_locks(organizacion_id,operacion) VALUES(_org,_operacion) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RAISE EXCEPTION 'Ya hay una edición del administrador en curso. Vuelve a abrir el tenant cuando termine.'; END IF;
END $$;
CREATE FUNCTION public.liberar_edicion_tenant(_org uuid,_operacion uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ DELETE FROM public.tenant_edicion_locks WHERE organizacion_id=_org AND operacion=_operacion; $$;
REVOKE ALL ON FUNCTION public.bloquear_edicion_tenant(uuid,uuid),public.liberar_edicion_tenant(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bloquear_edicion_tenant(uuid,uuid),public.liberar_edicion_tenant(uuid,uuid) TO service_role;