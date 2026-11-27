import { describe, it, expect } from 'vitest';
import { visibleSections, inviteSchema, manageSchema, profileSchema, formatDate } from '@/lib/contacto';
describe('Permisos y reglas de En Contacto', () => {
 it('solo administrador tiene Usuarios', () => { expect(visibleSections(['administrador']).usuarios).toBe(true); for (const role of ['director','analista','ejecutivo'] as const) expect(visibleSections([role]).usuarios).toBe(false); });
 it('administrador y director tienen Administración', () => { expect(visibleSections(['administrador']).administracion).toBe(true); expect(visibleSections(['director']).administracion).toBe(true); expect(visibleSections(['analista']).administracion).toBe(false); expect(visibleSections(['ejecutivo']).administracion).toBe(false); });
 it('roles múltiples conservan los permisos del administrador', () => { expect(visibleSections(['ejecutivo','administrador']).usuarios).toBe(true); });
 it('no admite una invitación sin roles', () => { expect(inviteSchema.safeParse({ nombre:'Persona Prueba', correo:'prueba@example.com', roles:[], origen:'https://contacto.example.com' }).success).toBe(false); });
 it('no admite un rol inventado', () => { expect(manageSchema.safeParse({ id:'10000000-0000-4000-8000-000000000001', roles:['propietario'], activo:true, reasignaciones:{} }).success).toBe(false); });
 it('el perfil no contiene roles ni permite modificarlos', () => { const result = profileSchema.parse({ nombre:'Rafael López', recibe_resumen_diario:true, roles:['administrador'] }); expect('roles' in result).toBe(false); });
 it('formatea dd/mm/aaaa en America/Mexico_City', () => { expect(formatDate('2026-11-26T02:00:00Z')).toBe('25/11/2026'); });
});
