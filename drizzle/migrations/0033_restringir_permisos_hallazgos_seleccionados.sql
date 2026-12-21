ALTER POLICY org_read ON public.usos_nota USING (organizacion_id=public.mi_organizacion() AND (public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista')));
ALTER POLICY roles_read ON public.usuario_roles USING (organizacion_id=public.mi_organizacion() AND (perfil_id=auth.uid() OR public.tiene_rol('administrador')));
ALTER POLICY org_read ON public.coberturas USING (organizacion_id=public.mi_organizacion() AND (public.tiene_rol('administrador') OR public.tiene_rol('director') OR auth.uid() IN (ausente_id,cubre_id)));
CREATE OR REPLACE FUNCTION public.proteger_parametros_salud() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF TG_OP='INSERT' THEN NEW.creado_en:=now();
 ELSE
  IF NEW.creado_en IS DISTINCT FROM OLD.creado_en THEN RAISE EXCEPTION 'La fecha de creación no se puede cambiar'; END IF;
  IF NEW.dias_sin_contacto IS DISTINCT FROM OLD.dias_sin_contacto AND auth.uid() IS NOT NULL AND NOT (public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista')) THEN RAISE EXCEPTION 'No tienes permiso para cambiar el umbral de salud'; END IF;
 END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.proteger_parametros_salud() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER aaa_proteger_parametros_salud BEFORE INSERT OR UPDATE ON public.cuentas FOR EACH ROW EXECUTE FUNCTION public.proteger_parametros_salud();
CREATE OR REPLACE FUNCTION public.recalcular_salud(_cuenta uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE prev text := current_setting('contacto.sistema', true); BEGIN
 IF _cuenta IS NULL THEN RETURN; END IF;
 IF auth.uid() IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.cuentas WHERE id=_cuenta AND organizacion_id=public.mi_organizacion()) THEN RAISE EXCEPTION 'Cuenta no disponible'; END IF;
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.cuentas SET actualizado_en=now() WHERE id=_cuenta;
 PERFORM set_config('contacto.sistema',coalesce(prev,''),true);
 END $$;
REVOKE EXECUTE ON FUNCTION public.recalcular_salud(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.recalcular_salud(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.validar_nota(_nota uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE prev text := current_setting('contacto.sistema',true); n public.notas; BEGIN
 SELECT * INTO n FROM public.notas WHERE id=_nota AND organizacion_id=public.mi_organizacion() AND NOT archivado AND tipo IN ('historia_relacion','como_compra','preferencias','ventaja_competitiva') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Esta nota no se valida'; END IF;
 IF NOT public.puede_escribir('notas',to_jsonb(n),false) THEN RAISE EXCEPTION 'No tienes permiso para validar esta nota'; END IF;
 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.notas SET fecha_ultima_validacion=public.hoy_mx() WHERE id=n.id AND organizacion_id=n.organizacion_id;
 PERFORM set_config('contacto.sistema',coalesce(prev,''),true); END $$;
REVOKE EXECUTE ON FUNCTION public.validar_nota(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.validar_nota(uuid) TO authenticated;