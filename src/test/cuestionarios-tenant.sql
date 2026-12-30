-- Prueba de integración: ejecutar con Lovable Cloud; la transacción se revierte.
BEGIN;
DO $$
DECLARE org uuid := gen_random_uuid();
BEGIN
 INSERT INTO public.organizaciones (id,nombre,sector,estado)
 VALUES (org,'Verificación transaccional de cuestionarios','General','activa');
 IF (SELECT count(*) FROM public.preguntas WHERE organizacion_id=org AND origen='plantilla' AND cuenta_id IS NULL AND NOT archivado) <> 14 THEN
  RAISE EXCEPTION 'Una empresa nueva debe tener catorce preguntas de cuentas';
 END IF;
 IF (SELECT count(*) FROM public.preguntas WHERE organizacion_id=org AND origen='persona' AND cuenta_id IS NULL AND NOT archivado) <> 11 THEN
  RAISE EXCEPTION 'Una empresa nueva debe tener once preguntas de personas';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.preguntas WHERE organizacion_id=org AND origen='plantilla' AND orden=14 AND texto='Recuperar: ¿Qué tendría que cambiar para que volvieran a comprarlo y quién lo decide?') THEN
  RAISE EXCEPTION 'El cuestionario de cuentas debe conservar el texto y orden nuevos';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.preguntas WHERE organizacion_id=org AND origen='persona' AND orden=1011 AND texto='Trayectoria: ¿Hay señales de que cambie de puesto o de empresa, y quién ocuparía su lugar?') THEN
  RAISE EXCEPTION 'El cuestionario de personas debe conservar el texto y orden nuevos';
 END IF;
 IF (SELECT count(*) FROM public.preguntas WHERE organizacion_id=org AND origen='proveedor' AND cuenta_id IS NULL AND NOT archivado) <> 12 THEN
  RAISE EXCEPTION 'Una empresa nueva debe tener doce preguntas de proveedores';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.preguntas WHERE organizacion_id=org AND origen='proveedor' AND orden=12 AND texto='Desarrollo: ¿Qué sabes de este proveedor que tu reemplazo necesitaría?') THEN
  RAISE EXCEPTION 'El cuestionario de proveedores debe conservar el texto y orden';
 END IF;
 IF (SELECT count(*) FROM public.industrias WHERE organizacion_id=org) <> 1 THEN
  RAISE EXCEPTION 'La inicialización debe conservar la industria inicial';
 END IF;
END $$;
ROLLBACK;
