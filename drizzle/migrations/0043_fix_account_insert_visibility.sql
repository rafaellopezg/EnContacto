CREATE OR REPLACE FUNCTION public.puede_escribir(_tabla text, _registro jsonb, _inserta boolean) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE c uuid; BEGIN
 IF (_registro->>'organizacion_id')::uuid IS DISTINCT FROM public.mi_organizacion() THEN RETURN false; END IF;
 c:=public.cuenta_de_registro(_tabla,_registro);
 -- A new account has an id before it is saved, but it cannot be looked up yet.
 -- Its organization and selected relationship are checked independently below.
 IF c IS NOT NULL AND NOT (_tabla='cuentas' AND _inserta) AND NOT public.puede_ver_cuenta(c) THEN RETURN false; END IF;
 IF _tabla='cuentas' AND NOT public.puede_ver_relacion((_registro->>'organizacion_id')::uuid,(_registro->>'relacion_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='notas' AND NOT _inserta AND NOT public.puede_ver_nota((_registro->>'id')::uuid) THEN RETURN false; END IF;
 IF _tabla IN('nota_industrias','usos_nota') AND NOT public.puede_ver_nota((_registro->>'nota_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='adjuntos' AND _registro->>'entidad_tipo'='notas' AND NOT public.puede_ver_nota((_registro->>'entidad_id')::uuid) THEN RETURN false; END IF;
 IF _tabla='grupos' AND _inserta THEN RETURN public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista'); END IF;
 IF _tabla IN('industrias','giros','zonas','grupos','estados_mx','lineas_producto','razones','organizaciones') THEN RETURN public.tiene_rol('administrador'); END IF;
 IF _tabla='coberturas' OR (_tabla='preguntas' AND _registro->>'origen'='plantilla') THEN RETURN public.tiene_rol('administrador') OR public.tiene_rol('director'); END IF;
 IF public.tiene_rol('administrador') OR public.tiene_rol('director') THEN RETURN true; END IF;
 IF public.tiene_rol('analista') AND _tabla IN('cuentas','personas','relaciones_internas','notas','nota_cuentas','nota_personas','nota_industrias') THEN RETURN true; END IF;
 IF public.tiene_rol('analista') AND _tabla='adjuntos' AND _registro->>'entidad_tipo' IN('cuentas','personas','notas') THEN RETURN true; END IF;
 IF _tabla IN('notas','nota_industrias') THEN RETURN false; END IF;
 IF _inserta AND _tabla='cuentas' THEN RETURN public.tiene_rol('ejecutivo') AND auth.uid() IN((_registro->>'titular_id')::uuid,(_registro->>'respaldo_id')::uuid) AND (_registro->>'creado_por')::uuid=auth.uid(); END IF;
 RETURN public.tiene_rol('ejecutivo') AND public.puede_editar_cuenta(c) AND ((_registro->>'creado_por')::uuid=auth.uid() OR (NOT _inserta AND public.es_titular(c)));
END $$;