import type { Razon } from './conocimiento';
const temaCorreo = { fondo: '#FFFFFF', texto: '#6E6E6E', principal: '#FF6B00', contraste: '#FFFFFF', borde: '#E6E6E6' };
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] ?? c));
export function correoResumen(nombre: string, razones: Razon[]) {
 const origen = 'https://en-contacto.com';
 const cuentas = [...new Set(razones.map(r=>r.cuentaId))];
 return `<!doctype html><html lang="es"><body style="margin:0;background:${temaCorreo.fondo};color:${temaCorreo.texto};font-family:Arial,sans-serif"><main style="max-width:600px;margin:0 auto;padding:32px"><h1 style="font-size:26px">En Contacto</h1><p>Hola, ${escape(nombre)}.</p><p>Tienes ${razones.length} razones nuevas para contactar.</p>${cuentas.map(id=>{const rs=razones.filter(r=>r.cuentaId===id);return `<section style="border-top:1px solid ${temaCorreo.borde};padding:20px 0"><h2 style="font-size:18px">${escape(rs[0]?.cuentaNombre??'Cuenta')}</h2><ul>${rs.map(r=>`<li style="margin:12px 0">${escape(r.titulo)}${r.personaNombre?` · ${escape(r.personaNombre)}`:''}</li>`).join('')}</ul><a href="${escape(origen)}/cuentas/${encodeURIComponent(id)}" style="display:inline-block;background:${temaCorreo.principal};color:${temaCorreo.contraste};padding:12px 18px;text-decoration:none;border-radius:4px">Abrir cuenta</a></section>`}).join('')}<p style="font-size:12px">Somos Personas que atienden Personas</p></main></body></html>`;
}
