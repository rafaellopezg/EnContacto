// Número único por pantalla para documentación. No reutilizar números retirados.
export const pantallas: Record<string, string> = {
 '/auth': 'P-01', '/invitacion': 'P-02', '/reset-password': 'P-03', '/privacidad': 'P-04',
 '/_authenticated/inicio': 'P-10', '/_authenticated/grupos': 'P-15', '/_authenticated/cuentas/': 'P-20', '/_authenticated/cuentas/nueva': 'P-21', '/_authenticated/cuentas/$cuentaId': 'P-22', '/_authenticated/cuentas/$cuentaId_/editar': 'P-23', '/_authenticated/importar': 'P-24',
 '/_authenticated/personas/': 'P-30', '/_authenticated/personas/nueva': 'P-31', '/_authenticated/personas/$personaId': 'P-32', '/_authenticated/personas/$personaId_/editar': 'P-33', '/_authenticated/compromisos': 'P-35',
 '/_authenticated/interacciones': 'P-36', '/_authenticated/notas': 'P-40', '/_authenticated/uso-notas': 'P-41', '/_authenticated/tablero': 'P-50',
 '/_authenticated/administracion': 'P-60', '/_authenticated/coberturas': 'P-61', '/_authenticated/usuarios': 'P-62', '/_authenticated/mi-perfil': 'P-70', '/_authenticated/tenants': 'P-80',
 '/_authenticated/catalogos': 'P-63', '/_authenticated/aperturas': 'P-64', '/_authenticated/control-ia': 'P-65',
};
export type Orden = { col: string; dir: 'asc' | 'desc' } | null;
export function ordenar<T>(rows: T[], orden: Orden, valor: (r: T, col: string) => string | number | null | undefined): T[] {
 if (!orden) return rows;
 const f = orden.dir === 'asc' ? 1 : -1;
 return [...rows].sort((a, b) => { const x = valor(a, orden.col), y = valor(b, orden.col); if (x == null || x === '') return 1; if (y == null || y === '') return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es-MX', { sensitivity: 'base' })) * f; });
}
export const siguienteOrden = (o: Orden, col: string): Orden => o?.col !== col ? { col, dir: 'asc' } : o.dir === 'asc' ? { col, dir: 'desc' } : null;
