import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { hoyMx } from './cuentas';
import { limitesFechasMx, rangoFechasSchema, listaInteraccionesSchema } from './listas-conocimiento';
import { editarInteraccionSchema, editarCompromisoSchema, crearCompromisoSchema, cumplirCompromisoSchema, interaccionSchema, notaSchema, tiposNota, estadoNotaSchema, transaccionSchema, errorTransaccion, estadoCompromiso, estadosRiesgo, type EstadoTransaccion } from './conocimiento';

type Db = { message: string; code?: string } | null;
function falla(error: Db, fallback: string): never {
 if (error?.code === 'P0001' && error.message) throw new Error(error.message);
 if (error?.code === '42501') throw new Error('No tienes permiso para hacer este cambio.');
 if (error?.code === '23514') throw new Error('Revisa los datos: alguno no tiene un valor válido.');
 throw new Error(fallback);
}
const auth = createServerFn;
async function rolesDe(sb: any, id: string) { const { data } = await sb.from('usuario_roles').select('rol').eq('perfil_id', id).eq('archivado', false); return new Set<string>((data ?? []).map((r: { rol: string }) => r.rol)); }

export const getRazones = auth({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { cargarRazones } = await import('./razones.server');
 return cargarRazones(context.supabase, context.userId);
});

export const marcarVistas = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ claves: z.array(z.string().max(200)).max(500) }).parse(d)).handler(async ({ data, context }) => {
 if (!data.claves.length) return { ok: true };
 const sb = context.supabase; const { data: org } = await sb.rpc('mi_organizacion');
 await sb.from('vistas_razones').upsert(data.claves.map(clave => ({ clave, perfil_id: context.userId, organizacion_id: org as string })), { onConflict: 'perfil_id,clave', ignoreDuplicates: true });
 return { ok: true };
});

export const usarNota = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ nota_id: z.guid(), accion: z.enum(['usada', 'descartada']), persona_id: z.guid().nullable() }).parse(d)).handler(async ({ data, context }) => {
 const { error } = await context.supabase.rpc('usar_nota', { _nota: data.nota_id, _accion: data.accion, _persona: data.persona_id as string });
 if (error) falla(error, 'No se pudo registrar el uso de la nota.'); return { ok: true };
});

export const getContextoInteraccion = auth({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ cuentaId: z.guid() }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase;
 const [pe, pr, pu, cu] = await Promise.all([
  sb.from('personas').select('id,nombre,puesto,postura,estado').eq('cuenta_id', data.cuentaId).eq('archivado', false).order('nombre'),
  sb.from('preguntas').select('id,texto,origen,orden').eq('archivado', false).or(`origen.eq.plantilla,cuenta_id.eq.${data.cuentaId}`).order('orden'),
  sb.rpc('puede_operar_cuenta', { _cuenta_id: data.cuentaId }), sb.from('cuentas').select('id,nombre').eq('id', data.cuentaId).maybeSingle(),
 ]);
 if (pe.error || pr.error || !cu.data) throw new Error('No fue posible preparar la interacción.');
 return { cuenta: cu.data, personas: pe.data, preguntas: pr.data, puede: Boolean(pu.data) };
});

export const registrarInteraccion = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => interaccionSchema.parse(d)).handler(async ({ data, context }) => {
 const { data: id, error } = await context.supabase.rpc('registrar_interaccion', { _datos: data as never });
 if (error || !id) falla(error, 'No se pudo guardar la interacción.'); return { id: id as string };
});

export const getConocimientoCuenta = auth({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ cuentaId: z.guid() }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const id = data.cuentaId; const hoy = hoyMx(); await sb.rpc('actualizar_vencidos');
 const { data: cuenta } = await sb.from('cuentas').select('id,industria_id,titular_id').eq('id', id).maybeSingle(); if (!cuenta) throw new Error('Cuenta no encontrada.');
 const [it, ip, cm, pr, rs, nc, ni, pe, ra, lp, opera, roles, tx] = await Promise.all([
  sb.from('interacciones').select('id,folio,fecha,tipo,que_paso,nota_voz_url,nota_origen_id,creado_por').eq('cuenta_id', id).eq('archivado', false).order('fecha', { ascending: false }),
  sb.from('interaccion_personas').select('interaccion_id,persona_id,interacciones!inner(cuenta_id)').eq('interacciones.cuenta_id', id).eq('archivado', false),
  sb.from('compromisos').select('id,folio,persona_id,descripcion,responsable_id,fecha_limite,estado,interaccion_id,creado_por,evidencia_cumplimiento,cumplido_en,cumplido_por').eq('cuenta_id', id).eq('archivado', false).order('fecha_limite'),
  sb.from('preguntas').select('id,texto,origen,orden,cuenta_id').eq('archivado', false).or(`origen.eq.plantilla,origen.eq.persona,cuenta_id.eq.${id}`).order('orden'),
  sb.from('respuestas').select('id,pregunta_id,persona_id,contenido,autor_id,fecha').eq('cuenta_id', id).eq('archivado', false).order('fecha', { ascending: false }),
  sb.from('nota_cuentas').select('nota_id').eq('cuenta_id', id).eq('archivado', false),
  cuenta.industria_id ? sb.from('nota_industrias').select('nota_id').eq('industria_id', cuenta.industria_id).eq('archivado', false) : Promise.resolve({ data: [] as { nota_id: string }[], error: null }),
  sb.from('personas').select('id').eq('cuenta_id', id),
  sb.from('razones').select('id,nombre,aplica_a').eq('archivado', false).order('nombre'), sb.from('lineas_producto').select('id,nombre').eq('archivado', false).order('nombre'),
  sb.rpc('puede_operar_cuenta', { _cuenta_id: id }), rolesDe(sb, context.userId),
  sb.from('transacciones').select('id,tipo,linea_producto_id,descripcion,monto,fecha,estado,razon_id,por_que_creemos,que_mas_pudo_pasar,creado_por').eq('cuenta_id', id).eq('archivado', false).order('fecha', { ascending: false }),
 ]);
 if (it.error || cm.error || pr.error || rs.error) throw new Error('No fue posible cargar la información de la cuenta.');
 const pids = (pe.data ?? []).map(p => p.id);
 const np = pids.length ? await sb.from('nota_personas').select('nota_id,persona_id').in('persona_id', pids).eq('archivado', false) : { data: [] as { nota_id: string; persona_id: string }[] };
 const nids = [...new Set([...(nc.data ?? []), ...(ni.data ?? []), ...(np.data ?? [])].map(n => n.nota_id))];
 const notas = nids.length ? (await sb.from('notas').select('id,tipo,titulo,estado,contenido,fuente,enlace,fecha_ultima_validacion,estado_riesgo,creado_por,creado_en').in('id', nids).eq('archivado', false).order('creado_en', { ascending: false })).data ?? [] : [];
 const gestor = roles.has('administrador') || roles.has('director');
 return {
  hoy,
  interacciones: it.data.map(i => ({ ...i, personas: (ip.data ?? []).filter(x => x.interaccion_id === i.id).map(x => x.persona_id) })),
  compromisos: cm.data.map(c => ({ ...c, estado: estadoCompromiso(c.estado, c.fecha_limite, hoy), puedeCumplir: c.responsable_id === context.userId || cuenta.titular_id === context.userId || gestor })),
  preguntas: pr.data.map(p => ({ ...p, respuesta: rs.data.find(r => r.pregunta_id === p.id) ?? null })),
  notas: notas.map(n => ({ ...n, personas: (np.data ?? []).filter(x => x.nota_id === n.id).map(x => x.persona_id) })),
  respuestas: rs.data ?? [], transacciones: tx.data ?? [], yo: context.userId, razones: ra.data ?? [], lineas: lp.data ?? [],
  permisos: { operar: Boolean(opera.data), plantilla: gestor, preguntaCuenta: gestor || Boolean(opera.data), notaRapida: gestor || roles.has('analista') || Boolean(opera.data), transacciones: Boolean(opera.data) },
 };
});

export const editarInteraccion = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => editarInteraccionSchema.parse(d)).handler(async ({ data, context }) => {
 if (data.fecha > hoyMx()) throw new Error('La fecha no puede ser futura.');
 const { data: r, error } = await context.supabase.from('interacciones').update({ fecha: `${data.fecha}T12:00:00-06:00`, tipo: data.tipo, que_paso: data.que_paso }).eq('id', data.id).select('id').maybeSingle();
 if (error) falla(error, 'No se pudo guardar la interacción.'); if (!r) throw new Error('Solo puedes editar interacciones que registraste.'); return { ok: true };
});

export const editarCompromiso = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => editarCompromisoSchema.parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const { data: c } = await sb.from('compromisos').select('estado').eq('id', data.id).maybeSingle(); if (!c) throw new Error('Compromiso no encontrado.');
 const estado = c.estado === 'cumplido' ? 'cumplido' : data.fecha_limite < hoyMx() ? 'vencido' : 'pendiente';
 const { data: r, error } = await sb.from('compromisos').update({ descripcion: data.descripcion, responsable_id: data.responsable_id, fecha_limite: data.fecha_limite, estado }).eq('id', data.id).select('id').maybeSingle();
 if (error) falla(error, 'No se pudo guardar el compromiso.'); if (!r) throw new Error('Solo puedes editar compromisos que registraste.'); return { ok: true };
});

export const cumplirCompromiso = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => cumplirCompromisoSchema.parse(d)).handler(async ({ data, context }) => {
 const { error } = await context.supabase.rpc('cumplir_compromiso_con_evidencia', { _id: data.id, _evidencia: data.evidencia }); if (error) falla(error, 'No se pudo marcar como cumplido.'); return { ok: true };
});

export const saveTransaccion = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => transaccionSchema.parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const { id, ...campos } = data;
 let anterior: EstadoTransaccion | null = null;
 if (id) { const { data: t } = await sb.from('transacciones').select('estado').eq('id', id).maybeSingle(); if (!t) throw new Error('Transacción no encontrada.'); anterior = t.estado as EstadoTransaccion; }
 const e = errorTransaccion(anterior, campos.estado, campos.razon_id); if (e) throw new Error(e);
 if (id) { const { data: r, error } = await sb.from('transacciones').update(campos).eq('id', id).select('id').maybeSingle(); if (error) falla(error, 'No se pudo guardar la transacción.'); if (!r) throw new Error('Solo puedes editar transacciones que registraste.'); return { id }; }
 const { data: org } = await sb.rpc('mi_organizacion');
 const { data: r, error } = await sb.from('transacciones').insert({ ...campos, organizacion_id: org as string, creado_por: context.userId }).select('id').single();
 if (error || !r) falla(error, 'No se pudo guardar la transacción.'); return { id: r.id };
});

export const crearNota = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => notaSchema.parse(d)).handler(async ({ data, context }) => {
 const { data: id, error } = await context.supabase.rpc('crear_nota', { _datos: data as never }); if (error || !id) falla(error, 'No se pudo guardar la nota.'); return { id: id as string };
});

export const validarNota = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ id: z.guid() }).parse(d)).handler(async ({ data, context }) => {
 const { error } = await context.supabase.rpc('validar_nota', { _nota: data.id }); if (error) falla(error, 'No se pudo validar la nota.'); return { ok: true };
});

export const setRiesgo = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ id: z.guid(), estado: z.enum(estadosRiesgo) }).parse(d)).handler(async ({ data, context }) => {
 const { data: r, error } = await context.supabase.from('notas').update({ estado_riesgo: data.estado }).eq('id', data.id).eq('tipo', 'riesgo').select('id').maybeSingle();
 if (error) falla(error, 'No se pudo cambiar el estado.'); if (!r) throw new Error('Solo analistas, directores o quien creó la nota pueden cambiar su estado.'); return { ok: true };
});

export const listNotas = auth({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => rangoFechasSchema.parse(d ?? {})).handler(async ({ context, data }) => {
 const sb = context.supabase; const limites = limitesFechasMx(data.desde, data.hasta);
 let consulta = sb.from('notas').select('id,tipo,titulo,estado,contenido,fuente,enlace,fecha_ultima_validacion,estado_riesgo,creado_por,creado_en').eq('archivado', false);
 if (limites.desde) consulta = consulta.gte('creado_en', limites.desde);
 if (limites.hasta) consulta = consulta.lt('creado_en', limites.hasta);
 const [no, nc, ni, np, pe, roles] = await Promise.all([
  consulta.order('creado_en', { ascending: false }).order('id').limit(300),
  sb.from('nota_cuentas').select('nota_id,cuenta_id').eq('archivado', false), sb.from('nota_industrias').select('nota_id,industria_id').eq('archivado', false), sb.from('nota_personas').select('nota_id,persona_id').eq('archivado', false),
  sb.from('personas').select('id,nombre,cuenta_id').eq('archivado', false).order('nombre'), rolesDe(sb, context.userId),
 ]);
 if (no.error) throw new Error('No fue posible cargar las notas.');
 return { hoy: hoyMx(), personas: pe.data ?? [], puedeCrear: ['administrador', 'director', 'analista'].some(r => roles.has(r)), notas: no.data.map(n => ({ ...n, cuentas: (nc.data ?? []).filter(x => x.nota_id === n.id).map(x => x.cuenta_id), industrias: (ni.data ?? []).filter(x => x.nota_id === n.id).map(x => x.industria_id), personas: (np.data ?? []).filter(x => x.nota_id === n.id).map(x => x.persona_id) })) };
});

export const getUsoNotas = auth({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const sb = context.supabase; const roles = await rolesDe(sb, context.userId);
 if (!['administrador', 'director', 'analista'].some(r => roles.has(r))) throw new Error('Solo analistas y directores ven el uso de notas.');
 const [us, no, pe] = await Promise.all([sb.from('usos_nota').select('id,nota_id,perfil_id,persona_id,accion,fecha').order('fecha', { ascending: false }).limit(500), sb.from('notas').select('id,titulo,tipo').eq('archivado', false), sb.from('personas').select('id,nombre')]);
 if (us.error || no.error) throw new Error('No fue posible cargar el uso de notas.');
 const usadas = new Set(us.data.filter(u => u.accion === 'usada').map(u => u.nota_id));
 return { usos: us.data, notas: no.data, personas: pe.data ?? [], total: no.data.length, usadas: no.data.filter(n => usadas.has(n.id)).length };
});

const preguntaSchema = z.object({ id: z.guid().optional(), texto: z.string().trim().min(3, 'Escribe la pregunta').max(500), cuenta_id: z.guid().nullable(), origen: z.enum(['cuenta', 'plantilla', 'persona']).optional(), archivar: z.boolean().default(false) });
export const savePregunta = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => preguntaSchema.parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase;
 if (data.id) { const { data: r, error } = await sb.from('preguntas').update({ texto: data.texto, archivado: data.archivar }).eq('id', data.id).select('id').maybeSingle(); if (error) falla(error, 'No se pudo guardar la pregunta.'); if (!r) throw new Error('No tienes permiso para editar esta pregunta.'); return { id: data.id }; }
 const origen = data.origen ?? (data.cuenta_id ? 'cuenta' : 'plantilla'); const cuentaId = origen === 'cuenta' ? data.cuenta_id : null;
 if (origen === 'cuenta' && !cuentaId) throw new Error('Elige la cuenta de la pregunta.');
 const { data: org } = await sb.rpc('mi_organizacion'); const { count } = await sb.from('preguntas').select('id', { count: 'exact', head: true });
 const { data: r, error } = await sb.from('preguntas').insert({ texto: data.texto, origen, cuenta_id: cuentaId, orden: (count ?? 0) + 1, organizacion_id: org as string, creado_por: context.userId }).select('id').single();
 if (error || !r) falla(error, 'No se pudo guardar la pregunta.'); return { id: r.id };
});

export const responderPregunta = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ pregunta_id: z.guid(), cuenta_id: z.guid(), persona_id: z.guid().nullable(), contenido: z.string().trim().min(1, 'Escribe la respuesta').max(4000) }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const { data: org } = await sb.rpc('mi_organizacion');
 const { error } = await sb.from('respuestas').insert({ ...data, autor_id: context.userId, fecha: new Date().toISOString(), organizacion_id: org as string, creado_por: context.userId });
 if (error) falla(error, 'No se pudo guardar la respuesta.'); return { ok: true };
});

const entidad = z.enum(['cuentas', 'personas', 'notas', 'interacciones']);
export const listAdjuntos = auth({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ tipo: entidad, id: z.guid() }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase;
 const { data: rows, error } = await sb.from('adjuntos').select('id,tipo,nombre,ruta_storage,enlace,fuente,tamano_bytes,creado_en').eq('entidad_tipo', data.tipo).eq('entidad_id', data.id).eq('archivado', false).order('creado_en', { ascending: false });
 if (error) throw new Error('No fue posible cargar los adjuntos.');
 return rows.map(r => ({ ...r, url: r.ruta_storage ? null : r.enlace }));
});

export const addAdjunto = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ entidad_tipo: entidad, entidad_id: z.guid(), tipo: z.enum(['archivo', 'enlace', 'voz']), nombre: z.string().trim().min(1, 'Escribe el título').max(200), ruta_storage: z.string().max(500).nullable(), enlace: z.union([z.literal(''), z.url({ protocol: /^https?$/, message: 'El enlace debe empezar con http:// o https://' })]).nullable(), fuente: z.string().trim().max(200).nullable(), tamano_bytes: z.number().int().min(0).max(20 * 1024 * 1024, 'El archivo supera 20 MB').nullable() }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const { data: org } = await sb.rpc('mi_organizacion');
 const { error } = await sb.from('adjuntos').insert({ ...data, enlace: data.enlace || null, fuente: data.fuente || null, organizacion_id: org as string, creado_por: context.userId });
 if (error) falla(error, 'No se pudo guardar el adjunto.'); return { ok: true };
});

const editarNotaSchema = z.object({ id: z.guid(), tipo: z.enum(tiposNota), estado: estadoNotaSchema, titulo: z.string().trim().min(2, 'Escribe un título').max(200), contenido: z.string().trim().max(8000), fuente: z.string().trim().max(200), enlace: z.union([z.literal(''), z.url({ protocol: /^https?$/, message: 'El enlace debe empezar con http:// o https://' })]), industrias: z.array(z.guid()).max(50), cuentas: z.array(z.guid()).max(200), personas: z.array(z.guid()).max(200) });
export const editarNota = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => editarNotaSchema.parse(d)).handler(async ({ data, context }) => {
 const { id, industrias, cuentas, personas, ...campos } = data; const sb = context.supabase;
 const roles = await rolesDe(sb, context.userId);
 if (!roles.has('administrador') && !roles.has('director')) {
  const { data: actuales, error: errorVinculos } = await sb.from('nota_personas').select('persona_id').eq('nota_id', id).eq('archivado', false);
  if (errorVinculos) throw new Error('No se pudieron verificar las personas vinculadas.');
  const antes = new Set((actuales ?? []).map(v => v.persona_id));
  const iguales = antes.size === personas.length && personas.every(persona => antes.has(persona));
  if (!iguales) throw new Error('Solo un director o administrador puede cambiar las personas vinculadas a una nota.');
 }
 const { data: r, error } = await sb.from('notas').update({ ...campos, contenido: campos.contenido || null, fuente: campos.fuente || null, enlace: campos.enlace || null }).eq('id', id).select('id').maybeSingle();
 if (error) falla(error, 'No se pudo guardar la nota.'); if (!r) throw new Error('Solo analistas, directores o administradores pueden editar notas.');
 const { data: org } = await sb.rpc('mi_organizacion');
 const vinculos = [['nota_industrias', 'industria_id', industrias], ['nota_cuentas', 'cuenta_id', cuentas], ['nota_personas', 'persona_id', personas]] as const;
 for (const [tabla, col, ids] of vinculos) {
  const { data: rows, error: e1 } = await sb.from(tabla).select(`id,archivado,${col}`).eq('nota_id', id); if (e1) falla(e1, 'No se pudieron actualizar los vínculos.');
  const actuales = (rows ?? []) as unknown as ({ id: string; archivado: boolean } & Record<string, string | boolean>)[]; const quiero = new Set(ids);
  const archivar = actuales.filter(x => !x.archivado && !quiero.has(x[col] as string)).map(x => x.id);
  const reactivar = actuales.filter(x => x.archivado && quiero.has(x[col] as string)).map(x => x.id);
  const existentes = new Set(actuales.map(x => x[col] as string)); const nuevos = ids.filter(v => !existentes.has(v));
  if (archivar.length) { const { error: e } = await sb.from(tabla).update({ archivado: true }).in('id', archivar); if (e) falla(e, 'No se pudieron actualizar los vínculos.'); }
  if (reactivar.length) { const { error: e } = await sb.from(tabla).update({ archivado: false }).in('id', reactivar); if (e) falla(e, 'No se pudieron actualizar los vínculos.'); }
  if (nuevos.length) { const { error: e } = await sb.from(tabla).insert(nuevos.map(v => ({ nota_id: id, organizacion_id: org as string, creado_por: context.userId, [col]: v })) as never); if (e) falla(e, 'No se pudieron actualizar los vínculos.'); }
 }
 return { id };
});

export const crearCompromiso = auth({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => crearCompromisoSchema.parse(d)).handler(async ({ data, context }) => {
 if (data.fecha_limite < hoyMx()) throw new Error('La fecha límite no puede ser pasada.');
 const sb = context.supabase; const { data: org } = await sb.rpc('mi_organizacion');
 const { data: r, error } = await sb.from('compromisos').insert({ organizacion_id: org as string, cuenta_id: data.cuenta_id, persona_id: data.persona_id, descripcion: data.descripcion, responsable_id: data.responsable_id, fecha_limite: data.fecha_limite, estado: 'pendiente', creado_por: context.userId }).select('id').maybeSingle();
 if (error) falla(error, 'No se pudo registrar el compromiso.'); if (!r) throw new Error('No tienes permiso para registrar compromisos en esta cuenta.'); return { id: r.id };
});

export const listCompromisos = auth({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const sb = context.supabase; const hoy = hoyMx(); await sb.rpc('actualizar_vencidos');
 const [cm, cu, roles] = await Promise.all([
  sb.from('compromisos').select('id,folio,cuenta_id,descripcion,responsable_id,fecha_limite,estado,creado_por,creado_en,evidencia_cumplimiento,cumplido_en,cumplido_por,cuentas(nombre,titular_id)').eq('archivado', false).order('fecha_limite'),
  sb.from('cuentas').select('id,nombre').eq('archivado', false).order('nombre'), rolesDe(sb, context.userId),
 ]);
 if (cm.error) throw new Error('No fue posible cargar los compromisos.');
 const gestor = roles.has('administrador') || roles.has('director');
 return {
  compromisos: cm.data.map(c => { const cuenta = c.cuentas as unknown as { nombre: string; titular_id: string } | null; return { id: c.id, folio: c.folio, cuenta_id: c.cuenta_id, cuenta: cuenta?.nombre ?? '—', descripcion: c.descripcion, responsable_id: c.responsable_id, fecha_limite: c.fecha_limite, creado_en: c.creado_en, evidencia_cumplimiento: c.evidencia_cumplimiento, cumplido_en: c.cumplido_en, cumplido_por: c.cumplido_por, estado: estadoCompromiso(c.estado, c.fecha_limite, hoy), puedeCumplir: c.responsable_id === context.userId || cuenta?.titular_id === context.userId || gestor, puedeEditar: gestor || c.creado_por === context.userId }; }),
  cuentas: cu.data ?? [],
 };
});

export const listInteracciones = auth({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => listaInteraccionesSchema.parse(d)).handler(async ({ context, data }) => {
 const sb = context.supabase; const limites = limitesFechasMx(data.desde, data.hasta);
 // The inner relation is used only when filtering a participant; caller RLS applies to all joins.
 const seleccion = data.persona
  ? 'id,folio,cuenta_id,fecha,tipo,que_paso,creado_por,cuentas(nombre),interaccion_personas!inner(persona_id,archivado,personas(id,nombre))'
  : 'id,folio,cuenta_id,fecha,tipo,que_paso,creado_por,cuentas(nombre),interaccion_personas(persona_id,archivado,personas(id,nombre))';
 let query = sb.from('interacciones').select(seleccion, { count: 'exact' }).eq('archivado', false);
 if (data.cuenta) query = query.eq('cuenta_id', data.cuenta);
 if (data.persona) query = query.eq('interaccion_personas.persona_id', data.persona).eq('interaccion_personas.archivado', false);
 if (data.tipo) query = query.eq('tipo', data.tipo);
 if (data.autor) query = query.eq('creado_por', data.autor);
 if (limites.desde) query = query.gte('fecha', limites.desde);
 if (limites.hasta) query = query.lt('fecha', limites.hasta);
 const term = data.q.trim().replace(/[,().%_]/g, ' ');
 if (term) { const folio = /^I-?(\d+)$/i.exec(term)?.[1]; query = folio ? query.eq('folio', Number(folio)) : query.ilike('que_paso', `%${term}%`); }
 const offset = (data.page - 1) * 50;
 const [result, roles] = await Promise.all([query.order(data.sort, { ascending: data.dir === 'asc' }).order('id').range(offset, offset + 49), rolesDe(sb, context.userId)]);
 if (result.error) throw new Error('No fue posible cargar las interacciones.');
 type Registro = { id: string; folio: number; cuenta_id: string; fecha: string; tipo: string; que_paso: string | null; creado_por: string; cuentas: { nombre: string } | null; interaccion_personas: { persona_id: string; archivado: boolean; personas: { id: string; nombre: string } | null }[] };
 return { total: result.count ?? 0, interacciones: (result.data as unknown as Registro[]).map(i => ({ ...i, cuenta: i.cuentas?.nombre ?? '—', personas: i.interaccion_personas.filter(p => !p.archivado && p.personas).map(p => ({ id: p.persona_id, nombre: p.personas!.nombre })), puedeEditar: roles.has('administrador') || roles.has('director') || i.creado_por === context.userId })) };
});
