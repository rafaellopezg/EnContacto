import { describe, it, expect } from 'vitest';
import { cuentaSchema, relacionSchema, personaSchema, coberturaSchema, coberturaVigente, esMiCuenta, validarImportacion, filasAGuardar, diasDesdeContacto, hoyMx, columnasCuentas, type ImportContext } from '@/lib/cuentas';
import { ordenar } from '@/lib/pantallas';
const A = '10000000-0000-4000-8000-00000000000a', B = '10000000-0000-4000-8000-00000000000b', C = '10000000-0000-4000-8000-00000000000c', IND = '20000000-0000-4000-8000-000000000001';
const base = { nombre: 'Cuenta Prueba', industria_id: IND, titular_id: A };
const ctx: ImportContext = { cuentas: [{ id: C, nombre: 'Existente SA', rfc: 'EXI010101AA1', id_erp: 'E-1' }], correosPersonas: ['ana@cliente.com'], industrias: [{ id: IND, nombre: 'Manufactura' }], giros: [{ id: B, nombre: 'Autopartes', industria_id: IND }, { id: C, nombre: 'Software', industria_id: '20000000-0000-4000-8000-000000000002' }], grupos: [], zonas: [], usuarios: [{ id: A, correo: 'titular@empresa.com' }] };
describe('Cuentas', () => {
 it('acepta Giro como texto libre opcional', () => { expect(cuentaSchema.parse({ ...base, giro: '  Consultoría y servicios especializados  ' }).giro).toBe('Consultoría y servicios especializados'); expect(cuentaSchema.parse({ ...base, giro: '' }).giro).toBeNull(); expect(cuentaSchema.parse({ ...base, giro: 'a'.repeat(500) }).giro).toHaveLength(500); expect(cuentaSchema.safeParse({ ...base, giro: 'a'.repeat(501) }).success).toBe(false); });
 it('calcula los días desde el último contacto hasta hoy en México', () => {
  const hoy = hoyMx(new Date('2026-11-29T02:00:00Z'));
  expect(hoy).toBe('2026-11-28');
  expect(diasDesdeContacto('2026-11-18', hoy)).toBe(10);
  expect(diasDesdeContacto('2026-11-28', hoy)).toBe(0);
  expect(diasDesdeContacto('2026-10-31', hoy)).toBe(28);
 });
 it('no inventa días cuando no existe último contacto', () => {
  expect(diasDesdeContacto(null, '2026-11-28')).toBeNull();
 });
 it('ordena los días numéricamente en ambos sentidos, con las cuentas sin contacto al final', () => {
  const cuentas = [{ id: 'diez', fecha: '2026-11-18' }, { id: 'dos', fecha: '2026-11-26' }, { id: 'sin', fecha: null }];
  const valor = (c: typeof cuentas[number]) => diasDesdeContacto(c.fecha, '2026-11-28');
  expect(ordenar(cuentas, { col: 'diasContacto', dir: 'asc' }, valor).map(c => c.id)).toEqual(['dos', 'diez', 'sin']);
  expect(ordenar(cuentas, { col: 'diasContacto', dir: 'desc' }, valor).map(c => c.id)).toEqual(['diez', 'dos', 'sin']);
 });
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
 it('importa un giro sin catálogo ni vínculo con industria', () => { const f = validarImportacion('cuentas', [{ nombre: 'Giro libre', industria: 'Manufactura', giro: 'Consultoría y servicios especializados', correo_titular: 'titular@empresa.com' }], ctx); expect(f[0]?.errores).toEqual([]); expect(f[0]?.registro?.['giro']).toBe('Consultoría y servicios especializados'); expect(filasAGuardar(f, false)).toHaveLength(1); });
 it('incluye y conserva los campos del domicilio al importar cuentas', () => {
  expect(columnasCuentas).toEqual(expect.arrayContaining(['calle_numero', 'colonia', 'codigo_postal']));
  const filas = validarImportacion('cuentas', [{ nombre: 'Cuenta con domicilio', industria: 'Manufactura', correo_titular: 'titular@empresa.com', calle_numero: 'Av. Constitución 2450', colonia: 'Centro', codigo_postal: '06400' }], ctx);
  expect(filas[0]?.errores).toEqual([]);
  expect(filas[0]?.registro).toMatchObject({ calle_numero: 'Av. Constitución 2450', colonia: 'Centro', codigo_postal: '06400' });
 });
 it('marca el correo duplicado y no lo guarda', () => { const filas = validarImportacion('personas', [{ nombre_cuenta: 'Existente SA', nombre: 'Ana', puesto: 'Compras', correo_laboral: 'ANA@cliente.com' }, { nombre_cuenta: 'Existente SA', nombre: 'Luis', puesto: 'TI', correo_laboral: 'luis@cliente.com' }], ctx); expect(filas[0]?.duplicado).toMatch(/correo/); expect(filasAGuardar(filas, true).map(f => f.fila)).toEqual([3]); });
 it('marca duplicados por nombre, RFC o ID del ERP', () => { const f = validarImportacion('cuentas', [{ nombre: 'existente sa', industria: 'Manufactura', correo_titular: 'titular@empresa.com' }, { nombre: 'Nueva', rfc: 'EXI010101AA1', industria: 'Manufactura', correo_titular: 'titular@empresa.com' }, { nombre: 'Otra', id_erp: 'e-1', industria: 'Manufactura', correo_titular: 'titular@empresa.com' }], ctx); expect(f.every(x => x.duplicado)).toBe(true); });
 it('conserva el giro libre aunque el usuario decida omitir un RFC inválido', () => { const f = validarImportacion('cuentas', [{ nombre: 'Nueva SA', industria: 'Manufactura', giro: 'Software', rfc: 'MAL', correo_titular: 'titular@empresa.com' }], ctx); expect(f[0]?.omitible).toBe(true); expect(filasAGuardar(f, false)).toHaveLength(0); expect(filasAGuardar(f, true)).toHaveLength(1); expect(filasAGuardar(f, true)[0]?.registro?.['giro']).toBe('Software'); expect(filasAGuardar(f, true)[0]?.registro?.['rfc']).toBeNull(); });
});

describe('Quién la conoce', () => {
 it('acepta un nombre libre sin usuario y elimina espacios exteriores', () => {
  expect(relacionSchema.parse({ persona_id: C, nombre: '  Patricia del Río  ', fuerza: 4 })).toEqual({ persona_id: C, nombre: 'Patricia del Río', fuerza: 4, archivar: false });
 });
 it('rechaza un nombre vacío o demasiado largo', () => {
  expect(relacionSchema.safeParse({ persona_id: C, nombre: '  ', fuerza: 3 }).success).toBe(false);
  expect(relacionSchema.safeParse({ persona_id: C, nombre: 'a'.repeat(161), fuerza: 3 }).success).toBe(false);
 });
});
