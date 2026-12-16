import { subdominioTenantSchema } from './tenants';

// Exact project destinations and validated single-label tenant hosts.
const destinos = new Set([
 'https://en-contacto.com',
 'https://www.en-contacto.com',
 'https://demo.en-contacto.com',
 'https://encontacto.lovable.app',
 'https://id-preview--a9b4c6db-3b77-4061-a6be-02eb0ee74643.lovable.app',
 'https://a9b4c6db-3b77-4061-a6be-02eb0ee74643.lovableproject.com',
]);

export function validarOrigenInvitacion(origen: string, requestUrl: string): string {
 let url: URL;
 try { url = new URL(origen); } catch { throw new Error('Origen de invitación inválido.'); }
 const local = url.origin === 'http://localhost:8080' && new URL(requestUrl).origin === url.origin;
 const sufijo = '.en-contacto.com';
 const etiqueta = url.hostname.endsWith(sufijo) ? url.hostname.slice(0, -sufijo.length) : '';
 const subdominio = subdominioTenantSchema.safeParse(etiqueta);
 const origenTenant = url.protocol === 'https:' && url.port === '' && subdominio.success && subdominio.data === etiqueta && etiqueta.length > 0;
 if ((!destinos.has(url.origin) && !local && !origenTenant) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
  throw new Error('Origen de invitación inválido.');
 }
 return url.origin;
}