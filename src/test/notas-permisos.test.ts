import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { puedeEditarNota } from '@/lib/conocimiento';

const cuentas = [
 { id: 'propia', titular_id: 'titular', respaldo_id: 'respaldo' },
 { id: 'ajena', titular_id: 'otro', respaldo_id: null },
];
const personas = [{ id: 'persona-propia', cuenta_id: 'propia' }, { id: 'persona-ajena', cuenta_id: 'ajena' }];
const ejecutivo = new Set(['ejecutivo']);

describe('Edición de notas por titular o respaldo', () => {
 it('permite al titular y al respaldo editar una nota de su cuenta', () => {
  const nota = { cuentas: ['propia'], personas: [] };
  expect(puedeEditarNota(ejecutivo, 'titular', nota, cuentas, personas)).toBe(true);
  expect(puedeEditarNota(ejecutivo, 'respaldo', nota, cuentas, personas)).toBe(true);
 });
 it('permite editar cuando la nota está ligada a una persona de la cuenta', () => {
  expect(puedeEditarNota(ejecutivo, 'respaldo', { cuentas: [], personas: ['persona-propia'] }, cuentas, personas)).toBe(true);
 });
 it('no abre la edición a otro ejecutivo ni por una nota solo de industria', () => {
  expect(puedeEditarNota(ejecutivo, 'otro', { cuentas: ['propia'], personas: [] }, cuentas, personas)).toBe(false);
  expect(puedeEditarNota(ejecutivo, 'titular', { cuentas: [], personas: [] }, cuentas, personas)).toBe(false);
  expect(puedeEditarNota(ejecutivo, 'cobertura', { cuentas: ['propia'], personas: [] }, cuentas, personas)).toBe(false);
 });
 it('conserva la edición general de analistas, directores y administradores', () => {
  for (const rol of ['analista', 'director', 'administrador']) {
   expect(puedeEditarNota(new Set([rol]), 'cualquiera', { cuentas: [], personas: [] }, cuentas, personas)).toBe(true);
  }
 });
 it('la migración exige titular o respaldo y concentra el guardado en una función protegida', () => {
  const sql = readFileSync(resolve(process.cwd(), 'drizzle/migrations/0044_edicion_notas_ejecutivo.sql'), 'utf8');
  expect(sql).toContain('CREATE OR REPLACE FUNCTION public.puede_editar_nota');
  expect(sql).toContain('auth.uid() IN (c.titular_id,c.respaldo_id)');
  expect(sql).toContain('CREATE OR REPLACE FUNCTION public.editar_nota');
  const correccion = readFileSync(resolve(process.cwd(), 'drizzle/migrations/0045_corregir_edicion_nota.sql'), 'utf8');
  expect(correccion).toContain('nota_uuid uuid');
  expect(correccion).toContain('WHERE notas.id=nota_uuid');
  expect(correccion).not.toContain('WHERE id=id');
 });
});
