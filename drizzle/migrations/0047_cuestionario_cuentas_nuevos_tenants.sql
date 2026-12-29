CREATE OR REPLACE FUNCTION public.preparar_catalogo_tenant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.industrias (organizacion_id,nombre,creado_por)
 VALUES (NEW.id,coalesce(nullif(trim(NEW.sector),''),'General'),NEW.creado_por);
 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT NEW.id,t.texto,'plantilla',t.orden,NEW.creado_por FROM (VALUES
 (1,'¿Quién decide realmente la compra?'),
 (2,'¿Por qué nos eligieron la última vez?'),
 (3,'¿Qué competidor está activo?'),
 (4,'¿Qué le preocupa hoy al decisor?'),
 (5,'¿Cómo evalúan a sus proveedores?'),
 (6,'¿Qué resultado espera el equipo técnico?'),
 (7,'¿Qué compromiso tenemos pendiente?'),
 (8,'¿Quién puede respaldar nuestra relación?'),
 (9,'¿Qué información crees que puede ser relevante en esta cuenta?')
 ) AS t(orden,texto);
 INSERT INTO public.preguntas (organizacion_id,texto,origen,orden,creado_por)
 SELECT NEW.id,t.texto,'persona',t.orden,NEW.creado_por FROM (VALUES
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