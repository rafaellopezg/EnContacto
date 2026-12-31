import { describe, expect, it } from 'vitest';
import { cargarRazones } from '@/lib/razones.server';

type Filtro = { tabla: string; columna: string; valor: unknown };

function cliente() {
 const filtros: Filtro[] = [];
 const datos: Record<string, unknown[]> = {
  cuentas: [{ id: 'cuenta-nueva', nombre: 'Cuenta STRATA', industria_id: null, dias_sin_contacto: 0, titular_id: 'usuario', respaldo_id: null, relacion_id: null }],
  coberturas: [], usuario_relaciones_visibles: [], personas: [], compromisos: [], nota_cuentas: [], usos_nota: [], vistas_razones: [],
 };
 const from = (tabla: string) => {
  const query = {
   select: () => query,
   eq: (columna: string, valor: unknown) => { filtros.push({ tabla, columna, valor }); return query; },
   in: () => query,
   neq: () => query,
   single: async () => ({ data: tabla === 'profiles' ? { organizacion_id: 'org-strata' } : null, error: null }),
   then: (resolve: (value: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data: datos[tabla] ?? [], error: null }).then(resolve),
  };
  return query;
 };
 return { sb: { from, rpc: async () => ({ error: null }) }, filtros };
}

describe('Historial de razones por organización', () => {
 it('filtra visibilidad, notas usadas y razones vistas por la empresa actual', async () => {
  const { sb, filtros } = cliente();
  await cargarRazones(sb as never, 'usuario');
  for (const tabla of ['usuario_relaciones_visibles', 'usos_nota', 'vistas_razones']) {
   expect(filtros).toContainEqual({ tabla, columna: 'perfil_id', valor: 'usuario' });
   expect(filtros).toContainEqual({ tabla, columna: 'organizacion_id', valor: 'org-strata' });
  }
 });
});
