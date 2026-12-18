ALTER TABLE public.cuentas DROP CONSTRAINT cuentas_giro_check;
ALTER TABLE public.cuentas ADD CONSTRAINT cuentas_giro_check CHECK (giro IS NULL OR char_length(giro) <= 500);