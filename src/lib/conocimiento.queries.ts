import { queryOptions } from '@tanstack/react-query';
import { getRazones, getContextoInteraccion, getConocimientoCuenta, listNotas, getUsoNotas, listAdjuntos, listCompromisos } from './conocimiento.functions';
export const razonesQuery = queryOptions({ queryKey: ['razones'], queryFn: () => getRazones() });
export const contextoInteraccionQuery = (cuentaId: string) => queryOptions({ queryKey: ['contexto-interaccion', cuentaId], queryFn: () => getContextoInteraccion({ data: { cuentaId } }) });
export const conocimientoQuery = (cuentaId: string) => queryOptions({ queryKey: ['conocimiento', cuentaId], queryFn: () => getConocimientoCuenta({ data: { cuentaId } }) });
export const notasQuery = queryOptions({ queryKey: ['notas'], queryFn: () => listNotas() });
export const usoNotasQuery = queryOptions({ queryKey: ['uso-notas'], queryFn: () => getUsoNotas() });
export const adjuntosQuery = (tipo: 'cuentas' | 'personas' | 'notas' | 'interacciones', id: string) => queryOptions({ queryKey: ['adjuntos', tipo, id], queryFn: () => listAdjuntos({ data: { tipo, id } }) });
export const compromisosQuery = queryOptions({ queryKey: ['compromisos'], queryFn: () => listCompromisos() });
