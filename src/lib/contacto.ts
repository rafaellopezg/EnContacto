import { z } from 'zod';
export const roles = ['administrador', 'director', 'analista', 'ejecutivo'] as const;
export type Role = typeof roles[number];
export const roleLabels: Record<Role, string> = { administrador: 'Administrador', director: 'Director', analista: 'Analista', ejecutivo: 'Ejecutivo' };
export const inviteSchema = z.object({ nombre: z.string().trim().min(2, 'Escribe el nombre completo').max(120), correo: z.email('Escribe un correo válido').max(254), roles: z.array(z.enum(roles)).min(1, 'Selecciona al menos un rol'), origen: z.url() });
export const manageSchema = z.object({ id: z.uuid(), roles: z.array(z.enum(roles)).min(1), activo: z.boolean(), reasignaciones: z.record(z.uuid(), z.uuid()) });
export const profileSchema = z.object({ nombre: z.string().trim().min(2).max(120), recibe_resumen_diario: z.boolean() });
export function visibleSections(userRoles: readonly Role[]) {
 return { administracion: userRoles.some(r => r === 'administrador' || r === 'director'), usuarios: userRoles.includes('administrador'), cuentas: userRoles.length > 0, notas: userRoles.length > 0, tablero: userRoles.some(r => r === 'administrador' || r === 'director' || r === 'analista') };
}
export function formatDate(value: string | Date) { return new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Mexico_City' }).format(new Date(value)); }
export function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map(n => n[0] ?? '').join('').toUpperCase(); }
export function pageHead(title: string, description: string) { return { meta: [{ title: `${title} | Contacto` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} | Contacto` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }; }
