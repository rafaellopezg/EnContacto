import { describe, expect, it } from 'vitest';
import { limitesFechasMx, errorRangoFechas, fechaFiltro, filtrosInteracciones } from '@/lib/listas-conocimiento';
describe('Rangos de fechas de notas e interacciones', () => {
 it('incluye todo el día desde y hasta en México', () => {
  const rango = limitesFechasMx('2026-12-17', '2026-12-17');
  expect(rango).toEqual({ desde: '2026-12-17T00:00:00-06:00', hasta: '2026-12-18T00:00:00-06:00' });
  const inicio = Date.parse(rango.desde), fin = Date.parse(rango.hasta);
  expect(Date.parse('2026-12-17T05:59:59Z') >= inicio).toBe(false);
  expect(Date.parse('2026-12-17T06:00:00Z') >= inicio).toBe(true);
  expect(Date.parse('2026-12-18T05:59:59Z') < fin).toBe(true);
  expect(Date.parse('2026-12-18T06:00:00Z') < fin).toBe(false);
 });
 it('permite límites abiertos y cruza el cambio de año', () => {
  expect(limitesFechasMx('', '')).toEqual({ desde: '', hasta: '' });
  expect(limitesFechasMx('', '2026-12-31').hasta).toBe('2027-01-01T00:00:00-06:00');
  expect(limitesFechasMx('2026-12-17', '').hasta).toBe('');
 });
 it('avisa cuando el rango está invertido sin rechazar el mismo día', () => {
  expect(errorRangoFechas('2026-12-18', '2026-12-17')).toBeTruthy();
  expect(errorRangoFechas('2026-12-17', '2026-12-17')).toBe('');
 });
 it('descarta fechas imposibles y normaliza parámetros de la lista', () => {
  expect(fechaFiltro('2026-02-30')).toBe('');
  expect(filtrosInteracciones({ sort: 'arbitrario', page: -1, desde: 'incorrecta' })).toMatchObject({ sort: 'fecha', page: 1, desde: '' });
 });
});
