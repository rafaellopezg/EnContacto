import { describe, expect, it, vi } from 'vitest';
import { actualizarTenantSchema } from '@/lib/tenants';
import { guardarResponsable } from '@/lib/tenants.server';

const datos = { id: '10000000-0000-4000-8000-000000000001', nombre: 'Cliente piloto', sector: '', fechaFinPrueba: null, estado: 'activa', responsableNombre: 'Ana Pérez', responsableCorreo: 'ANA@example.com', responsableCorreoAnterior: 'anterior@example.com' };
describe('Edición del administrador del tenant', () => {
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