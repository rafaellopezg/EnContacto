import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Database } from '@/integrations/supabase/types';
import { actualizarTenantSchema, crearTenantSchema, invitacionTenantSchema, limpiarTenantSchema, limpiezaTenantResultadoSchema } from './tenants';
import { controlIaSchema } from './ia';
import { validarOrigenInvitacion } from './invitacion-origen';

async function validarSuperadmin(context: { supabase: SupabaseClient<Database> }) {
 const { data, error } = await context.supabase.rpc('es_superadmin');
 if (error || !data) throw new Error('Solo el superadministrador puede gestionar tenants.');
}

function validarOrigen(origen: string) {
 return validarOrigenInvitacion(origen, getRequest().url);
}

export const listTenants = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 await validarSuperadmin(context);
 const [tenants, ia] = await Promise.all([
  context.supabase.rpc('listar_tenants_accesos'),
  context.supabase.rpc('consultar_control_ia', {}),
 ]);
 if (tenants.error || ia.error) throw new Error('No fue posible cargar los tenants y su consumo de IA.');
 const configuraciones = new Map(controlIaSchema.parse(ia.data).configuraciones.map(c => [c.organizacion_id, c]));
 return (tenants.data ?? []).map(tenant => {
  const configuracion = configuraciones.get(tenant.id);
  if (!configuracion) throw new Error('Falta la configuración de IA de una empresa.');
  return { ...tenant, ia_activa: configuracion.activa, cuota_mensual: configuracion.cuota_mensual, consumidas: configuracion.consumidas };
 });
});

export const crearTenant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => crearTenantSchema.parse(input)).handler(async ({ data, context }) => {
 await validarSuperadmin(context);
 const origen = validarOrigen(data.origen);
 const { data: rows, error } = await context.supabase.rpc('crear_tenant', {
  _nombre: data.nombre, _sector: data.sector, _fecha_fin_prueba: data.fechaFinPrueba,
  _responsable_nombre: data.responsableNombre, _responsable_correo: data.responsableCorreo.toLowerCase(),
  _subdominio: data.subdominio,
 });
 const created = rows?.[0];
 if (error || !created) throw new Error(error?.message ?? 'No se pudo crear el tenant.');
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { enviarInvitacionResend } = await import('./invitaciones.server');
 try {
  await enviarInvitacionResend({
   admin: supabaseAdmin, correo: data.responsableCorreo.toLowerCase(), origen, tipo: 'invite',
   idempotencia: `contacto-invitacion-${created.invitacion_id}`,
  });
 } catch {
  await context.supabase.rpc('marcar_invitacion_tenant', { _invitacion_id: created.invitacion_id, _estado: 'fallida' });
  return { id: created.organizacion_id, invitacionEnviada: false };
 }
 return { id: created.organizacion_id, invitacionEnviada: true };
});

export const actualizarTenant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => actualizarTenantSchema.parse(input)).handler(async ({ data, context }) => {
 await validarSuperadmin(context);
 const { guardarResponsable, conEdicionExclusiva } = await import('./tenants.server');
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const operacion = crypto.randomUUID();
 return conEdicionExclusiva(async () => {
  const { error } = await supabaseAdmin.rpc('bloquear_edicion_tenant', { _org: data.id, _operacion: operacion });
  if (error) throw new Error('Ya hay una edición del administrador en curso. Vuelve a abrir el tenant cuando termine.');
 }, async () => {
  const { error } = await supabaseAdmin.rpc('liberar_edicion_tenant', { _org: data.id, _operacion: operacion });
  if (error) throw new Error('Los datos se procesaron, pero la edición sigue bloqueada. No repitas el cambio de correo.');
 }, async () => {
 const { data: rows, error: targetError } = await context.supabase.rpc('responsable_tenant', { _org: data.id });
 const target = rows?.[0];
 if (targetError || !target?.correo) throw new Error('No se encontró el administrador de esta empresa.');
 if (target.correo.toLowerCase() !== data.responsableCorreoAnterior.toLowerCase()) throw new Error('El responsable cambió; vuelve a abrir el tenant.');
 await guardarResponsable({
  perfilId: target.perfil_id, correoAnterior: target.correo, correoNuevo: data.responsableCorreo,
  cambiarAcceso: async (id, correo) => {
   const { error } = await supabaseAdmin.auth.admin.updateUserById(id, { email: correo });
   if (error) throw new Error('No se pudo cambiar el correo de acceso. Comprueba que no lo use otra cuenta.');
  },
  guardar: async () => {
   const { error } = await context.supabase.rpc('guardar_tenant_responsable', {
    _org: data.id, _nombre: data.nombre, _sector: data.sector,
    _fin: data.fechaFinPrueba as string, _estado: data.estado,
    _perfil: target.perfil_id, _invitacion: target.invitacion_id,
    _correo_anterior: target.correo, _responsable_nombre: data.responsableNombre,
    _responsable_correo: data.responsableCorreo, _subdominio: data.subdominio,
   });
   if (error) throw new Error(error.message);
  },
 });
 return { success: true };
 });
});

export const limpiarTenant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => limpiarTenantSchema.parse(input)).handler(async ({ data, context }) => {
 await validarSuperadmin(context);
 const { conEdicionExclusiva, completarLimpiezaTenant } = await import('./tenants.server');
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const operacion = crypto.randomUUID();
 return conEdicionExclusiva(async () => {
  const { error } = await supabaseAdmin.rpc('bloquear_edicion_tenant', { _org: data.id, _operacion: operacion });
  if (error) throw new Error('Ya hay una edición o limpieza de este tenant en curso. Inténtalo cuando termine.');
 }, async () => {
  const { error } = await supabaseAdmin.rpc('liberar_edicion_tenant', { _org: data.id, _operacion: operacion });
  if (error) throw new Error('La limpieza se procesó, pero la edición sigue bloqueada. Vuelve a abrir el tenant.');
 }, async () => {
  const { data: resultado, error } = await context.supabase.rpc('limpiar_tenant', { _org: data.id, _confirmacion: data.confirmacion });
  if (error) throw new Error(error.message);
  const parsed = limpiezaTenantResultadoSchema.safeParse(resultado);
  if (!parsed.success) throw new Error('La limpieza se registró, pero no se pudo comprobar su resultado. Vuelve a intentarlo.');
  await completarLimpiezaTenant(supabaseAdmin, data.id, parsed.data.perfiles);
  return { success: true };
 });
});

export const reenviarInvitacionTenant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => invitacionTenantSchema.parse(input)).handler(async ({ data, context }) => {
 await validarSuperadmin(context);
 const origen = validarOrigen(data.origen);
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { data: tenant } = await supabaseAdmin.from('organizaciones').select('id,estado,fecha_fin_prueba').eq('id', data.id).eq('archivado', false).maybeSingle();
 const { data: hoy } = await context.supabase.rpc('hoy_mx');
 if (!tenant || tenant.estado !== 'activa' || (tenant.fecha_fin_prueba && hoy && tenant.fecha_fin_prueba < hoy)) throw new Error('Reactiva la prueba antes de reenviar su invitación.');
 const { data: invitation, error } = await supabaseAdmin.from('invitaciones').select('id,correo').eq('organizacion_id', data.id).eq('archivado', false).order('creado_en', { ascending: false }).limit(1).maybeSingle();
 if (error || !invitation) throw new Error('Este tenant no tiene una invitación para reenviar.');
 const { data: existing, error: profileError } = await supabaseAdmin.from('profiles').select('id,organizacion_id,password_definida').ilike('correo', invitation.correo).eq('archivado', false).maybeSingle();
 if (profileError) throw new Error('No se pudo comprobar el acceso del responsable.');
 if (existing && (existing.organizacion_id !== data.id || existing.password_definida)) throw new Error('Ese responsable ya completó su acceso.');
 // El alta de Auth exige una invitación pendiente, incluso cuando el envío anterior falló.
 const { error: pendingError } = await context.supabase.rpc('marcar_invitacion_tenant', { _invitacion_id: invitation.id, _estado: 'pendiente' });
 if (pendingError) throw new Error('No se pudo preparar el reenvío.');
 const { enviarInvitacionResend } = await import('./invitaciones.server');
 let inviteError = false;
 try {
  await enviarInvitacionResend({
   admin: supabaseAdmin, correo: invitation.correo, origen, tipo: existing ? 'recovery' : 'invite',
   idempotencia: `contacto-invitacion-${invitation.id}-${crypto.randomUUID()}`,
  });
 } catch {
  inviteError = true;
 }
 const { error: markError } = await context.supabase.rpc('marcar_invitacion_tenant', { _invitacion_id: invitation.id, _estado: inviteError ? 'fallida' : 'pendiente' });
 if (inviteError) throw new Error('No se pudo reenviar la invitación. Inténtalo de nuevo.');
 if (markError) throw new Error('La invitación se envió, pero no se pudo actualizar su estado.');
 return { success: true };
});
