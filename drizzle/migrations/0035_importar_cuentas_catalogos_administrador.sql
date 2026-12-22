CREATE FUNCTION public.administrador_importacion() RETURNS TABLE(id uuid, correo text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid := public.mi_organizacion();
BEGIN
 IF org IS NULL OR NOT (public.tiene_rol('administrador') OR public.tiene_rol('analista')) THEN RAISE EXCEPTION 'Solo administradores y analistas pueden importar'; END IF;
 RETURN QUERY SELECT p.id,p.correo FROM public.profiles p WHERE p.organizacion_id=org AND p.activo AND NOT p.archivado AND EXISTS(SELECT 1 FROM public.usuario_roles r WHERE r.perfil_id=p.id AND r.organizacion_id=org AND r.rol='administrador' AND NOT r.archivado) ORDER BY p.creado_en,p.id LIMIT 1;
END $$;
REVOKE ALL ON FUNCTION public.administrador_importacion() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.administrador_importacion() TO authenticated;
CREATE FUNCTION public.importar_cuenta(_datos jsonb, _industria text, _grupo text, _titular_vacio boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE org uuid := public.mi_organizacion(); ind uuid; gru uuid; titular uuid; nueva uuid; c public.cuentas; industria text := btrim(coalesce(_industria,'')); grupo text := btrim(coalesce(_grupo,''));
BEGIN
 IF org IS NULL OR NOT (public.tiene_rol('administrador') OR public.tiene_rol('analista')) THEN RAISE EXCEPTION 'Solo administradores y analistas pueden importar'; END IF;
 IF length(industria)<2 OR length(industria)>500 THEN RAISE EXCEPTION 'La industria debe tener entre 2 y 500 caracteres'; END IF;
 IF grupo<>'' AND (length(grupo)<2 OR length(grupo)>500) THEN RAISE EXCEPTION 'El grupo debe tener entre 2 y 500 caracteres'; END IF;
 c := jsonb_populate_record(NULL::public.cuentas,_datos);
 IF c.nombre IS NULL OR length(btrim(c.nombre))<2 OR length(c.nombre)>160 THEN RAISE EXCEPTION 'Escribe el nombre de la cuenta'; END IF;
 IF _titular_vacio THEN SELECT a.id INTO titular FROM public.administrador_importacion() a; ELSE titular := c.titular_id; END IF;
 IF titular IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=titular AND p.organizacion_id=org AND p.activo AND NOT p.archivado) THEN RAISE EXCEPTION 'No hay un titular activo válido en la empresa'; END IF;
 IF c.respaldo_id IS NOT NULL AND (c.respaldo_id=titular OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=c.respaldo_id AND p.organizacion_id=org AND p.activo AND NOT p.archivado)) THEN RAISE EXCEPTION 'El respaldo debe ser activo y distinto del titular'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('importar-cuenta:'||org::text,0));
 SELECT i.id INTO ind FROM public.industrias i WHERE i.organizacion_id=org AND NOT i.archivado AND lower(btrim(i.nombre))=lower(industria) ORDER BY i.creado_en,i.id LIMIT 1;
 IF ind IS NULL THEN INSERT INTO public.industrias(organizacion_id,nombre,creado_por) VALUES(org,industria,auth.uid()) RETURNING id INTO ind; END IF;
 IF grupo<>'' THEN
  SELECT g.id INTO gru FROM public.grupos g WHERE g.organizacion_id=org AND NOT g.archivado AND lower(btrim(g.nombre))=lower(grupo) ORDER BY g.creado_en,g.id LIMIT 1;
  IF gru IS NULL THEN INSERT INTO public.grupos(organizacion_id,nombre,creado_por) VALUES(org,grupo,auth.uid()) RETURNING id INTO gru; END IF;
 END IF;
 INSERT INTO public.cuentas(organizacion_id,nombre,id_erp,rfc,industria_id,giro,grupo_id,sitio_web,potencial,potencial_rango,zona_id,pais,estado,municipio,calle_numero,colonia,codigo_postal,valor_estimado_anual,etapa_relacion,titular_id,respaldo_id,dias_sin_contacto,creado_por)
 VALUES(org,btrim(c.nombre),c.id_erp,c.rfc,ind,c.giro,gru,c.sitio_web,c.potencial,coalesce(c.potencial_rango,'medio'),c.zona_id,coalesce(c.pais,'México'),c.estado,c.municipio,c.calle_numero,c.colonia,c.codigo_postal,c.valor_estimado_anual,c.etapa_relacion,titular,c.respaldo_id,coalesce(c.dias_sin_contacto,30),auth.uid()) RETURNING id INTO nueva;
 RETURN nueva;
END $$;
REVOKE ALL ON FUNCTION public.importar_cuenta(jsonb,text,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.importar_cuenta(jsonb,text,text,boolean) TO authenticated;