import { describe, it, expect } from 'vitest';
import { cuentaSchema, personaSchema, coberturaSchema, coberturaVigente, esMiCuenta, validarImportacion, filasAGuardar, type ImportContext } from '@/lib/cuentas';
const A = '10000000-0000-4000-8000-00000000000a', B = '10000000-0000-4000-8000-00000000000b', C = '10000000-0000-4000-8000-00000000000c', IND = '20000000-0000-4000-8000-000000000001';
const base = { nombre: 'Cuenta Prueba', industria_id: IND, titular_id: A };
const ctx: ImportContext = { cuentas: [{ id: C, nombre: 'Existente SA', rfc: 'EXI010101AA1', id_erp: 'E-1' }], correosPersonas: ['ana@cliente.com'], industrias: [{ id: IND, nombre: 'Manufactura' }], giros: [{ id: B, nombre: 'Autopartes', industria_id: IND }, { id: C, nombre: 'Software', industria_id: '20000000-0000-4000-8000-000000000002' }], grupos: [], zonas: [], usuarios: [{ id: A, correo: 'titular@empresa.com' }] };
describe('Cuentas', () => {
 it('rechaza respaldo igual al titular', () => { expect(cuentaSchema.safeParse({ ...base, respaldo_id: A }).success).toBe(false); expect(cuentaSchema.safeParse({ ...base, respaldo_id: B }).success).toBe(true); });
 it('valida RFC SAT de 12 o 13 caracteres y lo pasa a mayúsculas', () => { expect(cuentaSchema.safeParse({ ...base, rfc: 'ABC12345' }).success).toBe(false); const r = cuentaSchema.parse({ ...base, rfc: 'abc010101ab1' }); expect(r.rfc).toBe('ABC010101AB1'); expect(cuentaSchema.safeParse({ ...base, rfc: 'ABCD010101AB1' }).success).toBe(true); });
 it('exige nombre, industria y titular; días sin contacto por defecto 30', () => { expect(cuentaSchema.safeParse({ nombre: 'X Y' }).success).toBe(false); expect(cuentaSchema.parse(base).dias_sin_contacto).toBe(30); });
});
describe('Personas', () => {
 it('exige nombre, cuenta y puesto; correo con formato válido', () => { expect(personaSchema.safeParse({ cuenta_id: C, nombre: 'Ana' }).success).toBe(false); expect(personaSchema.safeParse({ cuenta_id: C, nombre: 'Ana', puesto: 'Directora', correo_laboral: 'no-es-correo' }).success).toBe(false); expect(personaSchema.safeParse({ cuenta_id: C, nombre: 'Ana', puesto: 'Directora', correo_laboral: 'ana@x.com' }).success).toBe(true); });
});
describe('Coberturas', () => {
 const co = { ausente_id: A, cubre_id: B, fecha_inicio: '2026-11-01', fecha_fin: '2026-11-15' };
 it('del 1 al 15 da permiso el 5 y ya no el 16', () => { expect(coberturaVigente(co, '2026-11-05')).toBe(true); expect(coberturaVigente(co, '2026-11-16')).toBe(false); expect(esMiCuenta({ titular_id: A, respaldo_id: null }, B, [co], '2026-11-05')).toBe(true); expect(esMiCuenta({ titular_id: A, respaldo_id: null }, B, [co], '2026-11-16')).toBe(false); });
 it('fin no anterior al inicio y quien cubre distinto del ausente', () => { expect(coberturaSchema.safeParse({ ...co, fecha_fin: '2026-10-31' }).success).toBe(false); expect(coberturaSchema.safeParse({ ...co, cubre_id: A }).success).toBe(false); });
});
describe('Importación', () => {
 it('marca el correo duplicado y no lo guarda', () => { const filas = validarImportacion('personas', [{ nombre_cuenta: 'Existente SA', nombre: 'Ana', puesto: 'Compras', correo_laboral: 'ANA@cliente.com' }, { nombre_cuenta: 'Existente SA', nombre: 'Luis', puesto: 'TI', correo_laboral: 'luis@cliente.com' }], ctx); expect(filas[0]?.duplicado).toMatch(/correo/); expect(filasAGuardar(filas, true).map(f => f.fila)).toEqual([3]); });
 it('marca duplicados por nombre, RFC o ID del ERP', () => { const f = validarImportacion('cuentas', [{ nombre: 'existente sa', industria: 'Manufactura', correo_titular: 'titular@empresa.com' }, { nombre: 'Nueva', rfc: 'EXI010101AA1', industria: 'Manufactura', correo_titular: 'titular@empresa.com' }, { nombre: 'Otra', id_erp: 'e-1', industria: 'Manufactura', correo_titular: 'titular@empresa.com' }], ctx); expect(f.every(x => x.duplicado)).toBe(true); });
 it('giro de otra industria y RFC inválido solo se guardan si el usuario decide omitirlos', () => { const f = validarImportacion('cuentas', [{ nombre: 'Nueva SA', industria: 'Manufactura', giro: 'Software', rfc: 'MAL', correo_titular: 'titular@empresa.com' }], ctx); expect(f[0]?.omitible).toBe(true); expect(filasAGuardar(f, false)).toHaveLength(0); expect(filasAGuardar(f, true)).toHaveLength(1); expect(filasAGuardar(f, true)[0]?.registro?.['giro_id']).toBeNull(); expect(filasAGuardar(f, true)[0]?.registro?.['rfc']).toBeNull(); });
});
