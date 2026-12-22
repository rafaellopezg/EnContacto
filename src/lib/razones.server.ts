import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { esMiCuenta, hoyMx } from './cuentas';
import { construirRazones } from './conocimiento';
import { filtrarPorRelacionesVisibles, filtrarNotasVinculadas, restringePorRelacion, type Role } from './contacto';
export async function cargarRazones(sb: SupabaseClient<Database>, userId: string) {
 const hoy = hoyMx(); const vencidos = await sb.rpc('actualizar_vencidos');
 if (vencidos.error) throw new Error('No se pudieron actualizar los compromisos vencidos.');
 const { data: perfil, error: perfilError } = await sb.from('profiles').select('organizacion_id').eq('id', userId).single();
 if (perfilError || !perfil) throw new Error('Perfil no encontrado.');
 const [cu, co, ro, rv] = await Promise.all([
  sb.from('cuentas').select('id,nombre,industria_id,dias_sin_contacto,titular_id,respaldo_id,relacion_id').eq('organizacion_id',perfil.organizacion_id).eq('archivado', false),
  sb.from('coberturas').select('ausente_id,cubre_id,fecha_inicio,fecha_fin,archivado').eq('organizacion_id',perfil.organizacion_id).eq('archivado', false),
  sb.from('usuario_roles').select('rol').eq('perfil_id',userId).eq('archivado',false),
  sb.from('usuario_relaciones_visibles').select('relacion_id').eq('perfil_id',userId)
 ]);
 if (cu.error || co.error || ro.error || rv.error) throw new Error('No fue posible cargar tus cuentas.');
 const visibles = filtrarPorRelacionesVisibles(cu.data, ro.data.map(r => r.rol as Role), rv.data.map(r => r.relacion_id));
 const cuentas = visibles.filter(c => esMiCuenta(c, userId, co.data, hoy)); const ids = cuentas.map(c => c.id);
 if (!ids.length) return { razones: [], cuentas: [] };
 const inds = [...new Set(cuentas.map(c => c.industria_id).filter((x): x is string => Boolean(x)))];
 const [pe, cm, nc, ni, us] = await Promise.all([
  sb.from('personas').select('id,nombre,cuenta_id,estado,fecha_ultimo_contacto,dia_nacimiento,mes_nacimiento,influencia,actualizado_en').in('cuenta_id', ids).eq('archivado', false),
  sb.from('compromisos').select('id,descripcion,cuenta_id,persona_id,fecha_limite,estado').in('cuenta_id', ids).eq('archivado', false).neq('estado', 'cumplido'),
  sb.from('nota_cuentas').select('nota_id,cuenta_id').in('cuenta_id', ids).eq('archivado', false),
  inds.length ? sb.from('nota_industrias').select('nota_id,industria_id').in('industria_id', inds).eq('archivado', false) : Promise.resolve({ data: [] as { nota_id: string; industria_id: string }[], error: null }),
  sb.from('usos_nota').select('nota_id').eq('perfil_id', userId),
 ]);
 if (pe.error || cm.error || nc.error || ni.error || us.error) throw new Error('No fue posible cargar tus razones para contactar.');
 const pids = pe.data.map(p => p.id);
 const np = pids.length ? await sb.from('nota_personas').select('nota_id,persona_id').in('persona_id', pids).eq('archivado', false) : { data: [] as { nota_id: string; persona_id: string }[], error: null };
 if (np.error) throw new Error('No se pudieron cargar las notas vinculadas a personas.');
 const nids = [...new Set([...nc.data, ...(ni.data ?? []), ...(np.data ?? [])].map(x => x.nota_id))];
 const [no, vi] = await Promise.all([nids.length ? sb.from('notas').select('id,titulo,tipo,estado,creado_en').in('id', nids).eq('archivado', false) : Promise.resolve({ data: [] as { id: string; titulo: string; tipo: string; estado: string; creado_en: string }[], error: null }), sb.from('vistas_razones').select('clave').eq('perfil_id', userId)]);
 if (no.error || vi.error) throw new Error('No se pudieron cargar las notas o razones vistas.');
 const rolesUsuario = ro.data.map(r => r.rol as Role);
 let notasAutorizadas = no.data ?? [];
 if (restringePorRelacion(rolesUsuario) && rv.data.length && nids.length) {
  const [vnc, vnp] = await Promise.all([
   sb.from('nota_cuentas').select('nota_id,cuenta_id').in('nota_id',nids).eq('archivado',false),
   sb.from('nota_personas').select('nota_id,persona_id').in('nota_id',nids).eq('archivado',false)
  ]);
  if (vnc.error || vnp.error) throw new Error('No se pudieron comprobar los vínculos de las notas.');
  const vinculoPersonaIds = vnp.data.map(v => v.persona_id);
  const vp = vinculoPersonaIds.length ? await sb.from('personas').select('id,cuenta_id').in('id',vinculoPersonaIds) : { data: [] as { id: string; cuenta_id: string }[], error: null };
  if (vp.error) throw new Error('No se pudieron comprobar las personas vinculadas a las notas.');
  const cuentaPersona = new Map(vp.data.map(p => [p.id,p.cuenta_id]));
  notasAutorizadas = filtrarNotasVinculadas(notasAutorizadas, visibles.map(c => c.id), vnc.data, vnp.data.flatMap(v => {
   const cuentaId = cuentaPersona.get(v.persona_id);
   return cuentaId ? [{ nota_id:v.nota_id, cuenta_id:cuentaId }] : [];
  }));
 }
 const notas = notasAutorizadas.map(n => ({ ...n, cuentas: nc.data.filter(x => x.nota_id === n.id).map(x => x.cuenta_id), personas: (np.data ?? []).filter(x => x.nota_id === n.id).map(x => x.persona_id), industrias: (ni.data ?? []).filter(x => x.nota_id === n.id).map(x => x.industria_id) }));
 const razones = construirRazones({ hoy, cuentas, personas: pe.data, notas, compromisos: cm.data, notasAtendidas: us.data.map(u => u.nota_id), vistas: (vi.data ?? []).map(v => v.clave) });
 return { razones, cuentas: cuentas.map(c => ({ id: c.id, nombre: c.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre)) };
}
