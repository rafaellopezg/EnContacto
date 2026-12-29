CREATE OR REPLACE FUNCTION public.puede_editar_nota(_nota uuid)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE n public.notas;
BEGIN
 SELECT * INTO n FROM public.notas
 WHERE id=_nota AND organizacion_id=public.mi_organizacion() AND NOT archivado;
 IF NOT FOUND OR NOT public.puede_ver_nota(n.id) THEN RETURN false; END IF;
 IF public.tiene_rol('administrador') OR public.tiene_rol('director') OR public.tiene_rol('analista') THEN RETURN true; END IF;
 IF NOT public.tiene_rol('ejecutivo') THEN RETURN false; END IF;
 RETURN EXISTS (
  SELECT 1
  FROM public.nota_cuentas nc
  JOIN public.cuentas c ON c.id=nc.cuenta_id
  WHERE nc.nota_id=n.id AND NOT nc.archivado AND NOT c.archivado
   AND c.organizacion_id=n.organizacion_id
   AND auth.uid() IN (c.titular_id,c.respaldo_id)
 ) OR EXISTS (
  SELECT 1
  FROM public.nota_personas np
  JOIN public.personas p ON p.id=np.persona_id
  JOIN public.cuentas c ON c.id=p.cuenta_id
  WHERE np.nota_id=n.id AND NOT np.archivado AND NOT p.archivado AND NOT c.archivado
   AND p.organizacion_id=n.organizacion_id AND c.organizacion_id=n.organizacion_id
   AND auth.uid() IN (c.titular_id,c.respaldo_id)
 );
END $$;
REVOKE ALL ON FUNCTION public.puede_editar_nota(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.puede_editar_nota(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.editar_nota(_datos jsonb)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 org uuid := public.mi_organizacion();
 id uuid := (_datos->>'id')::uuid;
 n public.notas;
 ind jsonb := coalesce(_datos->'industrias','[]'::jsonb);
 cts jsonb := coalesce(_datos->'cuentas','[]'::jsonb);
 pers jsonb := coalesce(_datos->'personas','[]'::jsonb);
 admin_director boolean := public.tiene_rol('administrador') OR public.tiene_rol('director');
 analista boolean := public.tiene_rol('analista');
 ejecutivo boolean := public.tiene_rol('ejecutivo');
 prev text := current_setting('contacto.sistema',true);
 v uuid;
BEGIN
 IF org IS NULL THEN RAISE EXCEPTION 'Sin organización'; END IF;
 SELECT * INTO n FROM public.notas WHERE id=id AND organizacion_id=org AND NOT archivado FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Nota no encontrada'; END IF;
 IF NOT public.puede_editar_nota(id) THEN
  RAISE EXCEPTION 'Solo analistas, directores, administradores o el titular o respaldo de una cuenta vinculada pueden editar notas';
 END IF;

 -- Todos los vínculos deben pertenecer a la organización y ser visibles para quien guarda.
 FOR v IN SELECT x.valor::uuid FROM jsonb_array_elements_text(ind) AS x(valor) LOOP
  IF NOT EXISTS (SELECT 1 FROM public.industrias i WHERE i.id=v AND i.organizacion_id=org AND NOT i.archivado) THEN
   RAISE EXCEPTION 'La industria vinculada no está disponible';
  END IF;
 END LOOP;
 FOR v IN SELECT x.valor::uuid FROM jsonb_array_elements_text(cts) AS x(valor) LOOP
  IF NOT EXISTS (SELECT 1 FROM public.cuentas c WHERE c.id=v AND c.organizacion_id=org AND NOT c.archivado)
   OR NOT coalesce(public.puede_ver_cuenta(v),false) THEN
   RAISE EXCEPTION 'No puedes vincular la nota a esta cuenta';
  END IF;
 END LOOP;
 FOR v IN SELECT x.valor::uuid FROM jsonb_array_elements_text(pers) AS x(valor) LOOP
  IF NOT EXISTS (SELECT 1 FROM public.personas p WHERE p.id=v AND p.organizacion_id=org AND NOT p.archivado)
   OR NOT coalesce(public.puede_ver_persona(v),false) THEN
   RAISE EXCEPTION 'No puedes vincular la nota a esta persona';
  END IF;
 END LOOP;

 -- La regla existente se conserva: solo dirección y administración cambian personas.
 IF NOT admin_director AND (
  EXISTS (
   SELECT 1 FROM public.nota_personas np
   WHERE np.nota_id=id AND NOT np.archivado
    AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(pers) AS x(valor) WHERE x.valor::uuid=np.persona_id)
  ) OR EXISTS (
   SELECT 1 FROM jsonb_array_elements_text(pers) AS x(valor)
   WHERE NOT EXISTS (SELECT 1 FROM public.nota_personas np WHERE np.nota_id=id AND NOT np.archivado AND np.persona_id=x.valor::uuid)
  )
 ) THEN
  RAISE EXCEPTION 'Solo un director o administrador puede cambiar las personas vinculadas a una nota';
 END IF;

 IF ejecutivo AND NOT admin_director AND NOT analista THEN
  -- Un ejecutivo conserva las industrias y no puede alterar cuentas ajenas.
  IF EXISTS (
   SELECT 1 FROM public.nota_industrias ni
   WHERE ni.nota_id=id AND NOT ni.archivado
    AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(ind) AS x(valor) WHERE x.valor::uuid=ni.industria_id)
  ) OR EXISTS (
   SELECT 1 FROM jsonb_array_elements_text(ind) AS x(valor)
   WHERE NOT EXISTS (SELECT 1 FROM public.nota_industrias ni WHERE ni.nota_id=id AND NOT ni.archivado AND ni.industria_id=x.valor::uuid)
  ) THEN
   RAISE EXCEPTION 'Los ejecutivos no pueden cambiar las industrias vinculadas';
  END IF;
  FOR v IN SELECT x.valor::uuid FROM jsonb_array_elements_text(cts) AS x(valor) LOOP
   IF NOT EXISTS (
    SELECT 1 FROM public.cuentas c
    WHERE c.id=v AND c.organizacion_id=org AND NOT c.archivado
     AND auth.uid() IN (c.titular_id,c.respaldo_id)
   ) AND NOT EXISTS (SELECT 1 FROM public.nota_cuentas nc WHERE nc.nota_id=id AND nc.cuenta_id=v AND NOT nc.archivado) THEN
    RAISE EXCEPTION 'Solo puedes vincular la nota a cuentas donde eres titular o respaldo';
   END IF;
  END LOOP;
  IF EXISTS (
   SELECT 1 FROM public.nota_cuentas nc JOIN public.cuentas c ON c.id=nc.cuenta_id
   WHERE nc.nota_id=id AND NOT nc.archivado
    AND NOT (coalesce(c.titular_id=auth.uid(),false) OR coalesce(c.respaldo_id=auth.uid(),false))
    AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(cts) AS x(valor) WHERE x.valor::uuid=nc.cuenta_id)
  ) THEN
   RAISE EXCEPTION 'No puedes quitar cuentas ajenas de la nota';
  END IF;
 END IF;

 PERFORM set_config('contacto.sistema','on',true);
 UPDATE public.notas SET
  tipo=_datos->>'tipo', estado=_datos->>'estado', titulo=btrim(_datos->>'titulo'),
  contenido=nullif(btrim(coalesce(_datos->>'contenido','')),''),
  fuente=nullif(btrim(coalesce(_datos->>'fuente','')),''),
  enlace=nullif(btrim(coalesce(_datos->>'enlace','')),'')
 WHERE id=n.id;

 UPDATE public.nota_industrias SET archivado=true
 WHERE nota_id=id AND NOT archivado
  AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(ind) AS x(valor) WHERE x.valor::uuid=industria_id);
 UPDATE public.nota_industrias SET archivado=false
 WHERE nota_id=id AND archivado
  AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(ind) AS x(valor) WHERE x.valor::uuid=industria_id);
 INSERT INTO public.nota_industrias(organizacion_id,nota_id,industria_id,creado_por)
 SELECT org,id,x.valor::uuid,auth.uid() FROM jsonb_array_elements_text(ind) AS x(valor)
 WHERE NOT EXISTS (SELECT 1 FROM public.nota_industrias ni WHERE ni.nota_id=id AND ni.industria_id=x.valor::uuid);

 UPDATE public.nota_cuentas SET archivado=true
 WHERE nota_id=id AND NOT archivado
  AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(cts) AS x(valor) WHERE x.valor::uuid=cuenta_id);
 UPDATE public.nota_cuentas SET archivado=false
 WHERE nota_id=id AND archivado
  AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(cts) AS x(valor) WHERE x.valor::uuid=cuenta_id);
 INSERT INTO public.nota_cuentas(organizacion_id,nota_id,cuenta_id,creado_por)
 SELECT org,id,x.valor::uuid,auth.uid() FROM jsonb_array_elements_text(cts) AS x(valor)
 WHERE NOT EXISTS (SELECT 1 FROM public.nota_cuentas nc WHERE nc.nota_id=id AND nc.cuenta_id=x.valor::uuid);

 UPDATE public.nota_personas SET archivado=true
 WHERE nota_id=id AND NOT archivado
  AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(pers) AS x(valor) WHERE x.valor::uuid=persona_id);
 UPDATE public.nota_personas SET archivado=false
 WHERE nota_id=id AND archivado
  AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(pers) AS x(valor) WHERE x.valor::uuid=persona_id);
 INSERT INTO public.nota_personas(organizacion_id,nota_id,persona_id,creado_por)
 SELECT org,id,x.valor::uuid,auth.uid() FROM jsonb_array_elements_text(pers) AS x(valor)
 WHERE NOT EXISTS (SELECT 1 FROM public.nota_personas np WHERE np.nota_id=id AND np.persona_id=x.valor::uuid);

 PERFORM set_config('contacto.sistema',coalesce(prev,''),true);
 RETURN id;
END $$;
REVOKE ALL ON FUNCTION public.editar_nota(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.editar_nota(jsonb) TO authenticated, service_role;
