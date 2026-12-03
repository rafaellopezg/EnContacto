import { describe, expect, it } from 'vitest';
import { catalogoSchema } from '@/lib/administracion';
const base = { catalogo: 'zonas', id: null, nombre: 'Zona Centro', archivado: false, industria_id: null, aplica_a: null, orden: 0 };
describe('Mantenimiento de catálogos', () => {
 it('solo acepta los catálogos autorizados', () => { expect(catalogoSchema.safeParse(base).success).toBe(true); expect(catalogoSchema.safeParse({ ...base, catalogo: 'usuario_roles' }).success).toBe(false); });
 it('un giro requiere industria', () => { expect(catalogoSchema.safeParse({ ...base, catalogo: 'giros' }).success).toBe(false); expect(catalogoSchema.safeParse({ ...base, catalogo: 'giros', industria_id: '20000000-0000-0000-0000-000000000001' }).success).toBe(true); });
 it('las razones aplican a compra o no compra', () => { expect(catalogoSchema.safeParse({ ...base, catalogo: 'razones', aplica_a: 'compra' }).success).toBe(true); expect(catalogoSchema.safeParse({ ...base, catalogo: 'razones', aplica_a: 'no_compra' }).success).toBe(true); expect(catalogoSchema.safeParse({ ...base, catalogo: 'razones', aplica_a: 'ganada' }).success).toBe(false); });
});