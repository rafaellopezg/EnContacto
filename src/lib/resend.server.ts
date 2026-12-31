import * as React from 'react';
import { render } from '@react-email/render';
import type { Razon } from './conocimiento';
import { correoResumen } from './resumen';
import { InviteEmail } from './email-templates/invite';

async function enviarCorreo(input: { correo: string; asunto: string; html: string; idempotencia: string }) {
 const apiKey = process.env['RESEND_API_KEY'];
 const from = process.env['RESEND_FROM'];
 if (!apiKey || !from) throw new Error('Falta configurar Resend o el remitente.');
 const response = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, 'Idempotency-Key': input.idempotencia },
  body: JSON.stringify({ from, to: [input.correo], subject: input.asunto, html: input.html }),
 });
 if (!response.ok) {
  const errorBody = await response.text();
  console.error(`Resend [${response.status}]: ${errorBody}`);
  throw new Error(`Resend [${response.status}]: ${errorBody}`);
 }
 return await response.json() as { id: string };
}

export async function enviarResumen(input: { correo: string; nombre: string; razones: Razon[]; idempotencia: string }) {
 return enviarCorreo({
  correo: input.correo,
  asunto: 'En Contacto · Tus razones para contactar hoy',
  html: correoResumen(input.nombre, input.razones),
  idempotencia: input.idempotencia,
 });
}

export async function enviarInvitacion(input: { correo: string; origen: string; enlace: string; idempotencia: string }) {
 const html = await render(React.createElement(InviteEmail, {
  siteName: 'En Contacto',
  siteUrl: input.origen,
  confirmationUrl: input.enlace,
 }));
 return enviarCorreo({
  correo: input.correo,
  asunto: 'En Contacto · Invitación para acceder',
  html,
  idempotencia: input.idempotencia,
 });
}
