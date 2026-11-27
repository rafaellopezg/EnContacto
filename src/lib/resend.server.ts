import type { Razon } from './conocimiento';
import { correoResumen } from './resumen';

export async function enviarResumen(input: { correo: string; nombre: string; razones: Razon[]; origen: string; idempotencia: string }) {
 const apiKey = process.env['RESEND_API_KEY'];
 const from = process.env['RESEND_FROM'];
 if (!apiKey || !from) throw new Error('Falta configurar Resend o el remitente.');
 const response = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, 'Idempotency-Key': input.idempotencia },
  body: JSON.stringify({ from, to: [input.correo], subject: 'En Contacto · Tus razones para contactar hoy', html: correoResumen(input.nombre, input.razones, input.origen) }),
 });
 if (!response.ok) {
  const errorBody = await response.text();
  console.error(`Resend [${response.status}]: ${errorBody}`);
  throw new Error(`Resend [${response.status}]: ${errorBody}`);
 }
 return await response.json() as { id: string };
}