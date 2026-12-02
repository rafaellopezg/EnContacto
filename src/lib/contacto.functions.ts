import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { inviteSchema, manageSchema, profileSchema, type Role } from './contacto';

export const getIdentity = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data: profile, error } = await context.supabase.from('profiles').select('*').eq('id', context.userId).single();
 if (error || !profile?.activo || profile.archivado) throw new Error('Tu acceso está inactivo. Contacta a tu administrador.');
 const { data: org } = await context.supabase.from('organizaciones').select('nombre').eq('id', profile.organizacion_id).single();
 const { data: assigned } = await context.supabase.from('usuario_roles').select('rol').eq('perfil_id', context.userId).eq('archivado', false);
 const { data: superadmin } = await context.supabase.rpc('es_superadmin');
 if (!org || !assigned?.length) throw new Error('No tienes acceso a una organización activa.');
 return { profile, organization: org.nombre, roles: assigned.map(r => r.rol as Role), superadmin: Boolean(superadmin) };
});
export const listUsers = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data: isAdmin } = await context.supabase.rpc('tiene_rol', { _rol: 'administrador' });
 if (!isAdmin) throw new Error('Solo un administrador puede consultar Usuarios.');
 const [profiles, assigned, accounts, invitations] = await Promise.all([
  context.supabase.from('profiles').select('*').eq('archivado', false).order('nombre'),
  context.supabase.from('usuario_roles').select('perfil_id,rol').eq('archivado', false),
  context.supabase.from('cuentas').select('id,nombre,titular_id').eq('archivado', false),
  context.supabase.from('invitaciones').select('id,nombre,correo,roles,estado,creado_en').eq('archivado', false).eq('estado', 'pendiente')
 ]);
 if (profiles.error || assigned.error || accounts.error || invitations.error) throw new Error('No fue posible cargar los usuarios.');
 return { users: (profiles.data ?? []).map(p => ({ ...p, roles: (assigned.data ?? []).filter(r => r.perfil_id === p.id).map(r => r.rol as Role), accounts: (accounts.data ?? []).filter(c => c.titular_id === p.id), pending: (invitations.data ?? []).some(i => i.correo.toLowerCase() === p.correo.toLowerCase()) })), invitations: invitations.data ?? [] };
});
export const inviteUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => inviteSchema.parse(input)).handler(async ({ data, context }) => {
 const { data: isAdmin } = await context.supabase.rpc('tiene_rol', { _rol: 'administrador' });
 if (!isAdmin) throw new Error('Solo un administrador puede invitar usuarios.');
 const { data: org } = await context.supabase.rpc('mi_organizacion');
 if (!org) throw new Error('Organización no disponible.');
 const request = getRequest();
 const requestOrigin = request.headers.get('origin');
 if (!requestOrigin || new URL(data.origen).origin !== requestOrigin || new URL(data.origen).pathname !== '/') throw new Error('Origen de invitación inválido.');
 const { data: me } = await context.supabase.from('profiles').select('correo').eq('id', context.userId).single();
 const ownDomain = me?.correo.split('@')[1]?.toLowerCase();
 if (!ownDomain || data.correo.toLowerCase().split('@')[1] !== ownDomain) throw new Error(`Solo puedes invitar correos de tu organización (@${ownDomain ?? 'dominio'}).`);
 const { data: existing } = await context.supabase.from('profiles').select('id').ilike('correo', data.correo).maybeSingle();
 if (existing) throw new Error('Ese correo ya tiene acceso. Puedes editar sus roles.');
 const { data: pending } = await context.supabase.from('invitaciones').select('id').ilike('correo', data.correo).eq('estado', 'pendiente').eq('archivado', false).maybeSingle();
 if (pending) throw new Error('Ya existe una invitación pendiente para ese correo.');
 const { data: invitation, error: insertError } = await context.supabase.from('invitaciones').insert({ organizacion_id: org, nombre: data.nombre, correo: data.correo.toLowerCase(), roles: data.roles, creado_por: context.userId }).select('id').single();
 if (insertError || !invitation) throw new Error('No se pudo preparar la invitación.');
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { error } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.correo.toLowerCase(), { redirectTo: `${data.origen.replace(/\/$/, '')}/invitacion` });
 if (error) {
  await context.supabase.from('invitaciones').update({ estado: 'fallida', archivado: true }).eq('id', invitation.id);
  throw new Error('No se pudo enviar la invitación. Verifica el correo e inténtalo de nuevo.');
 }
 return { success: true };
});
export const manageUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => manageSchema.parse(input)).handler(async ({ data, context }) => {
 const { error } = await context.supabase.rpc('gestionar_usuario', { _perfil_id: data.id, _roles: data.roles, _activo: data.activo, _reasignaciones: data.reasignaciones });
 if (error) throw new Error(error.message);
 return { success: true };
});
export const saveProfile = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => profileSchema.parse(input)).handler(async ({ data, context }) => {
 const { data: result, error } = await context.supabase.from('profiles').update(data).eq('id', context.userId).select('id').single();
 if (error || !result) throw new Error('No se pudo actualizar tu perfil.');
 return { success: true };
});

const correoSchema = z.object({ id: z.guid(), correo: z.email('Escribe un correo válido').max(254), origen: z.url() });
const resetSchema = z.object({ id: z.guid(), origen: z.url() });
async function objetivoAdmin(context: { supabase: any; userId: string }, id: string, origen: string) {
 const { data: isAdmin } = await context.supabase.rpc('tiene_rol', { _rol: 'administrador' });
 if (!isAdmin) throw new Error('Solo un administrador puede hacer esto.');
 const requestOrigin = getRequest().headers.get('origin');
 if (!requestOrigin || new URL(origen).origin !== requestOrigin) throw new Error('Origen inválido.');
 const { data: target } = await context.supabase.from('profiles').select('id,correo').eq('id', id).eq('archivado', false).maybeSingle();
 if (!target) throw new Error('Usuario no encontrado en tu organización.');
 return target as { id: string; correo: string };
}
export const cambiarCorreoUsuario = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => correoSchema.parse(input)).handler(async ({ data, context }) => {
 await objetivoAdmin(context, data.id, data.origen);
 const correo = data.correo.toLowerCase();
 const { data: me } = await context.supabase.from('profiles').select('correo').eq('id', context.userId).single();
 const ownDomain = me?.correo.split('@')[1]?.toLowerCase();
 if (!ownDomain || correo.split('@')[1] !== ownDomain) throw new Error(`Solo puedes usar correos de tu organización (@${ownDomain ?? 'dominio'}).`);
 const { data: existing } = await context.supabase.from('profiles').select('id').ilike('correo', correo).neq('id', data.id).maybeSingle();
 if (existing) throw new Error('Ese correo ya lo usa otra persona.');
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { error } = await supabaseAdmin.auth.admin.updateUserById(data.id, { email: correo, email_confirm: true });
 if (error) throw new Error('No se pudo cambiar el correo de acceso.');
 const { error: pErr } = await supabaseAdmin.from('profiles').update({ correo }).eq('id', data.id);
 if (pErr) throw new Error('Se cambió el acceso, pero no el perfil. Inténtalo de nuevo.');
 return { success: true };
});
export const enviarResetUsuario = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => resetSchema.parse(input)).handler(async ({ data, context }) => {
 const target = await objetivoAdmin(context, data.id, data.origen);
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { error } = await supabaseAdmin.auth.resetPasswordForEmail(target.correo, { redirectTo: `${new URL(data.origen).origin}/reset-password` });
 if (error) throw new Error('No se pudo enviar el correo de restablecimiento.');
 return { success: true };
});
