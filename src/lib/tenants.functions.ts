import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { actualizarTenantSchema, crearTenantSchema, invitacionTenantSchema } from './tenants';

async function validarSuperadmin(context: { supabase: any }) {
 const { data, error } = await context.supabase.rpc('es_superadmin');
 if (error || !data) throw new Error('Solo el superadministrador puede gestionar tenants.');
}

function validarOrigen(origen: string) {
 const requestOrigin = getRequest().headers.get('origin');
 const url = new URL(origen);
 if (!requestOrigin || url.origin !== requestOrigin || url.pathname !== '/') throw new Error('Origen de invitación inválido.');
 return url.origin;
}

export const listTenants = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 await validarSuperadmin(context);
 const { data, error } = await context.supabase.rpc('listar_tenants');
 if (error) throw new Error('No fue posible cargar los tenants.');
 return data ?? [];
});

export const crearTenant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => crearTenantSchema.parse(input)).handler(async ({ data, context }) => {
 await validarSuperadmin(context);
 const origen = validarOrigen(data.origen);
 const { data: rows, error } = await context.supabase.rpc('crear_tenant', {
  _nombre: data.nombre, _sector: data.sector, _fecha_fin_prueba: data.fechaFinPrueba,
  _responsable_nombre: data.responsableNombre, _responsable_correo: data.responsableCorreo.toLowerCase(),
 });
 const created = rows?.[0];
 if (error || !created) throw new Error(error?.message ?? 'No se pudo crear el tenant.');
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.responsableCorreo.toLowerCase(), { redirectTo: `${origen}/invitacion` });
 if (inviteError) {
  await context.supabase.rpc('marcar_invitacion_tenant', { _invitacion_id: created.invitacion_id, _estado: 'fallida' });
  throw new Error('El tenant quedó creado, pero no se pudo enviar la invitación. Puedes reintentarla desde la lista.');
 }
 return { success: true, id: created.organizacion_id };
});

export const actualizarTenant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => actualizarTenantSchema.parse(input)).handler(async ({ data, context }) => {
 await validarSuperadmin(context);
 const { error } = await context.supabase.rpc('actualizar_tenant', {
  _id: data.id, _nombre: data.nombre, _sector: data.sector,
  // El generador marca los argumentos RPC como no nulos; la función sí admite una prueba sin vencimiento.
  _fecha_fin_prueba: data.fechaFinPrueba as string, _estado: data.estado,
 });
 if (error) throw new Error(error.message);
 return { success: true };
});

export const reenviarInvitacionTenant = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => invitacionTenantSchema.parse(input)).handler(async ({ data, context }) => {
 await validarSuperadmin(context);
 const origen = validarOrigen(data.origen);
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { data: invitation, error } = await supabaseAdmin.from('invitaciones').select('id,correo').eq('organizacion_id', data.id).eq('archivado', false).order('creado_en', { ascending: false }).limit(1).maybeSingle();
 if (error || !invitation) throw new Error('Este tenant no tiene una invitación para reenviar.');
 const { data: existing } = await supabaseAdmin.from('profiles').select('id').ilike('correo', invitation.correo).eq('archivado', false).maybeSingle();
 if (existing) throw new Error('El responsable ya tiene acceso.');
 const { error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(invitation.correo, { redirectTo: `${origen}/invitacion` });
 const { error: markError } = await context.supabase.rpc('marcar_invitacion_tenant', { _invitacion_id: invitation.id, _estado: inviteError ? 'fallida' : 'pendiente' });
 if (inviteError) throw new Error('No se pudo reenviar la invitación. Inténtalo de nuevo.');
 if (markError) throw new Error('La invitación se envió, pero no se pudo actualizar su estado.');
 return { success: true };
});
