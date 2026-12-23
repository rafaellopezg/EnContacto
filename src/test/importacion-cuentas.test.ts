import { describe, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
 let validate = (input: unknown): any => input;
 const chain = { middleware: () => chain, inputValidator: (validator: typeof validate) => { validate = validator; return chain; }, handler: (handler: (args: any) => unknown) => (args: any) => handler({ ...args, data: validate(args.data) }) };
 return chain;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@/lib/cuentas-avisos.server', () => ({ avisarCuentasAgregadas: vi.fn(async () => true) }));
import { confirmarImportacion, previsualizarImportacion } from '@/lib/cuentas.functions';
import { avisarCuentasAgregadas } from '@/lib/cuentas-avisos.server';
const admin = { id: '10000000-0000-4000-8000-000000000001', correo: 'admin@empresa.com' };
function contexto(rol = 'administrador', failure = false) {
 const rpc = vi.fn(async (name: string) => ({ data: name === 'administrador_importacion' ? [admin] : name === 'importar_cuenta' ? admin.id : admin.id, error: name === 'importar_cuenta' && failure ? { code: '42501', message: 'Denegado' } : null }));
 const from = vi.fn((table: string) => {
  let offset: number | null = null;
  const query: any = { select: () => query, eq: () => query, not: () => query, order: () => query, range: (start: number) => { offset = start; return query; }, then: (resolve: (r: unknown) => unknown) => resolve({ data: offset !== null && offset > 0 ? [] : table === 'usuario_roles' ? [{ rol }] : table === 'profiles' ? [admin] : [], error: null }) };
  return query;
 });
 return { userId: admin.id, supabase: { from, rpc }, rpc, from };
}
type Call = (args: { data: unknown; context: ReturnType<typeof contexto> }) => Promise<any>;
const preview = previsualizarImportacion as unknown as Call;
const confirm = confirmarImportacion as unknown as Call;
const fila = { nombre: 'Nueva cuenta', industria: 'Industria nueva', grupo: 'Grupo nuevo', correo_titular: '' };
describe('Confirmación de importación de cuentas', () => {
 it('previsualiza sin crear catálogos ni cuentas', async () => {
  const context = contexto(); const filas = await preview({ data: { tipo: 'cuentas', filas: [fila] }, context });
  expect(filas[0].registro).toBe(true); expect(filas[0].avisos).toContain('Titular: administrador admin@empresa.com');
  expect(context.rpc.mock.calls.some(call => call[0] === 'importar_cuenta')).toBe(false);
 });
 it('envía cada cuenta válida al guardado atómico para administrador y analista', async () => {
  for (const rol of ['administrador', 'analista']) {
   const context = contexto(rol);
   const result = await confirm({ data: { tipo: 'cuentas', filas: [fila], omitirInvalidos: false }, context });
   expect(result).toMatchObject({ creadas: 1, conError: 0, ids: [admin.id] });
   expect(context.rpc).toHaveBeenCalledWith('importar_cuenta', expect.objectContaining({ _industria: 'Industria nueva', _grupo: 'Grupo nuevo', _titular_vacio: true, _datos: expect.objectContaining({ titular_id: admin.id }) }));
   expect(avisarCuentasAgregadas).toHaveBeenCalledWith(context.supabase, expect.objectContaining({ origen: 'importacion', organizacionId: admin.id, creadoPor: admin.id, cuentas: [{ id: admin.id, nombre: 'Nueva cuenta' }] }));
   vi.mocked(avisarCuentasAgregadas).mockClear();
  }
 });
 it('no envía filas inválidas al guardado y registra fallos de permiso', async () => {
  const context = contexto('administrador', true);
  const result = await confirm({ data: { tipo: 'cuentas', filas: [fila, { ...fila, nombre: 'Sin industria', industria: '' }], omitirInvalidos: false }, context });
  expect(context.rpc.mock.calls.filter(call => call[0] === 'importar_cuenta')).toHaveLength(1);
  expect(result).toMatchObject({ creadas: 0, conError: 2, errores: [{ fila: 2, mensaje: 'No tienes permiso para hacer este cambio.' }] });
  expect(avisarCuentasAgregadas).not.toHaveBeenCalled();
 });
 it('rechaza a quien no tiene permiso para importar antes de consultar el administrador', async () => {
  const context = contexto('ejecutivo');
  await expect(confirm({ data: { tipo: 'cuentas', filas: [fila], omitirInvalidos: false }, context })).rejects.toThrow('Solo administradores y analistas');
  expect(context.rpc).not.toHaveBeenCalled();
 });
});