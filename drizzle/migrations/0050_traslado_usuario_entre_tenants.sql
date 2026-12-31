CREATE OR REPLACE FUNCTION public.validar_registro()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE f record; val uuid; org uuid; c uuid; row_old jsonb; row_new jsonb; active_owner boolean; v_sis boolean := coalesce(current_setting('contacto.sistema', true),'')='on'; BEGIN
row_new:=to_jsonb(NEW);
IF TG_OP='UPDATE' THEN row_old:=to_jsonb(OLD);
IF NEW.organizacion_id IS DISTINCT FROM OLD.organizacion_id AND coalesce(current_setting('contacto.traslado_tenant', true),'')<>'on' THEN RAISE EXCEPTION 'La organización, autor e identificador no se pueden cambiar'; END IF;
IF NEW.creado_por IS DISTINCT FROM OLD.creado_por OR NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'La organización, autor e identificador no se pueden cambiar'; END IF;
IF NOT v_sis AND auth.uid() IS NOT NULL AND NOT public.tiene_rol('administrador') AND NOT public.tiene_rol('director') AND NOT public.tiene_rol('analista') AND row_old->>'creado_por' IS DISTINCT FROM auth.uid()::text THEN c:=public.cuenta_de_registro(TG_TABLE_NAME,row_old); IF NOT public.es_titular(c) OR (row_new - ARRAY['archivado','actualizado_en']) IS DISTINCT FROM (row_old - ARRAY['archivado','actualizado_en']) OR NOT NEW.archivado THEN RAISE EXCEPTION 'Solo puedes archivar registros de tu cuenta o editar los que creaste'; END IF; END IF;
IF NOT v_sis AND TG_TABLE_NAME='cuentas' AND auth.uid() IS NOT NULL AND NOT public.tiene_rol('administrador') AND NOT public.tiene_rol('director') AND (row_new->>'titular_id' IS DISTINCT FROM row_old->>'titular_id' OR row_new->>'respaldo_id' IS DISTINCT FROM row_old->>'respaldo_id') THEN RAISE EXCEPTION 'No puedes reasignar la cuenta'; END IF;
END IF;
FOR f IN SELECT a.attname AS col,cl.relname AS tabla FROM pg_constraint co JOIN pg_class cl ON cl.oid=co.confrelid JOIN pg_namespace ns ON ns.oid=cl.relnamespace JOIN pg_attribute a ON a.attrelid=co.conrelid AND a.attnum=co.conkey[1] WHERE co.conrelid=TG_RELID AND co.contype='f' AND ns.nspname='public' AND cl.relname<>'organizaciones' LOOP
val:=(row_new->>f.col)::uuid; IF val IS NOT NULL THEN EXECUTE format('SELECT organizacion_id FROM public.%I WHERE id=$1',f.tabla) INTO org USING val; IF org IS DISTINCT FROM NEW.organizacion_id THEN RAISE EXCEPTION 'Referencia fuera de la organización'; END IF; END IF; END LOOP;
IF TG_TABLE_NAME='cuentas' THEN
IF NEW.giro_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.giros g WHERE g.id=NEW.giro_id AND g.industria_id=NEW.industria_id) THEN RAISE EXCEPTION 'El giro debe pertenecer a la industria'; END IF;
SELECT activo AND NOT archivado INTO active_owner FROM public.profiles WHERE id=NEW.titular_id FOR UPDATE;
IF NOT active_owner THEN RAISE EXCEPTION 'El titular debe estar activo'; END IF;
END IF;
IF TG_TABLE_NAME='adjuntos' THEN EXECUTE format('SELECT organizacion_id FROM public.%I WHERE id=$1',NEW.entidad_tipo) INTO org USING NEW.entidad_id; IF org IS DISTINCT FROM NEW.organizacion_id THEN RAISE EXCEPTION 'Adjunto fuera de la organización'; END IF; IF NEW.ruta_storage IS NOT NULL AND split_part(NEW.ruta_storage,'/',1)<>NEW.organizacion_id::text THEN RAISE EXCEPTION 'Carpeta de archivo inválida'; END IF; END IF;
NEW.actualizado_en:=now(); RETURN NEW; END $function$;

CREATE OR REPLACE FUNCTION public.trasladar_usuario_tenant(_perfil uuid, _destino uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_origen uuid; v_nombre text;
BEGIN
 IF NOT public.es_superadmin() THEN RAISE EXCEPTION 'Solo el superadministrador puede trasladar usuarios entre empresas'; END IF;
 SELECT organizacion_id,nombre INTO v_origen,v_nombre FROM public.profiles WHERE id=_perfil FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Usuario no encontrado'; END IF;
 IF v_origen=_destino THEN RETURN; END IF;
 PERFORM 1 FROM public.organizaciones WHERE id=_destino AND estado='activa' AND NOT archivado FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'La empresa de destino no está activa'; END IF;
 IF EXISTS(SELECT 1 FROM public.cuentas WHERE titular_id=_perfil AND organizacion_id=v_origen AND NOT archivado) THEN RAISE EXCEPTION 'Reasigna las cuentas del titular antes de trasladarlo'; END IF;
 PERFORM set_config('contacto.sistema','on',true);
 PERFORM set_config('contacto.traslado_tenant','on',true);
 UPDATE public.cuentas SET respaldo_id=NULL,actualizado_en=now() WHERE respaldo_id=_perfil AND organizacion_id=v_origen;
 UPDATE public.relaciones_internas SET perfil_id=NULL,nombre=coalesce(nombre,v_nombre),actualizado_en=now() WHERE perfil_id=_perfil AND organizacion_id=v_origen;
 DELETE FROM public.usuario_relaciones_visibles WHERE perfil_id=_perfil AND organizacion_id=v_origen;
 UPDATE public.profiles SET organizacion_id=_destino,activo=true,archivado=false,actualizado_en=now() WHERE id=_perfil AND organizacion_id=v_origen;
 IF NOT FOUND THEN RAISE EXCEPTION 'El usuario cambió de empresa; vuelve a intentarlo'; END IF;
 UPDATE public.usuario_roles SET organizacion_id=_destino,actualizado_en=now() WHERE perfil_id=_perfil AND organizacion_id=v_origen;
 IF NOT EXISTS(SELECT 1 FROM public.usuario_roles WHERE perfil_id=_perfil AND organizacion_id=_destino AND NOT archivado) THEN RAISE EXCEPTION 'El usuario no tiene roles activos para conservar'; END IF;
END $function$;

REVOKE ALL ON FUNCTION public.trasladar_usuario_tenant(uuid,uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.trasladar_usuario_tenant(uuid,uuid) TO authenticated, service_role;