-- Prueba de integración: ejecutar con Lovable Cloud; la transacción se revierte.
BEGIN;
DO $$
DECLARE org uuid := gen_random_uuid();
BEGIN
 INSERT INTO public.organizaciones (id,nombre,sector,estado)
 VALUES (org,'Verificación transaccional de cuestionarios','General','activa');
 IF (SELECT count(*) FROM public.preguntas WHERE organizacion_id=org AND origen='plantilla' AND cuenta_id IS NULL AND NOT archivado) <> 9 THEN
  RAISE EXCEPTION 'Una empresa nueva debe tener nueve preguntas de cuentas';
 END IF;
 IF (SELECT count(*) FROM public.preguntas WHERE organizacion_id=org AND origen='persona' AND cuenta_id IS NULL AND NOT archivado) <> 18 THEN
  RAISE EXCEPTION 'Una empresa nueva debe conservar las dieciocho preguntas de personas';
 END IF;
 IF (SELECT count(*) FROM public.industrias WHERE organizacion_id=org) <> 1 THEN
  RAISE EXCEPTION 'La inicialización debe conservar la industria inicial';
 END IF;
END $$;
ROLLBACK;
