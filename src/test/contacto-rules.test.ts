import { describe, it, expect } from 'vitest';
import { visibleSections, inviteSchema, manageSchema, profileSchema, formatDate } from '@/lib/contacto';
import { actualizarTenantSchema, crearTenantSchema, estadoTenant } from '@/lib/tenants';
describe('Permisos y reglas de En Contacto', () => {
 it('solo administrador tiene Usuarios', () => { expect(visibleSections(['administrador']).usuarios).toBe(true); for (const role of ['director','analista','ejecutivo'] as const) expect(visibleSections([role]).usuarios).toBe(false); });
 it('administrador y director tienen Administración', () => { expect(visibleSections(['administrador']).administracion).toBe(true); expect(visibleSections(['director']).administracion).toBe(true); expect(visibleSections(['analista']).administracion).toBe(false); expect(visibleSections(['ejecutivo']).administracion).toBe(false); });
 it('roles múltiples conservan los permisos del administrador', () => { expect(visibleSections(['ejecutivo','administrador']).usuarios).toBe(true); });
 it('no admite una invitación sin roles', () => { expect(inviteSchema.safeParse({ nombre:'Persona Prueba', correo:'prueba@example.com', roles:[], origen:'https://contacto.example.com' }).success).toBe(false); });
 it('no admite un rol inventado', () => { expect(manageSchema.safeParse({ id:'10000000-0000-4000-8000-000000000001', roles:['propietario'], activo:true, reasignaciones:{} }).success).toBe(false); });
 it('el perfil no contiene roles ni permite modificarlos', () => { const result = profileSchema.parse({ nombre:'Rafael López', recibe_resumen_diario:true, roles:['administrador'] }); expect('roles' in result).toBe(false); });
 it('formatea dd/mm/aaaa en America/Mexico_City', () => { expect(formatDate('2026-11-26T02:00:00Z')).toBe('25/11/2026'); });
 it('una prueba activa vence al día siguiente de su fecha de fin', () => { expect(estadoTenant('activa', '2026-12-01', '2026-12-02')).toBe('vencida'); });
 it('la suspensión cierra el acceso aunque la fecha siga vigente', () => { expect(estadoTenant('inactiva', '2026-12-03', '2026-12-02')).toBe('inactiva'); });
 it('la fecha de fin se incluye en los días de acceso', () => { expect(estadoTenant('activa', '2026-12-02', '2026-12-02')).toBe('activa'); });
 it('una organización sin fecha de fin permanece activa', () => { expect(estadoTenant('activa', null, '2026-12-02')).toBe('activa'); });
 it('la alta de un tenant exige responsable, correo y fecha de fin', () => { expect(crearTenantSchema.safeParse({ nombre:'Cliente piloto', sector:'Servicios', fechaFinPrueba:'2027-01-01', responsableNombre:'', responsableCorreo:'no-es-correo', origen:'https://encontacto.lovable.app' }).success).toBe(false); });
 it('la edición de un tenant no permite un estado inventado', () => { expect(actualizarTenantSchema.safeParse({ id:'10000000-0000-4000-8000-000000000001', nombre:'Cliente piloto', sector:'', fechaFinPrueba:null, estado:'propietario' }).success).toBe(false); });
});
