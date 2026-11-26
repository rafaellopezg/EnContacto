CREATE OR REPLACE FUNCTION public.cuenta_de_registro(_tabla text,_registro jsonb) RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE result uuid; BEGIN
IF _tabla='cuentas' THEN RETURN (_registro->>'id')::uuid; END IF;
IF _tabla IN ('personas','interacciones','compromisos','transacciones','nota_cuentas','preguntas','respuestas') THEN RETURN (_registro->>'cuenta_id')::uuid; END IF;
IF _tabla IN ('relaciones_internas','nota_personas','usos_nota') THEN SELECT cuenta_id INTO result FROM public.personas WHERE id=(_registro->>'persona_id')::uuid AND organizacion_id=public.mi_organizacion();
ELSIF _tabla='interaccion_personas' THEN SELECT cuenta_id INTO result FROM public.interacciones WHERE id=(_registro->>'interaccion_id')::uuid AND organizacion_id=public.mi_organizacion();
ELSIF _tabla='adjuntos' THEN CASE _registro->>'entidad_tipo'
WHEN 'cuentas' THEN SELECT id INTO result FROM public.cuentas WHERE id=(_registro->>'entidad_id')::uuid AND organizacion_id=public.mi_organizacion();
WHEN 'personas' THEN SELECT cuenta_id INTO result FROM public.personas WHERE id=(_registro->>'entidad_id')::uuid AND organizacion_id=public.mi_organizacion();
WHEN 'interacciones' THEN SELECT cuenta_id INTO result FROM public.interacciones WHERE id=(_registro->>'entidad_id')::uuid AND organizacion_id=public.mi_organizacion();
WHEN 'compromisos' THEN SELECT cuenta_id INTO result FROM public.compromisos WHERE id=(_registro->>'entidad_id')::uuid AND organizacion_id=public.mi_organizacion();
WHEN 'transacciones' THEN SELECT cuenta_id INTO result FROM public.transacciones WHERE id=(_registro->>'entidad_id')::uuid AND organizacion_id=public.mi_organizacion();
ELSE result:=NULL; END CASE;
END IF; RETURN result; END $$;
REVOKE EXECUTE ON FUNCTION public.cuenta_de_registro(text,jsonb) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.cuenta_de_registro(text,jsonb) TO authenticated,service_role;