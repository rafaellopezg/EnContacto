ALTER TABLE public.preguntas DROP CONSTRAINT preguntas_origen_check;
ALTER TABLE public.preguntas ADD CONSTRAINT preguntas_origen_check
 CHECK (origen IN ('plantilla','cuenta','persona'));

ALTER TABLE public.preguntas DROP CONSTRAINT preguntas_check;
ALTER TABLE public.preguntas ADD CONSTRAINT preguntas_check
 CHECK (((origen IN ('plantilla','persona')) AND cuenta_id IS NULL) OR (origen='cuenta' AND cuenta_id IS NOT NULL));

WITH temas(orden,texto) AS (
 VALUES
  (1001,'Nombre completo y nombre que prefiere usar'),
  (1002,'Cargo actual y área de responsabilidad'),
  (1003,'Trayectoria profesional y empresas anteriores'),
  (1004,'Antigüedad en la empresa y en el puesto'),
  (1005,'Formación académica'),
  (1006,'Certificaciones y especialidades'),
  (1007,'Idiomas que habla'),
  (1008,'Ciudad donde trabaja'),
  (1009,'Asociaciones profesionales a las que pertenece'),
  (1010,'Publicaciones, artículos o libros de su autoría'),
  (1011,'Participación en conferencias, entrevistas o pódcast'),
  (1012,'Temas de interés profesional que comparte'),
  (1013,'Premios y reconocimientos'),
  (1014,'Ascensos y logros profesionales recientes'),
  (1015,'Aficiones, deportes e intereses culturales'),
  (1016,'Causas y actividades de voluntariado'),
  (1017,'Perfil de LinkedIn, sitio web o blog profesional'),
  (1018,'Correo y teléfono de contacto profesional publicados')
)
INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
SELECT o.id,t.texto,'persona',t.orden,NULL
FROM public.organizaciones o
CROSS JOIN temas t
WHERE NOT o.archivado
 AND NOT EXISTS (
  SELECT 1 FROM public.preguntas p
  WHERE p.organizacion_id=o.id AND p.origen='persona' AND p.orden=t.orden
 );

CREATE OR REPLACE FUNCTION public.preparar_catalogo_tenant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.industrias (organizacion_id,nombre,creado_por)
 VALUES (NEW.id,coalesce(nullif(trim(NEW.sector),''),'General'),NEW.creado_por);
 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT NEW.id,t.texto,'persona',t.orden,NEW.creado_por
 FROM (VALUES
  (1001,'Nombre completo y nombre que prefiere usar'),
  (1002,'Cargo actual y área de responsabilidad'),
  (1003,'Trayectoria profesional y empresas anteriores'),
  (1004,'Antigüedad en la empresa y en el puesto'),
  (1005,'Formación académica'),
  (1006,'Certificaciones y especialidades'),
  (1007,'Idiomas que habla'),
  (1008,'Ciudad donde trabaja'),
  (1009,'Asociaciones profesionales a las que pertenece'),
  (1010,'Publicaciones, artículos o libros de su autoría'),
  (1011,'Participación en conferencias, entrevistas o pódcast'),
  (1012,'Temas de interés profesional que comparte'),
  (1013,'Premios y reconocimientos'),
  (1014,'Ascensos y logros profesionales recientes'),
  (1015,'Aficiones, deportes e intereses culturales'),
  (1016,'Causas y actividades de voluntariado'),
  (1017,'Perfil de LinkedIn, sitio web o blog profesional'),
  (1018,'Correo y teléfono de contacto profesional publicados')
 ) AS t(orden,texto);
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.preparar_catalogo_tenant() FROM public, anon;

CREATE FUNCTION public.validar_compromiso_persona()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.persona_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM public.personas p
  WHERE p.id=NEW.persona_id AND p.cuenta_id=NEW.cuenta_id AND p.organizacion_id=NEW.organizacion_id
 ) THEN
  RAISE EXCEPTION 'La persona debe pertenecer a la cuenta del compromiso';
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.validar_compromiso_persona() FROM public, anon;
CREATE TRIGGER validar_compromiso_persona
BEFORE INSERT OR UPDATE ON public.compromisos
FOR EACH ROW EXECUTE FUNCTION public.validar_compromiso_persona();