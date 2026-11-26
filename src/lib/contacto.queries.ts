import { queryOptions } from '@tanstack/react-query';
import { getIdentity, listUsers } from './contacto.functions';
export const identityQuery = queryOptions({ queryKey: ['identity'], queryFn: () => getIdentity(), staleTime: 30_000 });
export const usersQuery = queryOptions({ queryKey: ['users'], queryFn: () => listUsers() });
