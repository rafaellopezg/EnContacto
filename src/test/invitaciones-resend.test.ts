import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { enviarInvitacionResend } from '@/lib/invitaciones.server';

const correo = 'usuario@strata.mx';
const origen = 'https://en-contacto.com';
const enlace = 'https://auth.example/verify?token=seguro&type=invite';
const apiKeyAnterior = process.env['RESEND_API_KEY'];
const remitenteAnterior = process.env['RESEND_FROM'];

function prepararAdmin(actionLink: string | null) {
 const generateLink = vi.fn().mockResolvedValue({ data: actionLink ? { properties: { action_link: actionLink } } : null, error: null });
 const admin = { auth: { admin: { generateLink } } } as unknown as SupabaseClient<Database>;
 return { admin, generateLink };
}

function prepararEnvio() {
 process.env['RESEND_API_KEY'] = 'clave-de-prueba';
 process.env['RESEND_FROM'] = 'En Contacto <encontacto@strata.mx>';
 const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'correo-1' }) });
 vi.stubGlobal('fetch', fetchMock);
 return fetchMock;
}

afterEach(() => {
 vi.unstubAllGlobals();
 vi.clearAllMocks();
 if (apiKeyAnterior === undefined) delete process.env['RESEND_API_KEY'];
 else process.env['RESEND_API_KEY'] = apiKeyAnterior;
 if (remitenteAnterior === undefined) delete process.env['RESEND_FROM'];
 else process.env['RESEND_FROM'] = remitenteAnterior;
});

describe('Invitaciones enviadas por Resend', () => {
 it('genera el enlace de invitación y envía el correo en español', async () => {
  const { admin, generateLink } = prepararAdmin(enlace);
  const fetchMock = prepararEnvio();
  await enviarInvitacionResend({ admin, correo, origen, tipo: 'invite', idempotencia: 'invitacion-1' });
  expect(generateLink).toHaveBeenCalledWith({ type: 'invite', email: correo, options: { redirectTo: `${origen}/invitacion` } });
  expect(fetchMock).toHaveBeenCalledOnce();
  const request = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
  const body = JSON.parse(String(request?.body)) as { to: string[]; subject: string; html: string; from: string };
  expect(body.to).toEqual([correo]);
  expect(body.from).toBe('En Contacto <encontacto@strata.mx>');
  expect(body.subject).toBe('En Contacto · Invitación para acceder');
  expect(body.html).toContain('Aceptar invitación');
  expect(body.html).toContain(enlace.replaceAll('&', '&amp;'));
  expect(request?.headers).toMatchObject({ 'Idempotency-Key': 'invitacion-1' });
 });

 it('usa un enlace de recuperación para reenviar a un responsable sin contraseña', async () => {
  const { admin, generateLink } = prepararAdmin(enlace);
  prepararEnvio();
  await enviarInvitacionResend({ admin, correo, origen, tipo: 'recovery', idempotencia: 'invitacion-2' });
  expect(generateLink).toHaveBeenCalledWith({ type: 'recovery', email: correo, options: { redirectTo: `${origen}/invitacion` } });
 });

 it('no envía correo cuando no se puede generar el enlace', async () => {
  const { admin } = prepararAdmin(null);
  const fetchMock = prepararEnvio();
  await expect(enviarInvitacionResend({ admin, correo, origen, tipo: 'invite', idempotencia: 'invitacion-3' })).rejects.toThrow('No se pudo preparar el enlace de invitación.');
  expect(fetchMock).not.toHaveBeenCalled();
 });

 it('no expone el detalle del proveedor cuando el envío falla', async () => {
  const { admin } = prepararAdmin(enlace);
  process.env['RESEND_API_KEY'] = 'clave-de-prueba';
  process.env['RESEND_FROM'] = 'En Contacto <encontacto@strata.mx>';
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403, text: async () => 'detalle privado' }));
  await expect(enviarInvitacionResend({ admin, correo, origen, tipo: 'invite', idempotencia: 'invitacion-4' })).rejects.toThrow('No se pudo enviar la invitación por correo.');
 });
});
