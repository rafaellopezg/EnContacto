import { queryOptions } from '@tanstack/react-query';
import { getTablero } from './tablero.functions';
export const tableroQuery = queryOptions({ queryKey: ['tablero'], queryFn: () => getTablero() });
