// Exact project destinations, not a wildcard for other Lovable apps.
const destinos = new Set([
 'https://en-contacto.com',
 'https://demo.en-contacto.com',
 'https://encontacto.lovable.app',
 'https://id-preview--a9b4c6db-3b77-4061-a6be-02eb0ee74643.lovable.app',
 'https://a9b4c6db-3b77-4061-a6be-02eb0ee74643.lovableproject.com',
]);

export function validarOrigenInvitacion(origen: string, requestUrl: string): string {
 let url: URL;
 try { url = new URL(origen); } catch { throw new Error('Origen de invitación inválido.'); }
 const local = url.origin === 'http://localhost:8080' && new URL(requestUrl).origin === url.origin;
 if ((!destinos.has(url.origin) && !local) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
  throw new Error('Origen de invitación inválido.');
 }
 return url.origin;
}