import { queryOptions } from '@tanstack/react-query';
import { listarCatalogosAdmin, listarAperturas } from './administracion.functions';
import { aperturasFiltros, type AperturaFiltro } from './administracion';
export { aperturasFiltros } from './administracion';
export const adminCatalogosQuery = queryOptions({ queryKey: ['catalogos-admin'], queryFn: () => listarCatalogosAdmin() });
export const aperturasQuery = (f = aperturasFiltros) => queryOptions({ queryKey: ['aperturas', f], queryFn: () => listarAperturas({ data: f }), staleTime: 0 });
// Exportación: todas las filas de los filtros activos (tope de 5,000), no solo la página visible.
export const aperturasExportQuery = (f: AperturaFiltro) => queryOptions({ queryKey: ['aperturas-export', f], queryFn: () => listarAperturas({ data: { ...f, pagina: 0, exportar: true } }), staleTime: 0 });
