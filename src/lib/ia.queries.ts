import { queryOptions } from '@tanstack/react-query';
import { getEstadoIa, getControlIa, listarPreparaciones, consultarPreparacion } from './ia.functions';
export const estadoIaQuery = queryOptions({ queryKey: ['ia-estado'], queryFn: () => getEstadoIa(), staleTime: 15000 });
export const controlIaQuery = queryOptions({ queryKey: ['ia-control'], queryFn: () => getControlIa({ data: {} }) });
export const preparacionesQuery = (cuentaId: string, pagina: number) => queryOptions({ queryKey: ['preparaciones-visita', cuentaId, pagina], queryFn: () => listarPreparaciones({ data: { cuentaId, pagina } }) });
export const preparacionQuery = (cuentaId: string, id: string) => queryOptions({ queryKey: ['preparacion-visita', cuentaId, id], queryFn: () => consultarPreparacion({ data: { cuentaId, id } }) });