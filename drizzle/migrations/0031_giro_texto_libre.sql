ALTER TABLE public.cuentas ADD COLUMN giro text CHECK (giro IS NULL OR char_length(giro) <= 160);
UPDATE public.cuentas c SET giro = g.nombre FROM public.giros g WHERE c.giro_id = g.id;
COMMENT ON COLUMN public.cuentas.giro_id IS 'DEPRECATED: replaced by giro, texto libre de la cuenta; conservado para compatibilidad.';