DO $do$ DECLARE d text; BEGIN
d := pg_get_functiondef('public.validar_registro()'::regprocedure);
d := replace(d, $s$IF TG_TABLE_NAME='cuentas' AND auth.uid() IS NOT NULL AND NOT public.tiene_rol('administrador') AND NOT public.tiene_rol('director') AND NOT public.tiene_rol('analista') AND$s$, $s$IF TG_TABLE_NAME='cuentas' AND auth.uid() IS NOT NULL AND NOT public.tiene_rol('administrador') AND NOT public.tiene_rol('director') AND$s$);
IF position($s$NOT public.tiene_rol('director') AND (row_new->>'titular_id'$s$ in d) = 0 THEN RAISE EXCEPTION 'patrón no encontrado'; END IF;
EXECUTE d; END $do$;