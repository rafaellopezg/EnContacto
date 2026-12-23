import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('@/lib/email-templates/send-email', () => ({ sendTemplateEmail: mocks.send }));

import { avisarCuentasAgregadas } from '@/lib/cuentas-avisos.server';

function cliente() {
 return { from: vi.fn((table: string) => ({
  select: () => ({ eq: () => ({ single: async () => ({ data: { nombre: table === 'organizaciones' ? 'Grupo Albor' : 'Mariana Solís' }, error: null }) }) }),
 })) };
}
const base = {
 organizacionId: '10000000-0000-4000-8000-000000000001',
 creadoPor: '10000000-0000-4000-8000-000000000002',
};

describe('Avisos de cuentas agregadas', () => {
 beforeEach(() => {
  mocks.send.mockReset();
  mocks.send.mockResolvedValue({ sent: true });
 });

 it('envía el alta individual al destinatario fijo con una clave derivada de la cuenta', async () => {
  const sb = cliente();
  await expect(avisarCuentasAgregadas(sb as never, {
   ...base,
   cuentas: [{ id: 'cuenta-1', nombre: 'Logística del Norte' }],
   origen: 'manual',
   claveEvento: 'cuenta-1',
  })).resolves.toBe(true);
  expect(mocks.send).toHaveBeenCalledWith('cuentas-agregadas', 'encontacto@strata.mx', expect.objectContaining({
   idempotencyKey: 'cuentas-agregadas-manual-cuenta-1',
   templateData: expect.objectContaining({ total: 1, empresa: 'Grupo Albor', registradoPor: 'Mariana Solís', nombres: ['Logística del Norte'], origen: 'manual' }),
  }));
 });

 it('resume una importación en un solo correo y limita la lista a 30 nombres', async () => {
  const cuentas = Array.from({ length: 31 }, (_, indice) => ({ id: `cuenta-${indice + 1}`, nombre: `Cuenta ${indice + 1}` }));
  await avisarCuentasAgregadas(cliente() as never, { ...base, cuentas, origen: 'importacion', claveEvento: 'cuenta-1-31-cuenta-31' });
  expect(mocks.send).toHaveBeenCalledTimes(1);
  const opciones = mocks.send.mock.calls[0]?.[2];
  expect(opciones.idempotencyKey).toBe('cuentas-agregadas-importacion-cuenta-1-31-cuenta-31');
  expect(opciones.templateData).toMatchObject({ total: 31, restantes: 1, origen: 'importacion' });
  expect(opciones.templateData.nombres).toHaveLength(30);
 });

 it('no intenta enviar un resumen sin cuentas', async () => {
  await expect(avisarCuentasAgregadas(cliente() as never, { ...base, cuentas: [], origen: 'importacion', claveEvento: 'vacio' })).resolves.toBe(false);
  expect(mocks.send).not.toHaveBeenCalled();
 });

 it('no propaga un fallo de correo que impediría conservar las cuentas', async () => {
  mocks.send.mockRejectedValue(Object.assign(new Error('Dominio pendiente'), { code: 'domain_not_verified' }));
  const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await expect(avisarCuentasAgregadas(cliente() as never, {
   ...base,
   cuentas: [{ id: 'cuenta-1', nombre: 'Cuenta conservada' }],
   origen: 'manual',
   claveEvento: 'cuenta-1',
  })).resolves.toBe(false);
  consola.mockRestore();
 });
});
