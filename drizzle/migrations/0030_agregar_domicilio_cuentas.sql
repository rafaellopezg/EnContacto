ALTER TABLE public.cuentas
  ADD COLUMN calle_numero text,
  ADD COLUMN colonia text,
  ADD COLUMN codigo_postal text;

COMMENT ON COLUMN public.cuentas.calle_numero IS 'Calle y número del domicilio principal de la cuenta.';
COMMENT ON COLUMN public.cuentas.colonia IS 'Colonia del domicilio principal de la cuenta.';
COMMENT ON COLUMN public.cuentas.codigo_postal IS 'Código postal del domicilio principal de la cuenta.';