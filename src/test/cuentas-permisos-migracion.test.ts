import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(resolve(process.cwd(), 'drizzle/migrations/0043_fix_account_insert_visibility.sql'), 'utf8');
const funcion = sql.match(/CREATE OR REPLACE FUNCTION public\.puede_escribir[\s\S]*?END \$\$;/)?.[0] ?? '';

describe('Alta de cuentas con relaciones visibles', () => {
 it('no consulta la cuenta nueva antes de guardarla y conserva la validación de relación', () => {
  expect(funcion).toContain("IF c IS NOT NULL AND NOT (_tabla='cuentas' AND _inserta) AND NOT public.puede_ver_cuenta(c) THEN RETURN false; END IF;");
  expect(funcion).toContain("IF _tabla='cuentas' AND NOT public.puede_ver_relacion");
 });
});
