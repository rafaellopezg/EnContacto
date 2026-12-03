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
 IF NOT global AND (_visita IS DISTINCT FROM actual.preparar_visita OR _voz IS DISTINCT FROM actual.transcribir_voz) THEN RAISE EXCEPTION 'Solo el superadministrador puede autorizar funciones de IA'; END IF;
 UPDATE public.ia_configuracion SET activa=_activa,preparar_visita=_visita,transcribir_voz=_voz,cuota_mensual=_cuota,pausa=CASE WHEN global THEN NULL ELSE actual.pausa END,actualizado_en=now() WHERE organizacion_id=_org;
 INSERT INTO public.ia_config_cambios(organizacion_id,perfil_id,configuracion) VALUES(_org,auth.uid(),jsonb_build_object('activa',_activa,'preparar_visita',_visita,'transcribir_voz',_voz,'cuota_mensual',_cuota));
END $$;
REVOKE EXECUTE ON FUNCTION public.configurar_ia(uuid,boolean,boolean,boolean,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.configurar_ia(uuid,boolean,boolean,boolean,integer) TO authenticated, service_role;