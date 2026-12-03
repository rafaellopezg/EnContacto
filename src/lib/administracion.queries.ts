import { queryOptions } from '@tanstack/react-query';
import { listarCatalogosAdmin, listarAperturas } from './administracion.functions';
export const adminCatalogosQuery = queryOptions({ queryKey: ['catalogos-admin'], queryFn: () => listarCatalogosAdmin() });
export const aperturasFiltros = { pagina: 0, usuario: '', tipo: '' as '' | 'cuentas' | 'personas' | 'notas', desde: '', hasta: '', buscar: '' };
export const aperturasQuery = (f = aperturasFiltros) => queryOptions({ queryKey: ['aperturas', f], queryFn: () => listarAperturas({ data: f }), staleTime: 0 });