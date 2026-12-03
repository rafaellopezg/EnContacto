import { queryOptions } from '@tanstack/react-query';
import { getEstadoIa, getControlIa } from './ia.functions';
export const estadoIaQuery = queryOptions({ queryKey: ['ia-estado'], queryFn: () => getEstadoIa(), staleTime: 15000 });
export const controlIaQuery = queryOptions({ queryKey: ['ia-control'], queryFn: () => getControlIa({ data: {} }) });