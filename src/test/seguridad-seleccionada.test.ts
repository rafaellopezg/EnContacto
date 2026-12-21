import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
 const builder = { middleware: () => builder, inputValidator: () => builder, handler: (handler: unknown) => handler };
 return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));

import { reasignarCuenta, listCoberturas } from '@/lib/cuentas.functions';

type Handler = (args: { data?: unknown; context: { userId: string; supabase: unknown } }) => Promise<unknown>;
function cliente(rol: string) {
 const update = vi.fn();
 const eq = vi.fn();
 eq.mockReturnValueOnce({ eq: () => Promise.resolve({ data: [{ rol }] }) });
 const from = vi.fn(() => ({ select: () => ({ eq }), update }));
 return { from, update };
}

describe('Permisos de acciones administrativas', () => {
 it.each(['ejecutivo', 'analista'])('impide reasignar cuentas al %s antes de escribir', async rol => {
  const sb = cliente(rol);
  await expect((reasignarCuenta as unknown as Handler)({ data: { id: 'cuenta', titular_id: 'otro', respaldo_id: null }, context: { userId: 'usuario', supabase: sb } })).rejects.toThrow('Solo un director o administrador');
  expect(sb.from).toHaveBeenCalledTimes(1);
  expect(sb.update).not.toHaveBeenCalled();
 });
 it.each(['ejecutivo', 'analista'])('impide consultar todas las coberturas al %s', async rol => {
  const sb = cliente(rol);
  await expect((listCoberturas as unknown as Handler)({ context: { userId: 'usuario', supabase: sb } })).rejects.toThrow('Solo directores y administradores');
  expect(sb.from).toHaveBeenCalledTimes(1);
 });
});