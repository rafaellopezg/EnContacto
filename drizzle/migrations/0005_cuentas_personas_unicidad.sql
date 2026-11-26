CREATE UNIQUE INDEX IF NOT EXISTS cuentas_nombre_unico ON public.cuentas (organizacion_id, lower(nombre));
CREATE UNIQUE INDEX IF NOT EXISTS personas_correo_unico ON public.personas (organizacion_id, lower(correo_laboral)) WHERE correo_laboral IS NOT NULL;
ALTER TABLE public.personas ADD CONSTRAINT personas_puesto_requerido CHECK (puesto IS NOT NULL AND length(trim(puesto)) > 0);
ALTER TABLE public.personas ADD CONSTRAINT personas_correo_formato CHECK (correo_laboral IS NULL OR correo_laboral ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');