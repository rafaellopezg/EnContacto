import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
 invite: vi.fn(async () => ({ error: null })),
 update: vi.fn(async () => ({ error: null })),
 profileUpdate: vi.fn(),
}));
vi.mock('@tanstack/react-start', () => ({
 createServerFn: () => {
  let validate = (input: unknown): any => input;
  const chain = {
   middleware: () => chain,
   inputValidator: (validator: typeof validate) => { validate = validator; return chain; },
   handler: (handler: (args: any) => unknown) => (args: any) => handler({ ...args, data: validate(args.data) }),
  };
  return chain;
 },
}));
vi.mock('@tanstack/react-start/server', () => ({ getRequest: () => ({ url: 'https://en-contacto.com/usuarios' }) }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
 auth: { admin: { updateUserById: mocks.update } },
 from: () => ({ update: (value: unknown) => { mocks.profileUpdate(value); return { eq: async () => ({ error: null }) }; } }),
} }));
vi.mock('@/lib/invitaciones.server', () => ({ enviarInvitacionResend: mocks.invite }));

import { inviteUser, cambiarCorreoUsuario } from '@/lib/contacto.functions';

const id = '10000000-0000-4000-8000-000000000001';
const org = '10000000-0000-4000-8000-000000000002';
function contexto(admin = true, target = true) {
 const inserts = vi.fn();
 const from = vi.fn((table: string) => {
  let targetId = false;
  const query: any = {
   select: () => query,
   eq: (key: string) => { if (key === 'id') targetId = true; return query; },
   neq: () => query,
   ilike: () => query,
   maybeSingle: async () => ({ data: table === 'profiles' && targetId && target ? { id, correo: 'original@strata.mx' } : null }),
   single: async () => ({ data: { id: 'invitacion' }, error: null }),
   insert: (value: unknown) => { inserts(value); return query; },
  };
  return query;
 });
 return { userId: id, supabase: { from, rpc: async (name: string) => ({ data: name === 'tiene_rol' ? admin : org }) }, inserts };
}
// The mocked transport executes each production validator and handler without external sends.
const invitar = inviteUser as unknown as (args: { data: unknown; context: ReturnType<typeof contexto> }) => Promise<unknown>;
const cambiar = cambiarCorreoUsuario as unknown as typeof invitar;
const invitacion = { nombre: 'Persona Prueba', correo: 'persona@gmail.com', roles: ['ejecutivo'], origen: 'https://en-contacto.com' };
const cambio = { id, correo: 'persona@outlook.com', origen: 'https://en-contacto.com' };

describe('Usuarios con correo de cualquier dominio', () => {
 beforeEach(() => vi.clearAllMocks());
 it('invita otro dominio a la organización del administrador', async () => {
  const context = contexto();
  await expect(invitar({ data: invitacion, context })).resolves.toEqual({ success: true });
  expect(context.inserts).toHaveBeenCalledWith(expect.objectContaining({ organizacion_id: org, correo: 'persona@gmail.com' }));
  expect(mocks.invite).toHaveBeenCalledWith(expect.objectContaining({ correo: 'persona@gmail.com', origen: 'https://en-contacto.com', tipo: 'invite', idempotencia: 'contacto-invitacion-invitacion' }));
 });
 it('cambia el correo a otro dominio sin cambiar el identificador ni la organización', async () => {
  await expect(cambiar({ data: cambio, context: contexto() })).resolves.toEqual({ success: true });
  expect(mocks.update).toHaveBeenCalledWith(id, { email: 'persona@outlook.com', email_confirm: true });
  expect(mocks.profileUpdate).toHaveBeenCalledWith({ correo: 'persona@outlook.com' });
 });
 it('sigue rechazando invitaciones y cambios por quien no es administrador', async () => {
  await expect(invitar({ data: invitacion, context: contexto(false) })).rejects.toThrow('Solo un administrador');
  await expect(cambiar({ data: cambio, context: contexto(false) })).rejects.toThrow('Solo un administrador');
  expect(mocks.invite).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
 });
 it('no cambia el correo de un usuario que no está en la organización visible', async () => {
  await expect(cambiar({ data: cambio, context: contexto(true, false) })).rejects.toThrow('Usuario no encontrado en tu organización');
  expect(mocks.update).not.toHaveBeenCalled();
 });
 it('sigue rechazando direcciones inválidas en ambos casos', async () => {
  expect(() => invitar({ data: { ...invitacion, correo: 'sin-correo' }, context: contexto() })).toThrow();
  expect(() => cambiar({ data: { ...cambio, correo: 'sin-correo' }, context: contexto() })).toThrow();
  expect(mocks.invite).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
 });
});