import { afterEach, describe, expect, it, vi } from 'vitest';
import { fechaPreparacion, guardarPreparacionSchema } from '@/lib/preparaciones';

vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
 const builder = { middleware: () => builder, inputValidator: () => builder, handler: (handler: unknown) => handler };
 return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
import { guardarPreparacion } from '@/lib/ia.functions';
type Handler = (args: { data: { id: string; cuentaId: string; contenido: string }; context: { supabase: { rpc: ReturnType<typeof vi.fn> } } }) => Promise<unknown>;
const datos = { id: 'd621feee-8fe5-4e50-a216-f4fc4ac80a52', cuentaId: '30000000-0000-0000-0000-000000000001', contenido: '## Preparación\nRevisar compromisos.' };
afterEach(() => vi.clearAllMocks());
describe('Preparaciones guardadas', () => {
 it('conserva el texto completo y admite los identificadores de las cuentas demo', () => {
  expect(guardarPreparacionSchema.parse(datos)).toEqual(datos);
 });
 it('rechaza preparaciones vacías', () => {
  expect(guardarPreparacionSchema.safeParse({ ...datos, contenido: ' \n ' }).success).toBe(false);
 });
 it('muestra fecha y hora de guardado en Ciudad de México incluso al cambiar de día', () => {
  expect(fechaPreparacion('2027-01-01T02:30:15Z')).toEqual({ fecha: '31/12/2026', hora: '20:30:15' });
 });
 it('guarda con la sesión del usuario sin aceptar autor ni fecha del navegador ni llamar a IA', async () => {
  const rpc = vi.fn().mockResolvedValue({ data: datos.id, error: null });
  await expect((guardarPreparacion as unknown as Handler)({ data: datos, context: { supabase: { rpc } } })).resolves.toEqual({ id: datos.id });
  expect(rpc).toHaveBeenCalledExactlyOnceWith('guardar_preparacion_visita', { _solicitud: datos.id, _cuenta: datos.cuentaId, _contenido: datos.contenido });
 });
 it('no confirma guardado cuando la base rechaza el acceso o la generación', async () => {
  const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'Sólo puedes guardar una preparación propia completada de esta cuenta' } });
  await expect((guardarPreparacion as unknown as Handler)({ data: datos, context: { supabase: { rpc } } })).rejects.toThrow('propia completada');
 });
});