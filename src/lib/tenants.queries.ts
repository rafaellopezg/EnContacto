import { queryOptions } from '@tanstack/react-query';
import { listTenants } from './tenants.functions';

export const tenantsQuery = queryOptions({ queryKey: ['tenants'], queryFn: () => listTenants() });
