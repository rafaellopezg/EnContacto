CREATE TABLE public.preparaciones_visita (
 id uuid PRIMARY KEY REFERENCES public.ia_solicitudes(id) ON DELETE CASCADE,
 organizacion_id uuid NOT NULL REFERENCES public.organizaciones(id),
 cuenta_id uuid NOT NULL REFERENCES public.cuentas(id),
 perfil_id uuid NOT NULL REFERENCES public.profiles(id),
 usuario_nombre text NOT NULL,
 contenido text NOT NULL,
 guardado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX preparaciones_visita_org_idx ON public.preparaciones_visita(organizacion_id);
CREATE INDEX preparaciones_visita_cuenta_fecha_idx ON public.preparaciones_visita(cuenta_id,guardado_en DESC,id DESC);
CREATE INDEX preparaciones_visita_perfil_idx ON public.preparaciones_visita(perfil_id);
GRANT SELECT ON public.preparaciones_visita TO authenticated;
GRANT ALL ON public.preparaciones_visita TO service_role;
ALTER TABLE public.preparaciones_visita ENABLE ROW LEVEL SECURITY;
CREATE POLICY leer_preparaciones ON public.preparaciones_visita FOR SELECT TO authenticated USING (organizacion_id=(select public.mi_organizacion()) AND public.puede_ver_cuenta(cuenta_id));
CREATE FUNCTION public.guardar_preparacion_visita(_solicitud uuid,_cuenta uuid,_contenido text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o uuid := public.mi_organizacion(); n text;
BEGIN
 IF o IS NULL OR NOT public.puede_ver_cuenta(_cuenta) THEN RAISE EXCEPTION 'No tienes acceso a esta cuenta'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ia_solicitudes WHERE id=_solicitud AND organizacion_id=o AND perfil_id=auth.uid() AND cuenta_id=_cuenta AND funcion='preparar_visita' AND estado='completada') THEN RAISE EXCEPTION 'Sólo puedes guardar una preparación propia completada de esta cuenta'; END IF;
 IF _contenido IS NULL OR length(btrim(_contenido))=0 OR length(_contenido)>100000 THEN RAISE EXCEPTION 'La preparación debe contener texto y no superar 100000 caracteres'; END IF;
 SELECT nombre INTO n FROM public.profiles WHERE id=auth.uid() AND organizacion_id=o;
 INSERT INTO public.preparaciones_visita(id,organizacion_id,cuenta_id,perfil_id,usuario_nombre,contenido) VALUES(_solicitud,o,_cuenta,auth.uid(),n,_contenido) ON CONFLICT(id) DO NOTHING;
 RETURN _solicitud;
END $$;
REVOKE ALL ON FUNCTION public.guardar_preparacion_visita(uuid,uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.guardar_preparacion_visita(uuid,uuid,text) TO authenticated,service_role;