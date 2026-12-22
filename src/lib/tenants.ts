import { z } from 'zod';

const subdominiosReservados = new Set(['www', 'api', 'mail', 'smtp', 'imap', 'pop', 'ftp', 'localhost']);

export const subdominioTenantSchema = z.preprocess(
 value => typeof value === 'string' ? value.trim().toLowerCase() || null : value ?? null,
 z.string()
  .max(63, 'El subdominio no puede tener más de 63 caracteres')
  .regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/, 'Usa solo letras, números y guiones; no empieces ni termines con guion')
  .refine(value => !subdominiosReservados.has(value), 'Ese subdominio está reservado')
  .nullable(),
);

export function urlAccesoTenant(subdominio: string | null): string | null {
 const parsed = subdominioTenantSchema.safeParse(subdominio);
 return parsed.success && parsed.data ? `https://${parsed.data}.en-contacto.com` : null;
}

export const tenantBaseSchema = z.object({
 nombre: z.string().trim().min(2, 'Escribe el nombre de la organización').max(120),
 sector: z.string().trim().max(120),
 subdominio: subdominioTenantSchema,
 fechaFinPrueba: z.iso.date().nullable(),
});

export const crearTenantSchema = z.object({
 nombre: z.string().trim().min(2, 'Escribe el nombre de la organización').max(120),
 sector: z.string().trim().max(120),
 subdominio: subdominioTenantSchema,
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

export const limpiarTenantSchema = z.object({
 id: z.guid(),
 confirmacion: z.string().refine(value => value === 'LIMPIAR', 'Escribe LIMPIAR en mayúsculas para confirmar'),
});
export const limpiezaTenantResultadoSchema = z.object({ perfiles: z.array(z.guid()) });

export type EstadoTenant = 'activa' | 'inactiva' | 'vencida';
export function estadoTenant(estado: string, fechaFinPrueba: string | null, hoy: string): EstadoTenant {
 if (estado !== 'activa') return 'inactiva';
 if (fechaFinPrueba && fechaFinPrueba < hoy) return 'vencida';
 return 'activa';
}
