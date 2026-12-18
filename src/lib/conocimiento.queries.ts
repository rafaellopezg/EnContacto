import { z } from 'zod';
import { listaInteraccionesSchema } from './listas-conocimiento';
import { queryOptions } from '@tanstack/react-query';
import { getRazones, getContextoInteraccion, getConocimientoCuenta, listNotas, getUsoNotas, listAdjuntos, listCompromisos, listInteracciones } from './conocimiento.functions';
export const razonesQuery = queryOptions({ queryKey: ['razones'], queryFn: () => getRazones() });
export const contextoInteraccionQuery = (cuentaId: string) => queryOptions({ queryKey: ['contexto-interaccion', cuentaId], queryFn: () => getContextoInteraccion({ data: { cuentaId } }) });
export const conocimientoQuery = (cuentaId: string) => queryOptions({ queryKey: ['conocimiento', cuentaId], queryFn: () => getConocimientoCuenta({ data: { cuentaId } }) });
export const notasQuery = queryOptions({ queryKey: ['notas'], queryFn: () => listNotas({ data: {} }) });
export const usoNotasQuery = queryOptions({ queryKey: ['uso-notas'], queryFn: () => getUsoNotas() });
export const adjuntosQuery = (tipo: 'cuentas' | 'personas' | 'notas' | 'interacciones', id: string) => queryOptions({ queryKey: ['adjuntos', tipo, id], queryFn: () => listAdjuntos({ data: { tipo, id } }) });
export const compromisosQuery = queryOptions({ queryKey: ['compromisos'], queryFn: () => listCompromisos() });

export const notasRangoQuery = (desde: string, hasta: string) => queryOptions({ queryKey: ['notas', { desde, hasta }], queryFn: () => listNotas({ data: { desde, hasta } }) });
export const interaccionesQuery = (data: z.infer<typeof listaInteraccionesSchema>) => queryOptions({ queryKey: ['interacciones', data], queryFn: () => listInteracciones({ data }) });
