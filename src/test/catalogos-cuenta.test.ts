import { describe, expect, it } from 'vitest';
import { opcionesCatalogo, relacionPredeterminada } from '@/lib/catalogos-cuenta';
import { catalogoSchema } from '@/lib/administracion';
import { validarImportacion, type ImportContext } from '@/lib/cuentas';

describe('Relación y etapa como catálogos', () => {
 const registros = [{ id: 'cliente', clave: 'cliente', archivado: false }, { id: 'proveedor', clave: 'proveedor', archivado: false }, { id: 'otros', clave: 'otros', archivado: true }];
 it('Cliente es la relación predeterminada, aunque no sea el primer registro', () => {
  expect(relacionPredeterminada([...registros].reverse())).toBe('cliente');
 });
 it('no permite asignar nuevos valores archivados', () => {
  expect(opcionesCatalogo(registros, null).map(r => r.id)).toEqual(['cliente', 'proveedor']);
 });
 it('conserva el valor archivado que la cuenta ya usa', () => {
  expect(opcionesCatalogo(registros, 'otros').map(r => r.id)).toEqual(['cliente', 'proveedor', 'otros']);
 });
 it('no elige Cliente si está archivado', () => {
  expect(relacionPredeterminada([{ id: 'cliente', clave: 'cliente', archivado: true }])).toBe('');
 });
 it.each(['relaciones_cuenta', 'etapas_relacion'])('permite mantenimiento de %s', catalogo => {
  expect(catalogoSchema.parse({ catalogo, id: null, nombre: 'Nuevo valor', archivado: false, industria_id: null, aplica_a: null, orden: 0 }).catalogo).toBe(catalogo);
 });
 const id = '20000000-0000-0000-0000-000000000001';
 const contexto: ImportContext = { cuentas: [], correosPersonas: [], industrias: [{ id, nombre: 'Servicios' }], giros: [], grupos: [], zonas: [], usuarios: [{ id, correo: 'admin@empresa.com' }], etapas: [{ id, nombre: 'En desarrollo' }] };
 it('importa la etapa del catálogo sin distinguir mayúsculas y espacios', () => {
  const fila = validarImportacion('cuentas', [{ nombre: 'Nueva cuenta', industria: 'Servicios', correo_titular: 'admin@empresa.com', etapa: '  EN DESARROLLO ' }], contexto)[0];
  expect(fila?.errores).toEqual([]);
  expect(fila?.registro?.['etapa_relacion']).toBe('En desarrollo');
 });
 it('rechaza en la vista previa una etapa que no pertenece al catálogo activo', () => {
  const fila = validarImportacion('cuentas', [{ nombre: 'Nueva cuenta', industria: 'Servicios', correo_titular: 'admin@empresa.com', etapa: 'Inexistente' }], contexto)[0];
  expect(fila?.errores).toContain('La etapa "Inexistente" no existe o está archivada; agrégala en Catálogos');
 });
});