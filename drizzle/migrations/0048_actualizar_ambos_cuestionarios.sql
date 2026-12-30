DO $$
DECLARE
 anteriores text[] := ARRAY[
  '¿Quién decide realmente la compra?',
  '¿Por qué nos eligieron la última vez?',
  '¿Qué competidor está activo?',
  '¿Qué le preocupa hoy al decisor?',
  '¿Cómo evalúan a sus proveedores?',
  '¿Qué resultado espera el equipo técnico?',
  '¿Qué compromiso tenemos pendiente?',
  '¿Quién puede respaldar nuestra relación?',
  '¿Qué información crees que puede ser relevante en esta cuenta?'];
 anteriores_persona text[] := ARRAY[
  'Nombre completo y nombre que prefiere usar',
  'Cargo actual y área de responsabilidad',
  'Trayectoria profesional y empresas anteriores',
  'Antigüedad en la empresa y en el puesto',
  'Formación académica',
  'Certificaciones y especialidades',
  'Idiomas que habla',
  'Ciudad donde trabaja',
  'Asociaciones profesionales a las que pertenece',
  'Publicaciones, artículos o libros de su autoría',
  'Participación en conferencias, entrevistas o pódcast',
  'Temas de interés profesional que comparte',
  'Premios y reconocimientos',
  'Ascensos y logros profesionales recientes',
  'Aficiones, deportes e intereses culturales',
  'Causas y actividades de voluntariado',
  'Perfil de LinkedIn, sitio web o blog profesional',
  'Correo y teléfono de contacto profesional publicados'];
BEGIN
 UPDATE public.preguntas SET archivado=true
 WHERE origen='plantilla' AND cuenta_id IS NULL AND NOT archivado AND btrim(texto)=ANY(anteriores);

 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT o.id,t.texto,'plantilla',t.orden,NULL
 FROM public.organizaciones o CROSS JOIN (VALUES
 (1,'Retener: ¿Por qué nos eligieron la última vez y esa razón sigue vigente?'),
 (2,'Retener: ¿Qué competidor está activo, con quién habla y qué ofrece?'),
 (3,'Retener: ¿Qué haría que nos compraran menos o nos cambiaran, y cuándo podría pasar?'),
 (4,'Continuidad: ¿Qué compromiso tenemos pendiente, quién responde y para cuándo?'),
 (5,'Continuidad: ¿Quién decide realmente, quién influye y quién puede frenar la compra?'),
 (6,'Continuidad: ¿Quién nos respalda dentro del cliente y qué pasa si se va?'),
 (7,'Continuidad: ¿Qué resultado espera el equipo técnico y cómo sabrá que lo logró?'),
 (8,'Continuidad: ¿Qué sabes de esta cuenta que no está en el CRM y que tu reemplazo necesitaría?'),
 (9,'Crecer: ¿Qué le preocupa hoy al decisor y qué pasa si no lo resuelve?'),
 (10,'Crecer: ¿Qué prioridades de negocio tiene la cuenta este año y en cuál podemos ayudar?'),
 (11,'Crecer: ¿Qué compran a otros, o resuelven internamente, que podríamos darles nosotros?'),
 (12,'Recuperar: ¿Cómo evalúan hoy nuestro desempeño y en qué les hemos fallado?'),
 (13,'Recuperar: ¿Qué dejaron de comprarnos, desde cuándo y por qué?'),
 (14,'Recuperar: ¿Qué tendría que cambiar para que volvieran a comprarlo y quién lo decide?')
 ) AS t(orden,texto)
 WHERE NOT EXISTS (
  SELECT 1 FROM public.preguntas p
  WHERE p.organizacion_id=o.id AND p.origen='plantilla' AND p.texto=t.texto);

 UPDATE public.preguntas SET archivado=true
 WHERE origen='persona' AND NOT archivado AND btrim(texto)=ANY(anteriores_persona);

 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT o.id,t.texto,'persona',t.orden,NULL
 FROM public.organizaciones o CROSS JOIN (VALUES
 (1001,'Poder: ¿A quién escucha antes de decidir y quién le hace caso?'),
 (1002,'Resultados: ¿De qué resultados responde y cómo se los miden?'),
 (1003,'Resultados: ¿Qué problema le urge resolver en los próximos meses?'),
 (1004,'Resultados: ¿Qué espera de nosotros y qué le hemos cumplido?'),
 (1005,'Motivación: ¿Qué arriesga si el proyecto con nosotros sale mal y qué le daría tranquilidad?'),
 (1006,'Relación: ¿Nos apoya, es neutral o prefiere a otro proveedor, y en qué hecho te basas?'),
 (1007,'Relación: ¿Quién de nosotros tiene la mejor relación con esta persona y quién podría suplirle?'),
 (1008,'Relación: ¿Qué momento, bueno o malo, marcó la relación y qué aprendimos?'),
 (1009,'Trato: ¿Qué necesita ver para decidir y qué le molesta de un proveedor?'),
 (1010,'Trayectoria: ¿Qué experiencia previa influye en cómo ve nuestro tema o a nuestros competidores?'),
 (1011,'Trayectoria: ¿Hay señales de que cambie de puesto o de empresa, y quién ocuparía su lugar?')
 ) AS t(orden,texto)
 WHERE NOT EXISTS (
  SELECT 1 FROM public.preguntas p
  WHERE p.organizacion_id=o.id AND p.origen='persona' AND p.texto=t.texto);
END $$;
-- Empresas nuevas:

CREATE OR REPLACE FUNCTION public.preparar_catalogo_tenant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.industrias (organizacion_id,nombre,creado_por)
 VALUES (NEW.id,coalesce(nullif(trim(NEW.sector),''),'General'),NEW.creado_por);
 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT NEW.id,t.texto,'plantilla',t.orden,NEW.creado_por FROM (VALUES
 (1,'Retener: ¿Por qué nos eligieron la última vez y esa razón sigue vigente?'),
 (2,'Retener: ¿Qué competidor está activo, con quién habla y qué ofrece?'),
 (3,'Retener: ¿Qué haría que nos compraran menos o nos cambiaran, y cuándo podría pasar?'),
 (4,'Continuidad: ¿Qué compromiso tenemos pendiente, quién responde y para cuándo?'),
 (5,'Continuidad: ¿Quién decide realmente, quién influye y quién puede frenar la compra?'),
 (6,'Continuidad: ¿Quién nos respalda dentro del cliente y qué pasa si se va?'),
 (7,'Continuidad: ¿Qué resultado espera el equipo técnico y cómo sabrá que lo logró?'),
 (8,'Continuidad: ¿Qué sabes de esta cuenta que no está en el CRM y que tu reemplazo necesitaría?'),
 (9,'Crecer: ¿Qué le preocupa hoy al decisor y qué pasa si no lo resuelve?'),
 (10,'Crecer: ¿Qué prioridades de negocio tiene la cuenta este año y en cuál podemos ayudar?'),
 (11,'Crecer: ¿Qué compran a otros, o resuelven internamente, que podríamos darles nosotros?'),
 (12,'Recuperar: ¿Cómo evalúan hoy nuestro desempeño y en qué les hemos fallado?'),
 (13,'Recuperar: ¿Qué dejaron de comprarnos, desde cuándo y por qué?'),
 (14,'Recuperar: ¿Qué tendría que cambiar para que volvieran a comprarlo y quién lo decide?')
 ) AS t(orden,texto);
 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT NEW.id,t.texto,'persona',t.orden,NEW.creado_por FROM (VALUES
 (1001,'Poder: ¿A quién escucha antes de decidir y quién le hace caso?'),
 (1002,'Resultados: ¿De qué resultados responde y cómo se los miden?'),
 (1003,'Resultados: ¿Qué problema le urge resolver en los próximos meses?'),
 (1004,'Resultados: ¿Qué espera de nosotros y qué le hemos cumplido?'),
 (1005,'Motivación: ¿Qué arriesga si el proyecto con nosotros sale mal y qué le daría tranquilidad?'),
 (1006,'Relación: ¿Nos apoya, es neutral o prefiere a otro proveedor, y en qué hecho te basas?'),
 (1007,'Relación: ¿Quién de nosotros tiene la mejor relación con esta persona y quién podría suplirle?'),
 (1008,'Relación: ¿Qué momento, bueno o malo, marcó la relación y qué aprendimos?'),
 (1009,'Trato: ¿Qué necesita ver para decidir y qué le molesta de un proveedor?'),
 (1010,'Trayectoria: ¿Qué experiencia previa influye en cómo ve nuestro tema o a nuestros competidores?'),
 (1011,'Trayectoria: ¿Hay señales de que cambie de puesto o de empresa, y quién ocuparía su lugar?')
 ) AS t(orden,texto);
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.preparar_catalogo_tenant() FROM public, anon;