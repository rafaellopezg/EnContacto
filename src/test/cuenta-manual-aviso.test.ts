import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ avisar: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
 let validate = (input: unknown): any => input;
 const chain = {
  middleware: () => chain,
  inputValidator: (validator: typeof validate) => { validate = validator; return chain; },
  handler: (handler: (args: any) => unknown) => (args: any) => handler({ ...args, data: validate(args.data) }),
 };
 return chain;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/lib/cuentas-avisos.server', () => ({ avisarCuentasAgregadas: mocks.avisar }));

import { saveCuenta } from '@/lib/cuentas.functions';

const admin = '10000000-0000-4000-8000-000000000001';
const org = '10000000-0000-4000-8000-000000000002';
const cuenta = '10000000-0000-4000-8000-000000000003';
const datos = {
 nombre: 'Cuenta nueva',
 industria_id: '10000000-0000-4000-8000-000000000004',
 titular_id: admin,
 pais: 'México',
 potencial_rango: 'medio',
 dias_sin_contacto: 30,
};

function contexto() {
 const from = vi.fn((table: string) => {
  if (table === 'usuario_roles') return { select: () => ({ eq: () => ({ eq: async () => ({ data: [{ rol: 'administrador' }] }) }) }) };
  if (table !== 'cuentas') throw new Error(`Tabla inesperada: ${table}`);
  const query: any = {
   select: () => query,
   eq: () => query,
   single: async () => ({ data: { titular_id: admin, respaldo_id: null }, error: null }),
   update: () => query,
   maybeSingle: async () => ({ data: { id: cuenta }, error: null }),
   insert: () => ({ select: () => ({ single: async () => ({ data: { id: cuenta, nombre: datos.nombre }, error: null }) }) }),
  };
  return query;
 });
 return { userId: admin, supabase: { from, rpc: async () => ({ data: org }) } };
}

type Call = (args: { data: unknown; context: ReturnType<typeof contexto> }) => Promise<any>;
const guardar = saveCuenta as unknown as Call;

describe('Aviso del alta manual de cuentas', () => {
 beforeEach(() => mocks.avisar.mockReset());

 it('conserva la cuenta y solicita el aviso aunque el correo no pueda enviarse', async () => {
  mocks.avisar.mockResolvedValue(false);
  const context = contexto();
  await expect(guardar({ data: datos, context })).resolves.toEqual({ id: cuenta });
  expect(mocks.avisar).toHaveBeenCalledWith(context.supabase, {
   cuentas: [{ id: cuenta, nombre: datos.nombre }],
   organizacionId: org,
   creadoPor: admin,
   origen: 'manual',
   claveEvento: cuenta,
  });
 });

 it('no solicita un aviso al editar una cuenta existente', async () => {
  await expect(guardar({ data: { ...datos, id: cuenta }, context: contexto() })).resolves.toEqual({ id: cuenta });
  expect(mocks.avisar).not.toHaveBeenCalled();
 });
});
