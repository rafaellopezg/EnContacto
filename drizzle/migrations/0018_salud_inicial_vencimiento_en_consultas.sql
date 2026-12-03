CREATE OR REPLACE FUNCTION public.actualizar_salud_inicial() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid:=public.mi_organizacion(); prev text:=current_setting('contacto.sistema',true); BEGIN
 IF org IS NULL OR auth.uid() IS NULL THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.cuentas SET actualizado_en=now() WHERE organizacion_id=org AND NOT archivado AND motivo_salud='Cuenta nueva · primeros 30 días' AND public.hoy_mx()-(creado_en AT TIME ZONE 'America/Mexico_City')::date>=30;
 PERFORM set_config('contacto.sistema',coalesce(prev,''),true);
END $$;
REVOKE ALL ON FUNCTION public.actualizar_salud_inicial() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.actualizar_salud_inicial() TO authenticated;