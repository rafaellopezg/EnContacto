import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { hoyMx } from './cuentas';
export const getTablero = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const sb = context.supabase;
 const roles = await sb.from('usuario_roles').select('rol').eq('perfil_id', context.userId).eq('archivado', false);
 if (roles.error || !roles.data.some(r => r.rol === 'director' || r.rol === 'administrador')) throw new Error('Solo directores y administradores pueden ver el tablero.');
 const refresh = await sb.rpc('actualizar_salud_inicial');
 if (refresh.error) throw new Error('No fue posible actualizar la salud de las cuentas.');
 const [cu, pe, re, cm, tx, ra, it] = await Promise.all([
  sb.from('cuentas').select('id,nombre,grupo_id,zona_id,industria_id,potencial_rango,estado_salud,motivo_salud,valor_estimado_anual,titular_id,respaldo_id,dias_sin_contacto').eq('archivado',false).order('nombre'),
  sb.from('personas').select('id,nombre,cuenta_id,puesto,estado,influencia,rol_compra').eq('archivado',false),
  sb.from('relaciones_internas').select('persona_id,perfil_id,fuerza').eq('archivado',false),
  sb.from('compromisos').select('id,cuenta_id,descripcion,fecha_limite,estado').eq('archivado',false).neq('estado','cumplido').lt('fecha_limite',hoyMx()),
  sb.from('transacciones').select('id,cuenta_id,fecha,estado,monto,razon_id,descripcion,por_que_creemos,que_mas_pudo_pasar').eq('archivado',false).in('estado',['ganada','entregada','perdida']).order('fecha',{ascending:false}),
  sb.from('razones').select('id,nombre').eq('archivado',false),
  sb.from('interacciones').select('cuenta_id,fecha').eq('archivado',false).order('fecha',{ascending:false}),
 ]);
 for (const q of [cu,pe,re,cm,tx,ra,it]) if (q.error) throw new Error('No fue posible cargar el tablero.');
 const hoy = hoyMx();
 const fechaMx = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' });
 return { hoy, cuentas: (cu.data ?? []).map(c => { const ultima = it.data?.find(x => x.cuenta_id === c.id); return { ...c, ultimaInteraccion: ultima ? fechaMx.format(new Date(ultima.fecha)) : null }; }), personas: pe.data ?? [], relaciones: re.data ?? [], compromisos: cm.data ?? [], transacciones: tx.data ?? [], razones: ra.data ?? [] };
});
