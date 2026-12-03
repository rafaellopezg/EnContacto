import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { convertirAudio } from './ia-audio';
import type { FuncionIa } from './ia';
const eventoSchema = z.discriminatedUnion('type', [z.object({ type: z.literal('inicio'), id: z.string() }), z.object({ type: z.literal('texto'), texto: z.string() }), z.object({ type: z.literal('fin'), id: z.string() }), z.object({ type: z.literal('error'), mensaje: z.string() })]);

export async function solicitarIa({ id, cuentaId, funcion, audio, onTexto }: { id: string; cuentaId: string; funcion: FuncionIa; audio?: Blob; onTexto: (texto: string) => void }) {
 const { data } = await supabase.auth.getSession();
 if (!data.session) throw new Error('Inicia sesión para usar IA.');
 const headers = new Headers({ Authorization: `Bearer ${data.session.access_token}` });
 let body: FormData | string;
 if (audio) { const wav = await convertirAudio(audio); const form = new FormData(); form.set('id', id); form.set('cuentaId', cuentaId); form.set('funcion', funcion); form.set('audio', wav, 'nota.wav'); body = form; }
 else { headers.set('Content-Type', 'application/json'); body = JSON.stringify({ id, cuentaId, funcion }); }
 const response = await fetch('/api/public/ia', { method: 'POST', headers, body });
 if (!response.ok) { const parsed = z.object({ error: z.string() }).safeParse(await response.json().catch(() => null)); throw new Error(parsed.success ? parsed.data.error : 'No se pudo iniciar la solicitud de IA.'); }
 if (!response.body) throw new Error('No se recibió una respuesta. Revisa el registro antes de volver a solicitarla.');
 const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '', text = '', completed = false;
 const consume = (line: string) => {
  if (!line.trim()) return;
  const event = eventoSchema.parse(JSON.parse(line));
  if (event.type === 'texto') { text += event.texto; onTexto(text); }
  if (event.type === 'fin') completed = true;
  if (event.type === 'error') throw new Error(event.mensaje);
 };
 try {
  for (;;) { const { value, done } = await reader.read(); buffer += decoder.decode(value, { stream: !done }); const lines = buffer.split('\n'); buffer = lines.pop() ?? ''; for (const line of lines) consume(line); if (done) break; }
  if (buffer) consume(buffer);
  if (!completed) throw new Error('La respuesta se interrumpió; conserva el texto y revisa el registro antes de volver a solicitarla.');
  return text;
 } finally { reader.releaseLock(); }
}