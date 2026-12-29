import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { cuentaSchema, relacionSchema, personaSchema, coberturaSchema, esMiCuenta, validarImportacion, filasAGuardar, hoyMx, type ImportContext } from './cuentas';
import { avisarCuentasAgregadas } from './cuentas-avisos.server';

type Db = { message: string; code?: string; details?: string } | null;
function amigable(error: Db, fallback: string): never {
 const m = `${error?.message ?? ''} ${error?.details ?? ''}`;
 if (error?.code === '23505') {
  if (m.includes('cuentas_nombre_unico')) throw new Error('Ya existe una cuenta con ese nombre.');
  if (m.includes('rfc')) throw new Error('Ya existe una cuenta con ese RFC.');
  if (m.includes('id_erp')) throw new Error('Ya existe una cuenta con ese ID del ERP.');
  if (m.includes('personas_correo_unico')) throw new Error('Ya existe una persona con ese correo laboral.');
 }
 if (error?.code === '23514') {
  if (m.includes('rfc')) throw new Error('El RFC no tiene el formato del SAT.');
  if (m.includes('cuentas_check')) throw new Error('El respaldo debe ser distinto del titular.');
  if (m.includes('coberturas_check')) throw new Error('Revisa las fechas y que quien cubre sea distinto del ausente.');
 }
 if (error?.code === 'P0001' && error.message) throw new Error(error.message);
 if (error?.code === '42501') throw new Error('No tienes permiso para hacer este cambio.');
 throw new Error(fallback);
}
async function misRoles(sb: any, userId: string) { const { data } = await sb.from('usuario_roles').select('rol').eq('perfil_id', userId).eq('archivado', false); return new Set<string>((data ?? []).map((r: { rol: string }) => r.rol)); }

async function leerCatalogoCuenta(sb: SupabaseClient<Database>, tabla: 'relaciones_cuenta' | 'etapas_relacion') {
 const registros: { id: string; nombre: string; clave: string | null; archivado: boolean }[] = [];
 for (;;) {
  const { data, error } = await sb.from(tabla).select('id,nombre,clave,archivado').order('id').range(registros.length, registros.length + 499);
  if (error) throw new Error('No fue posible cargar relaciones y etapas.');
  if (!data.length) return registros.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es-MX'));
  registros.push(...data);
 }
}

export const getCatalogos = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const sb = context.supabase;
 const [ind, gir, zon, gru, est, usr, relaciones, etapas] = await Promise.all([
  sb.from('industrias').select('id,nombre').eq('archivado', false).order('nombre'),
  sb.from('giros').select('id,nombre,industria_id').eq('archivado', false).order('nombre'),
  sb.from('zonas').select('id,nombre').eq('archivado', false).order('nombre'),
  sb.from('grupos').select('id,nombre').eq('archivado', false).order('nombre'),
  sb.from('estados_mx').select('id,nombre').eq('archivado', false).order('nombre'),
  sb.from('profiles').select('id,nombre,correo,activo').eq('archivado', false).order('nombre'),
  leerCatalogoCuenta(sb, 'relaciones_cuenta'),
  leerCatalogoCuenta(sb, 'etapas_relacion'),
 ]);
 if (ind.error || gir.error || zon.error || gru.error || est.error || usr.error) throw new Error('No fue posible cargar los catálogos.');
 return { industrias: ind.data, giros: gir.data, zonas: zon.data, grupos: gru.data, estados: est.data.map(e => e.nombre), usuarios: usr.data, relaciones, etapas };
});

export const listCuentas = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const sb = context.supabase;
 const refresh = await sb.rpc('actualizar_salud_inicial');
 if (refresh.error) throw new Error('No fue posible actualizar la salud de las cuentas.');
 const [cu, co] = await Promise.all([
  sb.from('cuentas').select('id,nombre,rfc,id_erp,industria_id,giro,grupo_id,zona_id,estado,potencial_rango,estado_salud,motivo_salud,titular_id,respaldo_id,fecha_ultimo_contacto,relacion_id').eq('archivado', false).order('nombre'),
  sb.from('coberturas').select('ausente_id,cubre_id,fecha_inicio,fecha_fin,archivado').eq('archivado', false),
 ]);
 if (cu.error || co.error) throw new Error('No fue posible cargar las cuentas.');
 const hoy = hoyMx();
 return cu.data.map(c => ({ ...c, mia: esMiCuenta(c, context.userId, co.data, hoy) }));
});

export const getCuenta = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ id: z.guid() }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase;
 const refresh = await sb.rpc('actualizar_salud_inicial');
 if (refresh.error) throw new Error('No fue posible actualizar la salud de la cuenta.');
 const { data: cuenta, error } = await sb.from('cuentas').select('*').eq('id', data.id).eq('archivado', false).maybeSingle();
 if (error) throw new Error('No fue posible cargar la cuenta.');
 if (!cuenta) return null;
 const [per, trx, cob, puede, roles] = await Promise.all([
  sb.from('personas').select('id,nombre,puesto,area,rol_compra,influencia,postura,estado,foto_url').eq('cuenta_id', data.id).eq('archivado', false).order('nombre'),
  sb.from('transacciones').select('id,tipo,descripcion,monto,fecha,estado').eq('cuenta_id', data.id).eq('archivado', false).order('fecha', { ascending: false }),
  sb.from('coberturas').select('id,ausente_id,cubre_id,fecha_inicio,fecha_fin,motivo,archivado').eq('archivado', false).in('ausente_id', [cuenta.titular_id, cuenta.respaldo_id].filter((x): x is string => Boolean(x))),
  sb.rpc('puede_editar_cuenta', { _cuenta_id: data.id }),
  misRoles(sb, context.userId),
 ]);
 const ids = (per.data ?? []).map(p => p.id);
 const rel = ids.length ? await sb.from('relaciones_internas').select('id,persona_id,perfil_id,nombre,fuerza').in('persona_id', ids).eq('archivado', false) : { data: [], error: null };
 if (per.error || trx.error || cob.error || rel.error) throw new Error('No fue posible cargar la cuenta.');
 const hoy = hoyMx();
 const gestor = roles.has('administrador') || roles.has('director');
 return { cuenta, personas: per.data, relaciones: rel.data ?? [], transacciones: trx.data, coberturas: cob.data.filter(c => c.fecha_inicio <= hoy && c.fecha_fin >= hoy), permisos: { editarCuenta: gestor || roles.has('analista') || (Boolean(puede.data) && cuenta.creado_por === context.userId), agregarPersona: gestor || roles.has('analista') || Boolean(puede.data), reasignar: gestor, enCartera: Boolean(puede.data) } };
});

export const saveCuenta = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => cuentaSchema.parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const roles = await misRoles(sb, context.userId);
 const { id, ...campos } = data;
 if (id) {
  const { data: actual } = await sb.from('cuentas').select('titular_id,respaldo_id').eq('id', id).single();
  const upd: Record<string, unknown> = { ...campos };
  if (!roles.has('administrador') && !roles.has('director')) { delete upd['titular_id']; delete upd['respaldo_id']; if (actual && (actual.titular_id !== campos.titular_id || actual.respaldo_id !== campos.respaldo_id)) throw new Error('Solo un director o administrador puede cambiar titular y respaldo.'); }
  const { data: r, error } = await sb.from('cuentas').update(upd as never).eq('id', id).select('id').maybeSingle();
  if (error) amigable(error, 'No se pudo guardar la cuenta.'); if (!r) throw new Error('No tienes permiso para editar esta cuenta.');
  return { id };
 }
 if (!['administrador', 'director', 'analista'].some(r => roles.has(r))) throw new Error('Solo administradores, directores y analistas dan de alta cuentas.');
 const { data: org } = await sb.rpc('mi_organizacion');
 const { data: r, error } = await sb.from('cuentas').insert({ ...campos, organizacion_id: org as string, creado_por: context.userId, estado_salud: 'verde' }).select('id,nombre').single();
 if (error || !r) amigable(error, 'No se pudo crear la cuenta.');
 await avisarCuentasAgregadas(sb, { cuentas: [r], organizacionId: org as string, creadoPor: context.userId, origen: 'manual', claveEvento: r.id });
 return { id: r.id };
});

export const reasignarCuenta = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ id: z.guid(), titular_id: z.guid(), respaldo_id: z.guid().nullable() }).refine(v => v.titular_id !== v.respaldo_id, 'El respaldo debe ser distinto del titular').parse(d)).handler(async ({ data, context }) => {
 const roles = await misRoles(context.supabase, context.userId);
 if (!roles.has('administrador') && !roles.has('director')) throw new Error('Solo un director o administrador puede reasignar cuentas.');
 const { data: r, error } = await context.supabase.from('cuentas').update({ titular_id: data.titular_id, respaldo_id: data.respaldo_id }).eq('id', data.id).select('id').maybeSingle();
 if (error) amigable(error, 'No se pudo reasignar la cuenta.'); if (!r) throw new Error('No tienes permiso para reasignar esta cuenta.');
 return { ok: true };
});

export const crearGrupo = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ nombre: z.string().trim().min(2).max(120) }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const { data: org } = await sb.rpc('mi_organizacion');
 const { data: r, error } = await sb.from('grupos').insert({ nombre: data.nombre, organizacion_id: org as string, creado_por: context.userId }).select('id,nombre').single();
 if (error || !r) amigable(error, 'No se pudo crear el grupo.');
 return r;
});

export const getPersona = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ id: z.guid().optional(), cuentaId: z.guid().optional() }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const roles = await misRoles(sb, context.userId);
 let persona = null as null | Record<string, any>;
 if (data.id) { const { data: p, error } = await sb.from('personas').select('*').eq('id', data.id).eq('archivado', false).maybeSingle(); if (error) throw new Error('No fue posible cargar la persona.'); if (!p) return null; persona = p; }
 const cuentaId = (persona?.['cuenta_id'] as string | undefined) ?? data.cuentaId;
 const [cuentas, companeros, rel] = await Promise.all([
  sb.from('cuentas').select('id,nombre').eq('archivado', false).order('nombre'),
  cuentaId ? sb.from('personas').select('id,nombre').eq('cuenta_id', cuentaId).eq('archivado', false).order('nombre') : Promise.resolve({ data: [], error: null }),
  data.id ? sb.from('relaciones_internas').select('id,perfil_id,nombre,fuerza,creado_por').eq('persona_id', data.id).eq('archivado', false) : Promise.resolve({ data: [], error: null }),
 ]);
 const puede = cuentaId ? (await sb.rpc('puede_editar_cuenta', { _cuenta_id: cuentaId })).data : false;
 const gestor = ['administrador', 'director', 'analista'].some(r => roles.has(r));
 const dependientes: Pick<Database['public']['Tables']['personas']['Row'], 'id' | 'nombre' | 'area' | 'puesto' | 'rol_compra' | 'influencia' | 'postura' | 'estado' | 'foto_url'>[] = [];
 const relacionesDependientes: Pick<Database['public']['Tables']['relaciones_internas']['Row'], 'id' | 'persona_id' | 'nombre' | 'perfil_id' | 'fuerza'>[] = [];
 if (data.id) {
  let offset = 0;
  for (;;) {
   const pagina = await sb.from('personas').select('id,nombre,area,puesto,rol_compra,influencia,postura,estado,foto_url').eq('reporta_a_id', data.id).eq('archivado', false).order('nombre').order('id').range(offset, offset + 199);
   if (pagina.error) throw new Error('No fue posible cargar las personas que le reportan.');
   if (!pagina.data?.length) break;
   dependientes.push(...pagina.data);
   let offsetRelaciones = 0;
   for (;;) {
     const relaciones = await sb.from('relaciones_internas').select('id,persona_id,nombre,perfil_id,fuerza').in('persona_id', pagina.data.map(p => p.id)).eq('archivado', false).order('id').range(offsetRelaciones, offsetRelaciones + 199);
     if (relaciones.error) throw new Error('No fue posible cargar quién conoce a las personas que le reportan.');
     if (!relaciones.data?.length) break;
     relacionesDependientes.push(...relaciones.data);
     offsetRelaciones += relaciones.data.length;
   }
   offset += pagina.data.length;
  }
 }
 return { persona, cuentas: cuentas.data ?? [], companeros: (companeros.data ?? []).filter(p => p.id !== data.id), relaciones: rel.data ?? [], dependientes, relacionesDependientes, permisos: { editar: gestor || (Boolean(puede) && (!persona || persona['creado_por'] === context.userId)), relacionar: gestor || Boolean(puede), salud: roles.has('administrador') || roles.has('director') }, yo: context.userId };
});

export const savePersona = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => personaSchema.parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const { id, ...campos } = data;
 if (id) { const { data: r, error } = await sb.from('personas').update(campos).eq('id', id).select('id').maybeSingle(); if (error) amigable(error, 'No se pudo guardar la persona.'); if (!r) throw new Error('No tienes permiso para editar esta persona.'); return { id }; }
 const { data: org } = await sb.rpc('mi_organizacion');
 const { data: r, error } = await sb.from('personas').insert({ ...campos, organizacion_id: org as string, creado_por: context.userId }).select('id').single();
 if (error || !r) amigable(error, 'No se pudo crear la persona.');
 return { id: r.id };
});

export const saveRelacion = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => relacionSchema.parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase;
 if (data.id) { const { data: r, error } = await sb.from('relaciones_internas').update(data.archivar ? { archivado: true } : { fuerza: data.fuerza, nombre: data.nombre }).eq('id', data.id).eq('persona_id', data.persona_id).select('id').maybeSingle(); if (error) amigable(error, 'No se pudo guardar la relación.'); if (!r) throw new Error('No tienes permiso para cambiar esta relación.'); return { ok: true }; }
 const { data: org, error: orgError } = await sb.rpc('mi_organizacion');
 if (orgError || !org) throw new Error('No fue posible verificar tu empresa.');
 const { data: r, error } = await sb.from('relaciones_internas').insert({ persona_id: data.persona_id, nombre: data.nombre, fuerza: data.fuerza, organizacion_id: org, creado_por: context.userId }).select('id').single();
 if (error || !r) amigable(error, 'No se pudo guardar la relación.');
 return { ok: true, id: r.id };
});

export const listCoberturas = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const roles = await misRoles(context.supabase, context.userId);
 if (!roles.has('administrador') && !roles.has('director')) throw new Error('Solo directores y administradores pueden consultar todas las coberturas.');
 const { data, error } = await context.supabase.from('coberturas').select('id,ausente_id,cubre_id,fecha_inicio,fecha_fin,motivo,archivado').eq('archivado', false).order('fecha_inicio', { ascending: false });
 if (error) throw new Error('No fue posible cargar las coberturas.');
 return data;
});
export const saveCobertura = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => coberturaSchema.parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; const { data: org } = await sb.rpc('mi_organizacion');
 const { error } = await sb.from('coberturas').insert({ ...data, organizacion_id: org as string, creado_por: context.userId });
 if (error) amigable(error, 'No se pudo crear la cobertura. Solo directores y administradores pueden hacerlo.');
 return { ok: true };
});
export const archivarCobertura = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ id: z.guid() }).parse(d)).handler(async ({ data, context }) => {
 const { data: r, error } = await context.supabase.from('coberturas').update({ archivado: true }).eq('id', data.id).select('id').maybeSingle();
 if (error || !r) amigable(error, 'No se pudo terminar la cobertura.');
 return { ok: true };
});

async function leerImportacion(query: any) {
 const filas: any[] = [];
 for (;;) {
  const { data, error } = await query.order('id').range(filas.length, filas.length + 499);
  if (error) return { data: [], error };
  if (!data?.length) return { data: filas, error: null };
  filas.push(...data);
 }
}
async function contextoImportacion(sb: any): Promise<ImportContext> {
 const [cu, pe, ind, gir, gru, zon, usr, admin, etapas] = await Promise.all([
  leerImportacion(sb.from('cuentas').select('id,nombre,rfc,id_erp')), leerImportacion(sb.from('personas').select('correo_laboral').not('correo_laboral', 'is', null)),
  leerImportacion(sb.from('industrias').select('id,nombre').eq('archivado', false)), leerImportacion(sb.from('giros').select('id,nombre,industria_id').eq('archivado', false)),
  leerImportacion(sb.from('grupos').select('id,nombre').eq('archivado', false)), leerImportacion(sb.from('zonas').select('id,nombre').eq('archivado', false)),
  leerImportacion(sb.from('profiles').select('id,correo').eq('activo', true).eq('archivado', false)),
  sb.rpc('administrador_importacion'),
  leerCatalogoCuenta(sb, 'etapas_relacion'),
 ]);
 if ([cu, pe, ind, gir, gru, zon, usr, admin].some(r => r.error)) throw new Error('No fue posible preparar la importación.');
 return { etapas: etapas.filter(e => !e.archivado), cuentas: cu.data, correosPersonas: pe.data.map((p: { correo_laboral: string }) => p.correo_laboral.toLowerCase()), industrias: ind.data, giros: gir.data, grupos: gru.data, zonas: zon.data, usuarios: usr.data, administrador: admin.data?.[0] ?? null };
}
const filasSchema = z.object({ tipo: z.enum(['cuentas', 'personas']), filas: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()]))).max(2000) });
async function puedeImportar(sb: any, userId: string) { const r = await misRoles(sb, userId); if (!r.has('administrador') && !r.has('analista')) throw new Error('Solo administradores y analistas pueden importar.'); }

export const previsualizarImportacion = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => filasSchema.parse(d)).handler(async ({ data, context }) => {
 await puedeImportar(context.supabase, context.userId);
 return validarImportacion(data.tipo, data.filas, await contextoImportacion(context.supabase)).map(f => ({ ...f, registro: f.registro ? true : null }));
});
export const confirmarImportacion = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => filasSchema.extend({ omitirInvalidos: z.boolean() }).parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase; await puedeImportar(sb, context.userId);
 const filas = validarImportacion(data.tipo, data.filas, await contextoImportacion(sb));
 const guardar = filasAGuardar(filas, data.omitirInvalidos);
 const { data: org, error: orgError } = await sb.rpc('mi_organizacion');
 if (orgError || !org) throw new Error('No fue posible verificar tu empresa.');
 let creadas = 0; const ids: string[] = []; const cuentasCreadas: { id: string; nombre: string }[] = []; const errores: { fila: number; mensaje: string }[] = [];
 for (const f of guardar) {
  const base = { ...f.registro, organizacion_id: org as string, creado_por: context.userId };
  const { data: id, error } = data.tipo === 'cuentas' ? await sb.rpc('importar_cuenta', { _datos: f.registro as never, _industria: f.datos['industria'] ?? '', _grupo: f.datos['grupo'] ?? '', _titular_vacio: !f.datos['correo_titular'] }) : await sb.from('personas').insert(base as never);
  if (error) { try { amigable(error, 'No se pudo guardar'); } catch (e) { errores.push({ fila: f.fila, mensaje: e instanceof Error ? e.message : 'No se pudo guardar' }); } } else { creadas++; if (typeof id === 'string') { ids.push(id); if (data.tipo === 'cuentas') cuentasCreadas.push({ id, nombre: String(f.datos['nombre'] ?? 'Cuenta sin nombre') }); } }
 }
 const primera = cuentasCreadas[0]; const ultima = cuentasCreadas[cuentasCreadas.length - 1];
 if (primera && ultima) await avisarCuentasAgregadas(sb, { cuentas: cuentasCreadas, organizacionId: org as string, creadoPor: context.userId, origen: 'importacion', claveEvento: `${primera.id}-${cuentasCreadas.length}-${ultima.id}` });
 const omitidas = filas.filter(f => f.duplicado).length;
 return { creadas, omitidas, conError: filas.length - creadas - omitidas, errores, ids };
});

export const listPersonas = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const sb = context.supabase;
 const [pe, cu] = await Promise.all([
  sb.from('personas').select('id,nombre,puesto,area,cuenta_id,rol_compra,influencia,postura,estado,correo_laboral,fecha_ultimo_contacto').eq('archivado', false).order('nombre'),
  sb.from('cuentas').select('id,nombre').eq('archivado', false),
 ]);
 if (pe.error || cu.error) throw new Error('No fue posible cargar las personas.');
 const nombres = new Map(cu.data.map(c => [c.id, c.nombre]));
 return pe.data.map(p => ({ ...p, cuenta: nombres.get(p.cuenta_id) ?? null }));
});
