import { z } from 'zod';

export const guardarPreparacionSchema = z.object({
 id: z.guid(), cuentaId: z.guid(), contenido: z.string().max(100000).refine(t => t.trim().length > 0, 'La preparación está vacía.'),
});
export function fechaPreparacion(fecha: string) {
 const date = new Date(fecha);
 return {
  fecha: new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date),
  hora: new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(date),
 };
}