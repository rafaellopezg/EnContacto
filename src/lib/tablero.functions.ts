import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { hoyMx } from './cuentas';
export const getTablero = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const sb = context.supabase;
 const roles = await sb.from('usuario_roles').select('rol').eq('perfil_id', context.userId).eq('archivado', false);
 if (roles.error || !roles.data.some(r => r.rol === 'director' || r.rol === 'administrador')) throw new Error('Solo directores y administradores pueden ver el tablero.');
 const [cu, pe, re, cm, tx, ra, nc, no, it] = await Promise.all([
  sb.from('cuentas').select('id,nombre,grupo_id,zona_id,industria_id,potencial_rango,estado_salud,motivo_salud,valor_estimado_anual,titular_id,respaldo_id,dias_sin_contacto').eq('archivado',false).order('nombre'),
  sb.from('personas').select('id,nombre,cuenta_id,puesto,estado,influencia,rol_compra').eq('archivado',false),
  sb.from('relaciones_internas').select('persona_id,perfil_id,fuerza').eq('archivado',false),
  sb.from('compromisos').select('id,cuenta_id,descripcion,fecha_limite,estado').eq('archivado',false).neq('estado','cumplido').lt('fecha_limite',hoyMx()),
  sb.from('transacciones').select('id,cuenta_id,fecha,estado,monto,razon_id,descripcion,por_que_creemos,que_mas_pudo_pasar').eq('archivado',false).in('estado',['ganada','entregada','perdida']).order('fecha',{ascending:false}),
  sb.from('razones').select('id,nombre').eq('archivado',false),
  sb.from('nota_cuentas').select('cuenta_id,nota_id').eq('archivado',false),
  sb.from('notas').select('id,tipo,fecha_ultima_validacion').eq('archivado',false),
  sb.from('interacciones').select('cuenta_id,fecha').eq('archivado',false).order('fecha',{ascending:false}),
 ]);
 for (const q of [cu,pe,re,cm,tx,ra,nc,no,it]) if (q.error) throw new Error('No fue posible cargar el tablero.');
 const hoy = hoyMx();
 return { hoy, cuentas: (cu.data ?? []).map(c => ({ ...c, ultimaInteraccion: it.data?.find(x => x.cuenta_id === c.id)?.fecha.slice(0,10) ?? null, conocimientoReciente: nc.data?.some(l => l.cuenta_id === c.id && no.data?.some(n => n.id === l.nota_id && n.fecha_ultima_validacion && n.fecha_ultima_validacion >= new Date(Date.parse(`${hoy}T12:00:00Z`) - 90*86400000).toISOString().slice(0,10))) ?? false })), personas: pe.data ?? [], relaciones: re.data ?? [], compromisos: cm.data ?? [], transacciones: tx.data ?? [], razones: ra.data ?? [] };
});
