import { z } from 'zod';

export const notasSearchSchema = z.object({ q: z.string().optional(), tipo: z.string().optional(), industria: z.string().optional(), cuenta: z.string().optional(), validacion: z.string().optional(), riesgo: z.string().optional(), autor: z.string().optional(), desde: z.string().optional(), hasta: z.string().optional() });
export const interaccionesSearchSchema = z.object({ q: z.string().optional(), cuenta: z.string().optional(), persona: z.string().optional(), tipo: z.string().optional(), autor: z.string().optional(), desde: z.string().optional(), hasta: z.string().optional(), page: z.number().optional(), sort: z.string().optional(), dir: z.string().optional() });
export const fechaFiltro = (value?: string) => z.iso.date().safeParse(value).success ? value ?? '' : '';
export const errorRangoFechas = (desde: string, hasta: string) => desde && hasta && desde > hasta ? 'La fecha desde debe ser anterior o igual a la fecha hasta.' : '';
/** México no aplica horario de verano; el límite superior exclusivo incluye todo el último día. */
export function limitesFechasMx(desde: string, hasta: string) {
 const siguiente = hasta ? new Date(Date.parse(`${hasta}T12:00:00Z`) + 86400000).toISOString().slice(0, 10) : '';
 return { desde: desde ? `${desde}T00:00:00-06:00` : '', hasta: siguiente ? `${siguiente}T00:00:00-06:00` : '' };
}
const fecha = z.union([z.literal(''), z.iso.date()]).default('');
export const rangoFechasSchema = z.object({ desde: fecha, hasta: fecha });
export const listaInteraccionesSchema = rangoFechasSchema.extend({ q: z.string().max(200).default(''), cuenta: z.union([z.literal(''), z.guid()]).default(''), persona: z.union([z.literal(''), z.guid()]).default(''), tipo: z.enum(['', 'reunion', 'llamada', 'correo', 'visita', 'mensaje']).default(''), autor: z.union([z.literal(''), z.guid()]).default(''), page: z.number().int().min(1).max(100000).default(1), sort: z.enum(['fecha', 'folio', 'tipo', 'que_paso']).default('fecha'), dir: z.enum(['asc', 'desc']).default('desc') });
export function filtrosInteracciones(search: z.infer<typeof interaccionesSearchSchema>) {
 return listaInteraccionesSchema.parse({ q: (search.q ?? '').slice(0, 200), cuenta: z.guid().safeParse(search.cuenta).success ? search.cuenta : '', persona: z.guid().safeParse(search.persona).success ? search.persona : '', autor: z.guid().safeParse(search.autor).success ? search.autor : '', tipo: ['', 'reunion', 'llamada', 'correo', 'visita', 'mensaje'].includes(search.tipo ?? '') ? search.tipo ?? '' : '', desde: fechaFiltro(search.desde), hasta: fechaFiltro(search.hasta), page: Math.max(1, Math.min(100000, Math.floor(search.page ?? 1))), sort: ['fecha', 'folio', 'tipo', 'que_paso'].includes(search.sort ?? '') ? search.sort : 'fecha', dir: search.dir === 'asc' ? 'asc' : 'desc' });
}
