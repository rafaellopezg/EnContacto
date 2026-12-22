import { z } from 'zod';
export const roles = ['administrador', 'director', 'analista', 'ejecutivo'] as const;
export type Role = typeof roles[number];
export const roleLabels: Record<Role, string> = { administrador: 'Administrador', director: 'Director', analista: 'Analista', ejecutivo: 'Ejecutivo' };
export const inviteSchema = z.object({ nombre: z.string().trim().min(2, 'Escribe el nombre completo').max(120), correo: z.email('Escribe un correo válido').max(254), roles: z.array(z.enum(roles)).min(1, 'Selecciona al menos un rol'), origen: z.url() });
export const manageSchema = z.object({ id: z.guid(), roles: z.array(z.enum(roles)).min(1), activo: z.boolean(), reasignaciones: z.record(z.guid(), z.guid()), relaciones: z.array(z.guid()).min(1, 'Selecciona al menos una relación o Todos').nullable() });
export function restringePorRelacion(userRoles: readonly Role[]) {
 return userRoles.some(r => r === 'ejecutivo' || r === 'analista') && !userRoles.some(r => r === 'administrador' || r === 'director');
}
export function filtrarPorRelacionesVisibles<T extends { relacion_id: string | null }>(cuentas: T[], userRoles: readonly Role[], seleccion: readonly string[]) {
 if (!restringePorRelacion(userRoles) || !seleccion.length) return cuentas;
 const permitidas = new Set(seleccion);
 return cuentas.filter(c => c.relacion_id !== null && permitidas.has(c.relacion_id));
}
export function filtrarNotasVinculadas<T extends { id: string }>(notas: T[], cuentasVisibles: readonly string[], vinculosCuentas: readonly { nota_id: string; cuenta_id: string }[], vinculosPersonas: readonly { nota_id: string; cuenta_id: string }[]) {
 const visibles = new Set(cuentasVisibles);
 const ocultas = new Set([...vinculosCuentas, ...vinculosPersonas].filter(v => !visibles.has(v.cuenta_id)).map(v => v.nota_id));
 return notas.filter(n => !ocultas.has(n.id));
}
export const profileSchema = z.object({ nombre: z.string().trim().min(2).max(120), recibe_resumen_diario: z.boolean() });
export function visibleSections(userRoles: readonly Role[]) {
 return { administracion: userRoles.some(r => r === 'administrador' || r === 'director'), usuarios: userRoles.includes('administrador'), cuentas: userRoles.length > 0, notas: userRoles.length > 0, tablero: userRoles.some(r => r === 'administrador' || r === 'director') };
}
export function formatDate(value: string | Date) { return new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Mexico_City' }).format(new Date(value)); }
export function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map(n => n[0] ?? '').join('').toUpperCase(); }
export function pageHead(title: string, description: string) { return { meta: [{ title: `${title} | En Contacto` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} | En Contacto` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }; }
