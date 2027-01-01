import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
 const builder = { middleware: () => builder, inputValidator: () => builder, handler: (handler: unknown) => handler };
 return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
import { getConocimientoCuenta } from '@/lib/conocimiento.functions';

const C1 = '10000000-0000-4000-8000-0000000000c1';
const C2 = '10000000-0000-4000-8000-0000000000c2';
const IND = '20000000-0000-4000-8000-000000000001';
const P1 = '30000000-0000-4000-8000-000000000001';
const P2 = '30000000-0000-4000-8000-000000000002';
const N1 = '40000000-0000-4000-8000-000000000001';

type Filtro = { columna: string; valor: unknown; valores?: unknown[] };
function cliente() {
 const datos: Record<string, Record<string, unknown>[]> = {
  cuentas: [{ id: C1, industria_id: IND, titular_id: 'otro', respaldo_id: null, relaciones_cuenta: { clave: 'cliente' } }],
  usuario_roles: [{ rol: 'administrador', perfil_id: 'usuario', archivado: false }],
  personas: [{ id: P1, cuenta_id: C1 }],
  nota_cuentas: [{ nota_id: N1, cuenta_id: C1, archivado: false }, { nota_id: N1, cuenta_id: C2, archivado: false }],
  nota_industrias: [{ nota_id: N1, industria_id: IND, archivado: false }],
  nota_personas: [{ nota_id: N1, persona_id: P1, archivado: false }, { nota_id: N1, persona_id: P2, archivado: false }],
  notas: [{ id: N1, tipo: 'criterio', titulo: 'Nota compartida', estado: 'activa', contenido: 'Texto', fuente: null, enlace: null, fecha_ultima_validacion: null, estado_riesgo: null, creado_por: 'usuario', creado_en: '2026-12-01T12:00:00Z', archivado: false }],
 };
 const from = (tabla: string) => {
  const filtros: Filtro[] = [];
  const filas = () => datos[tabla]?.filter(row => filtros.every(f => f.valores ? (f.valores).includes(row[f.columna]) : row[f.columna] === f.valor)) ?? [];
  const q = {
   select: () => q,
   eq: (columna: string, valor: unknown) => { filtros.push({ columna, valor }); return q; },
   in: (columna: string, valores: unknown[]) => { filtros.push({ columna, valor: null, valores }); return q; },
   or: () => q,
   order: () => q,
   maybeSingle: async () => ({ data: filas()[0] ?? null, error: null }),
   then: (resolve: (value: { data: Record<string, unknown>[]; error: null }) => unknown) => Promise.resolve({ data: filas(), error: null }).then(resolve),
  };
  return q;
 };
 return { from, rpc: async (nombre: string) => ({ data: nombre === 'puede_operar_cuenta', error: null }) };
}

type Handler = (args: { data: { cuentaId: string }; context: { userId: string; supabase: ReturnType<typeof cliente> } }) => Promise<any>;
describe('Vínculos de notas en la ficha', () => {
 it('carga industrias y vínculos de otras cuentas y personas antes de editar', async () => {
  const resultado = await (getConocimientoCuenta as unknown as Handler)({ data: { cuentaId: C1 }, context: { userId: 'usuario', supabase: cliente() } });
  expect(resultado.notas).toHaveLength(1);
  expect(resultado.notas[0].cuentas).toEqual([C1, C2]);
  expect(resultado.notas[0].industrias).toEqual([IND]);
  expect(resultado.notas[0].personas).toEqual([P1, P2]);
 });
});
