ALTER TABLE public.relaciones_internas ADD COLUMN nombre text;
UPDATE public.relaciones_internas r SET nombre=p.nombre FROM public.profiles p WHERE p.id=r.perfil_id AND p.organizacion_id=r.organizacion_id;
ALTER TABLE public.relaciones_internas ALTER COLUMN perfil_id DROP NOT NULL;
ALTER TABLE public.relaciones_internas ADD CONSTRAINT relaciones_nombre_valido CHECK (nombre IS NULL OR (length(btrim(nombre)) BETWEEN 1 AND 160));
ALTER TABLE public.relaciones_internas ADD CONSTRAINT relaciones_nombre_o_perfil CHECK (nombre IS NOT NULL OR perfil_id IS NOT NULL);