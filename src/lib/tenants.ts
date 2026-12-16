import { z } from 'zod';

export const tenantBaseSchema = z.object({
 nombre: z.string().trim().min(2, 'Escribe el nombre de la organización').max(120),
 sector: z.string().trim().max(120),
 fechaFinPrueba: z.iso.date().nullable(),
});

export const crearTenantSchema = z.object({
 nombre: z.string().trim().min(2, 'Escribe el nombre de la organización').max(120),
 sector: z.string().trim().max(120),
 fechaFinPrueba: z.iso.date('Elige una fecha de fin válida'),
 responsableNombre: z.string().trim().min(2, 'Escribe el nombre del responsable').max(120),
 responsableCorreo: z.email('Escribe un correo válido').max(254),
 origen: z.url(),
});

export const actualizarTenantSchema = tenantBaseSchema.extend({
 id: z.guid(),
 estado: z.enum(['activa', 'inactiva']),
 responsableNombre: z.string().trim().min(2, 'Escribe el nombre del administrador').max(120),
 responsableCorreo: z.email('Escribe un correo válido').max(254).transform(value => value.toLowerCase()),
 responsableCorreoAnterior: z.email(),
});

export const invitacionTenantSchema = z.object({ id: z.guid(), origen: z.url() });

export type EstadoTenant = 'activa' | 'inactiva' | 'vencida';
export function estadoTenant(estado: string, fechaFinPrueba: string | null, hoy: string): EstadoTenant {
 if (estado !== 'activa') return 'inactiva';
 if (fechaFinPrueba && fechaFinPrueba < hoy) return 'vencida';
 return 'activa';
}
