import { queryOptions } from '@tanstack/react-query';
import { getCatalogos, listCuentas, getCuenta, getPersona, listCoberturas, listPersonas } from './cuentas.functions';
export const catalogosQuery = queryOptions({ queryKey: ['catalogos'], queryFn: () => getCatalogos(), staleTime: 60_000 });
export const cuentasQuery = queryOptions({ queryKey: ['cuentas'], queryFn: () => listCuentas() });
export const cuentaQuery = (id: string) => queryOptions({ queryKey: ['cuenta', id], queryFn: () => getCuenta({ data: { id } }) });
export const personaQuery = (id?: string, cuentaId?: string) => queryOptions({ queryKey: ['persona', id ?? 'nueva', cuentaId ?? ''], queryFn: () => getPersona({ data: { ...(id ? { id } : {}), ...(cuentaId ? { cuentaId } : {}) } }) });
export const coberturasQuery = queryOptions({ queryKey: ['coberturas'], queryFn: () => listCoberturas() });
export const personasQuery = queryOptions({ queryKey: ['personas'], queryFn: () => listPersonas() });
