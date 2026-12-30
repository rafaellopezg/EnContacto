import { describe, expect, it } from 'vitest';
import { aperturaFiltroSchema, aperturasFiltros, csvAperturas, catalogoSchema, catalogosGenerales } from '@/lib/administracion';
const base = { catalogo: 'zonas', id: null, nombre: 'Zona Centro', archivado: false, industria_id: null, aplica_a: null, orden: 0 };
describe('Mantenimiento de catálogos', () => {
 it('permite mantener los tres cuestionarios de forma independiente', () => {
  for (const catalogo of ['preguntas', 'preguntas_proveedor', 'preguntas_persona']) {
   expect(catalogosGenerales).toContain(catalogo);
   expect(catalogoSchema.safeParse({ ...base, catalogo, nombre: 'Pregunta del cuestionario', orden: 2 }).success).toBe(true);
  }
  expect(catalogoSchema.safeParse({ ...base, catalogo: 'preguntas_ajenas' }).success).toBe(false);
 });
 it('mantiene Grupos fuera de los catálogos generales sin bloquear su guardado', () => { expect(catalogosGenerales).not.toContain('grupos'); expect(catalogoSchema.safeParse({ ...base, catalogo: 'grupos', nombre: 'Grupo Norte' }).success).toBe(true); });
 it('solo acepta los catálogos autorizados', () => { expect(catalogoSchema.safeParse(base).success).toBe(true); expect(catalogoSchema.safeParse({ ...base, catalogo: 'usuario_roles' }).success).toBe(false); });
 it('un giro requiere industria', () => { expect(catalogoSchema.safeParse({ ...base, catalogo: 'giros' }).success).toBe(false); expect(catalogoSchema.safeParse({ ...base, catalogo: 'giros', industria_id: '20000000-0000-0000-0000-000000000001' }).success).toBe(true); });
 it('las razones aplican a compra o no compra', () => { expect(catalogoSchema.safeParse({ ...base, catalogo: 'razones', aplica_a: 'compra' }).success).toBe(true); expect(catalogoSchema.safeParse({ ...base, catalogo: 'razones', aplica_a: 'no_compra' }).success).toBe(true); expect(catalogoSchema.safeParse({ ...base, catalogo: 'razones', aplica_a: 'ganada' }).success).toBe(false); });
});
describe('Exportación y orden del registro de aperturas', () => {
 const filtro = { ...aperturasFiltros };
 it('solo ordena por las cuatro columnas visibles', () => {
  expect(aperturaFiltroSchema.safeParse({ ...filtro, orden: { col: 'nombre', dir: 'asc' } }).success).toBe(true);
  expect(aperturaFiltroSchema.safeParse({ ...filtro, orden: { col: 'fecha', dir: 'desc' } }).success).toBe(true);
  expect(aperturaFiltroSchema.safeParse({ ...filtro, orden: { col: 'password', dir: 'asc' } }).success).toBe(false);
  expect(aperturaFiltroSchema.safeParse({ ...filtro, orden: { col: 'fecha', dir: 'arriba' } }).success).toBe(false);
 });
 it('el CSV escribe cabecera y escapa comas y comillas', () => {
  const [cab, fila] = csvAperturas([{ fecha: '03/12/2026 · 14:26:00', usuario: 'Ana "La Jefa" Pérez', tipo: 'Cuenta', nombre: 'Industrias, S.A.' }]).replace(/^\uFEFF/, '').split('\r\n');
  expect(cab).toBe('"Fecha y hora","Usuario","Tipo de ficha","Nombre de la ficha"');
  expect(fila).toBe('"03/12/2026 · 14:26:00","Ana ""La Jefa"" Pérez","Cuenta","Industrias, S.A."');
 });
 it.each(['=HYPERLINK("https://example.com")', '+1+1', '-1+1', '@SUM(1)', '  =1+1', '\t=1+1', '\n=1+1'])('neutraliza fórmulas en los valores exportados: %s', valor => {
  const csv = csvAperturas([{ fecha: '21/12/2026', usuario: valor, tipo: 'Persona', nombre: valor }]);
  expect(csv).toContain(`"'${valor.replace(/"/g, '""')}"`);
 });
 it('termina cada archivo con un salto de línea y BOM para Excel', () => {
  const csv = csvAperturas([]);
  expect(csv.startsWith('\uFEFF')).toBe(true);
  expect(csv.endsWith('\r\n')).toBe(true);
 });
});