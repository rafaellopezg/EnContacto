import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ deleteUser: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
 const builder = { middleware: () => builder, inputValidator: () => builder, handler: (handler: unknown) => handler };
 return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { auth: { admin: { deleteUser: mocks.deleteUser } } } }));

import { eliminarInvitacionPendiente, eliminarUsuario } from '@/lib/contacto.functions';

type Handler = (args: { data: { id: string }; context: { supabase: { rpc: ReturnType<typeof vi.fn> } } }) => Promise<unknown>;
const id = '347c38c2-fecc-4fda-a606-0e060695be99';

afterEach(() => vi.clearAllMocks());

describe('Eliminación protegida de usuarios e invitaciones', () => {
 it('elimina una invitación pendiente mediante la función autorizada', async () => {
  const rpc = vi.fn().mockResolvedValue({ error: null });
  await (eliminarInvitacionPendiente as unknown as Handler)({ data: { id }, context: { supabase: { rpc } } });
  expect(rpc).toHaveBeenCalledWith('eliminar_invitacion_pendiente', { _invitacion: id });
 });

 it('retira el acceso sólo después de que la base autorizó eliminar al usuario', async () => {
  const rpc = vi.fn().mockResolvedValue({ error: null });
  mocks.deleteUser.mockResolvedValue({ error: null });
  await (eliminarUsuario as unknown as Handler)({ data: { id }, context: { supabase: { rpc } } });
  expect(rpc).toHaveBeenCalledWith('eliminar_usuario', { _perfil: id });
  expect(mocks.deleteUser).toHaveBeenCalledWith(id);
 });

 it('no toca el acceso cuando la base rechaza el borrado', async () => {
  const rpc = vi.fn().mockResolvedValue({ error: { message: 'No se puede eliminar porque tiene registros vinculados. Mantén al usuario inactivo.' } });
  await expect((eliminarUsuario as unknown as Handler)({ data: { id }, context: { supabase: { rpc } } })).rejects.toThrow('registros vinculados');
  expect(mocks.deleteUser).not.toHaveBeenCalled();
 });

 it('no expone el detalle si falla el retiro del acceso', async () => {
  const rpc = vi.fn().mockResolvedValue({ error: null });
  mocks.deleteUser.mockResolvedValue({ error: { status: 500, code: 'unexpected', message: 'detalle privado' } });
  await expect((eliminarUsuario as unknown as Handler)({ data: { id }, context: { supabase: { rpc } } })).rejects.toThrow('El usuario fue eliminado de la organización, pero falta retirar su acceso. Avisa al superadministrador.');
 });
});
