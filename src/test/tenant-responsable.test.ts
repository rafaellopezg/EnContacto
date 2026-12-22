import { describe, expect, it, vi } from 'vitest';
import { actualizarTenantSchema, limpiarTenantSchema, subdominioTenantSchema, urlAccesoTenant } from '@/lib/tenants';
import { guardarResponsable, conEdicionExclusiva } from '@/lib/tenants.server';

const datos = { id: '10000000-0000-4000-8000-000000000001', nombre: 'Cliente piloto', sector: '', subdominio: 'cliente-piloto', fechaFinPrueba: null, estado: 'activa', responsableNombre: 'Ana Pérez', responsableCorreo: 'ANA@example.com', responsableCorreoAnterior: 'anterior@example.com' };

describe('Subdominio de acceso del tenant', () => {
 it('normaliza el nombre y construye la dirección de En Contacto', () => {
  expect(subdominioTenantSchema.parse(' Anaryon ')).toBe('anaryon');
  expect(urlAccesoTenant('anaryon')).toBe('https://anaryon.en-contacto.com');
 });
 it('permite dejarlo vacío', () => {
  expect(subdominioTenantSchema.parse('')).toBeNull();
  expect(urlAccesoTenant(null)).toBeNull();
 });
 it('permite asignar el subdominio demo ya conectado al proyecto', () => {
  expect(subdominioTenantSchema.parse('demo')).toBe('demo');
  expect(urlAccesoTenant('demo')).toBe('https://demo.en-contacto.com');
 });
 it.each(['www', '-anaryon', 'anaryon-', 'anaryon_cliente', 'anaryon.en-contacto.com', 'a'.repeat(64)])('rechaza un subdominio inválido o reservado: %s', value => {
  expect(subdominioTenantSchema.safeParse(value).success).toBe(false);
 });
});

describe('Confirmación de limpieza del tenant', () => {
 it('solo acepta LIMPIAR escrito exactamente en mayúsculas', () => {
  const base = { id: datos.id, confirmacion: 'LIMPIAR' };
  expect(limpiarTenantSchema.safeParse(base).success).toBe(true);
  for (const confirmacion of ['limpiar', 'Limpiar', ' LIMPIAR', 'LIMPIAR ', 'BORRAR', '']) {
   expect(limpiarTenantSchema.safeParse({ ...base, confirmacion }).success).toBe(false);
  }
 });
});

describe('Edición del administrador del tenant', () => {
 it('impide que un guardado concurrente cambie el acceso antes de terminar el primero', async () => {
  let locked = false;
  let continuar = () => {};
  const pausa = new Promise<void>(resolve => { continuar = resolve; });
  const bloquear = async () => { if (locked) throw new Error('En curso'); locked = true; };
  const liberar = async () => { locked = false; };
  const perder = vi.fn();
  const primero = conEdicionExclusiva(bloquear, liberar, async () => { await pausa; return 'guardado'; });
  await expect(conEdicionExclusiva(bloquear, liberar, perder)).rejects.toThrow('En curso');
  expect(perder).not.toHaveBeenCalled(); expect(locked).toBe(true);
  continuar(); await expect(primero).resolves.toBe('guardado'); expect(locked).toBe(false);
 });
 it('conserva el bloqueo si no se puede reconciliar el acceso', async () => {
  const liberar = vi.fn();
  let cambios = 0;
  await expect(conEdicionExclusiva(async () => {}, liberar, () => guardarResponsable({
   perfilId: datos.id, correoAnterior: 'anterior@example.com', correoNuevo: 'ana@example.com',
   cambiarAcceso: async () => { cambios++; if (cambios === 2) throw new Error('Sin servicio'); },
   guardar: async () => { throw new Error('Conflicto'); },
  }))).rejects.toThrow('La edición quedó bloqueada');
  expect(liberar).not.toHaveBeenCalled();
 });
 it('permite modificar nombre y correo y normaliza el correo', () => {
  const result = actualizarTenantSchema.parse(datos);
  expect(result.responsableNombre).toBe('Ana Pérez');
  expect(result.responsableCorreo).toBe('ana@example.com');
 });
 it('rechaza un nombre vacío o un correo inválido', () => {
  expect(actualizarTenantSchema.safeParse({ ...datos, responsableNombre: '' }).success).toBe(false);
  expect(actualizarTenantSchema.safeParse({ ...datos, responsableCorreo: 'no-es-correo' }).success).toBe(false);
 });
 it('actualiza el acceso antes de guardar el perfil y mantiene el identificador', async () => {
  const pasos: string[] = [];
  await guardarResponsable({ perfilId: datos.id, correoAnterior: 'anterior@example.com', correoNuevo: 'ana@example.com', cambiarAcceso: async (id, correo) => { expect(id).toBe(datos.id); pasos.push(correo); }, guardar: async () => { pasos.push('guardado'); } });
  expect(pasos).toEqual(['ana@example.com', 'guardado']);
 });
 it('no guarda si el servicio de acceso rechaza el correo duplicado', async () => {
  const guardar = vi.fn();
  await expect(guardarResponsable({ perfilId: datos.id, correoAnterior: 'anterior@example.com', correoNuevo: 'ana@example.com', cambiarAcceso: async () => { throw new Error('Duplicado'); }, guardar })).rejects.toThrow('Duplicado');
  expect(guardar).not.toHaveBeenCalled();
 });
 it('restaura el correo anterior cuando no se guardan los datos', async () => {
  const cambiarAcceso = vi.fn(async () => {});
  await expect(guardarResponsable({ perfilId: datos.id, correoAnterior: 'anterior@example.com', correoNuevo: 'ana@example.com', cambiarAcceso, guardar: async () => { throw new Error('Conflicto'); } })).rejects.toThrow('Conflicto');
  expect(cambiarAcceso.mock.calls).toEqual([[datos.id, 'ana@example.com'], [datos.id, 'anterior@example.com']]);
 });
 it('actualiza una invitación sin perfil sin cambiar ningún acceso', async () => {
  const cambiarAcceso = vi.fn(); const guardar = vi.fn();
  await guardarResponsable({ perfilId: null, correoAnterior: 'anterior@example.com', correoNuevo: 'ana@example.com', cambiarAcceso, guardar });
  expect(cambiarAcceso).not.toHaveBeenCalled(); expect(guardar).toHaveBeenCalledOnce();
 });
});