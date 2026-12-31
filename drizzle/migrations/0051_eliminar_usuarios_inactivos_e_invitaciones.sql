CREATE OR REPLACE FUNCTION public.eliminar_invitacion_pendiente(_invitacion uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _org uuid;
BEGIN
 IF NOT public.tiene_rol('administrador') THEN RAISE EXCEPTION 'Solo un administrador puede eliminar invitaciones'; END IF;
 _org := public.mi_organizacion();
 IF _org IS NULL THEN RAISE EXCEPTION 'Organización no disponible'; END IF;
 IF EXISTS (
  SELECT 1 FROM public.invitaciones i
  JOIN public.profiles p ON p.organizacion_id=i.organizacion_id AND lower(p.correo)=lower(i.correo) AND NOT p.archivado
  WHERE i.id=_invitacion AND i.organizacion_id=_org
 ) THEN RAISE EXCEPTION 'Esa invitación pertenece a un usuario; elimínalo desde su fila'; END IF;
 DELETE FROM public.invitaciones
 WHERE id=_invitacion AND organizacion_id=_org AND estado='pendiente' AND NOT archivado;
 IF NOT FOUND THEN RAISE EXCEPTION 'La invitación no existe o ya no está pendiente'; END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.eliminar_usuario(_perfil uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
 objetivo public.profiles;
BEGIN
 IF NOT public.tiene_rol('administrador') THEN RAISE EXCEPTION 'Solo un administrador puede eliminar usuarios'; END IF;
 SELECT * INTO objetivo FROM public.profiles
 WHERE id=_perfil AND organizacion_id=public.mi_organizacion() AND NOT archivado
 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Usuario no encontrado en tu organización'; END IF;
 IF objetivo.id=auth.uid() THEN RAISE EXCEPTION 'No puedes eliminar tu propio usuario'; END IF;
 IF EXISTS(SELECT 1 FROM public.superadministradores WHERE perfil_id=objetivo.id) THEN
  RAISE EXCEPTION 'No se puede eliminar un superadministrador';
 END IF;
 IF objetivo.activo AND NOT EXISTS(
  SELECT 1 FROM public.invitaciones
  WHERE organizacion_id=objetivo.organizacion_id AND lower(correo)=lower(objetivo.correo)
   AND estado='pendiente' AND NOT archivado
 ) THEN RAISE EXCEPTION 'Solo puedes eliminar usuarios inactivos o con invitación pendiente'; END IF;
 IF EXISTS(SELECT 1 FROM public.cuentas WHERE titular_id=objetivo.id OR respaldo_id=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.coberturas WHERE ausente_id=objetivo.id OR cubre_id=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.compromisos WHERE responsable_id=objetivo.id OR cumplido_por=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.respuestas WHERE autor_id=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.relaciones_internas WHERE perfil_id=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.aperturas_ficha WHERE perfil_id=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.usos_nota WHERE perfil_id=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.envios_resumen WHERE perfil_id=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.ia_config_cambios WHERE perfil_id=objetivo.id)
  OR EXISTS(SELECT 1 FROM public.ia_solicitudes WHERE perfil_id=objetivo.id)
 THEN
  RAISE EXCEPTION 'No se puede eliminar porque tiene registros vinculados. Mantén al usuario inactivo.';
 END IF;
 DELETE FROM public.invitaciones
 WHERE organizacion_id=objetivo.organizacion_id AND lower(correo)=lower(objetivo.correo) AND estado='pendiente';
 DELETE FROM public.vistas_razones WHERE perfil_id=objetivo.id;
 DELETE FROM public.usuario_relaciones_visibles WHERE perfil_id=objetivo.id;
 DELETE FROM public.usuario_roles WHERE perfil_id=objetivo.id;
 DELETE FROM public.profiles WHERE id=objetivo.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.eliminar_invitacion_pendiente(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.eliminar_usuario(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.eliminar_invitacion_pendiente(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.eliminar_usuario(uuid) TO authenticated, service_role;