import { describe, expect, it, vi } from 'vitest';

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
vi.mock('@/lib/cuentas-avisos.server', () => ({ avisarCuentasAgregadas: vi.fn() }));
import { getPersona } from '@/lib/cuentas.functions';

const jefe = '10000000-0000-4000-8000-000000000001';
const directo = '10000000-0000-4000-8000-000000000002';
const personas = [
 { id: jefe, nombre: 'Directora', cuenta_id: 'cuenta', reporta_a_id: null, archivado: false },
 { id: directo, nombre: 'Gerente', cuenta_id: 'cuenta', reporta_a_id: jefe, archivado: false },
 { id: '10000000-0000-4000-8000-000000000003', nombre: 'Analista', cuenta_id: 'cuenta', reporta_a_id: directo, archivado: false },
 { id: 'archivado', nombre: 'Anterior', cuenta_id: 'cuenta', reporta_a_id: jefe, archivado: true },
];
function contexto() {
 const from = (table: string) => {
  let rows: any[] = table === 'personas' ? [...personas] : table === 'usuario_roles' ? [{ rol: 'administrador', perfil_id: jefe, archivado: false }] : [];
  const q: any = {
   select: () => q,
   eq: (col: string, value: unknown) => { rows = rows.filter(r => r[col] === value); return q; },
   in: (col: string, values: unknown[]) => { rows = rows.filter(r => values.includes(r[col])); return q; },
   order: () => q,
   range: (start: number, end: number) => { rows = rows.slice(start, end + 1); return q; },
   maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
   then: (resolve: (r: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve),
  };
  return q;
 };
 return { userId: jefe, supabase: { from, rpc: async () => ({ data: true }) } };
}
const cargar = getPersona as unknown as (args: { data: { id: string }; context: ReturnType<typeof contexto> }) => Promise<any>;
describe('Le Reportan', () => {
 it('muestra solo dependientes directos no archivados, sin incluir a la propia persona ni a los indirectos', async () => {
  const result = await cargar({ data: { id: jefe }, context: contexto() });
  expect(result.dependientes.map((p: { id: string }) => p.id)).toEqual([directo]);
 });
 it('devuelve una lista vacía cuando nadie reporta a la persona', async () => {
  const result = await cargar({ data: { id: '10000000-0000-4000-8000-000000000003' }, context: contexto() });
  expect(result.dependientes).toEqual([]);
 });
});