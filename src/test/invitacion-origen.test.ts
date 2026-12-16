import { describe, expect, it } from 'vitest';
import { validarOrigenInvitacion } from '@/lib/invitacion-origen';

describe('Destinos seguros de invitaciones', () => {
 it('acepta la vista previa real aunque el proxy no conserve Origin', () => {
  const origen = 'https://a9b4c6db-3b77-4061-a6be-02eb0ee74643.lovableproject.com';
  expect(validarOrigenInvitacion(origen, 'http://localhost:8080/_serverFn/crear')).toBe(origen);
 });
 it.each(['https://en-contacto.com', 'https://demo.en-contacto.com', 'https://encontacto.lovable.app', 'https://id-preview--a9b4c6db-3b77-4061-a6be-02eb0ee74643.lovable.app'])('acepta el destino de este proyecto %s', origen => {
  expect(validarOrigenInvitacion(origen, 'https://demo.en-contacto.com/_serverFn/crear')).toBe(origen);
 });
 it.each(['https://evil.example', 'https://otro.lovable.app', 'https://demo.en-contacto.com.evil.example', 'https://demo.en-contacto.com/invitacion', 'https://demo.en-contacto.com/?next=evil', 'https://demo.en-contacto.com/#evil', 'https://user:pass@demo.en-contacto.com', 'javascript:alert(1)'])('rechaza destinos manipulados %s', origen => {
  expect(() => validarOrigenInvitacion(origen, `${origen}/_serverFn`)).toThrow('Origen de invitación inválido.');
 });
 it.each(['https://anaryon.en-contacto.com', 'https://cliente-2.en-contacto.com'])('acepta el subdominio válido de un tenant %s', origen => {
  expect(validarOrigenInvitacion(origen, `${origen}/_serverFn/crear`)).toBe(origen);
 });
 it.each(['https://demo.en-contacto.com.evil.example', 'https://otro.en-contacto.com:444', 'https://a.b.en-contacto.com', 'http://anaryon.en-contacto.com', 'https://www.en-contacto.com.evil.example'])('rechaza destinos que solo parecen subdominios del proyecto %s', origen => {
  expect(() => validarOrigenInvitacion(origen, `${origen}/_serverFn`)).toThrow('Origen de invitación inválido.');
 });
 it('solo acepta localhost cuando la solicitud también es local', () => {
  expect(validarOrigenInvitacion('http://localhost:8080', 'http://localhost:8080/_serverFn')).toBe('http://localhost:8080');
  expect(() => validarOrigenInvitacion('http://localhost:8080', 'https://demo.en-contacto.com/_serverFn')).toThrow();
 });
});