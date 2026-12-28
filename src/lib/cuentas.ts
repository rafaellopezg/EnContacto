import { z } from 'zod';
export const RFC_REGEX = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
export const rangos = ['alto', 'medio', 'bajo'] as const;
export const salud = ['verde', 'amarillo', 'rojo'] as const;
export const rolesCompra = ['decisor_economico', 'tecnico', 'usuario', 'aliado', 'bloqueador'] as const;
export const influencias = ['alta', 'media', 'baja'] as const;
export const posturas = ['promotor', 'neutral', 'detractor'] as const;
export const estadosPersona = ['activa', 'cambio_puesto', 'salio_empresa'] as const;
export const etapas = ['Prospecto', 'En desarrollo', 'Relación consolidada', 'En riesgo'] as const;
export const labels: Record<string, string> = { alto: 'Alto', medio: 'Medio', bajo: 'Bajo', alta: 'Alta', media: 'Media', baja: 'Baja', verde: 'Sana', amarillo: 'En observación', rojo: 'En riesgo', decisor_economico: 'Decisor económico', tecnico: 'Técnico', usuario: 'Usuario', aliado: 'Aliado', bloqueador: 'Bloqueador', promotor: 'Promotor', neutral: 'Neutral', detractor: 'Detractor', activa: 'Activa', cambio_puesto: 'Cambió de puesto', salio_empresa: 'Salió de la empresa' };
export const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const opt = (max: number) => z.string().trim().max(max).optional().transform(v => v ? v : null);
const optUuid = z.union([z.guid(), z.literal(''), z.null()]).optional().transform(v => v ? v : null);
const url = (msg: string) => z.string().trim().max(500).optional().transform(v => v ? v : null).refine(v => v === null || /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v), msg);

export const relacionSchema = z.object({
 id: z.guid().optional(), persona_id: z.guid(), nombre: z.string().trim().min(1, 'Escribe el nombre de quien la conoce').max(160), fuerza: z.number().int().min(1).max(5), archivar: z.boolean().default(false),
});

export const cuentaSchema = z.object({
 id: z.guid().optional(),
 nombre: z.string().trim().min(2, 'Escribe el nombre de la cuenta').max(160),
 grupo_id: optUuid, id_erp: opt(60),
 rfc: z.string().trim().max(13).optional().transform(v => v ? v.toUpperCase() : null).refine(v => v === null || RFC_REGEX.test(v), 'El RFC no tiene el formato del SAT (12 o 13 caracteres)'),
 sitio_web: url('Escribe un sitio web válido que empiece con https://'),
 industria_id: z.guid('Selecciona la industria'), giro: opt(500), giro_id: optUuid, zona_id: optUuid,
 pais: z.string().trim().min(2).max(80).default('México'), estado: opt(80), municipio: opt(120),
 calle_numero: opt(200), colonia: opt(120), codigo_postal: opt(10),
 titular_id: z.guid('Selecciona el titular'), respaldo_id: optUuid,
 relacion_id: optUuid, etapa_relacion_id: optUuid,
 etapa_relacion: opt(500), valor_estimado_anual: z.number().nonnegative().max(1e13).nullable().optional().transform(v => v ?? null),
 potencial: opt(4000), potencial_rango: z.enum(rangos).default('medio'),
 dias_sin_contacto: z.number().int().min(1, 'Los días sin contacto deben ser al menos 1').max(3650).default(30),
}).refine(c => !c.respaldo_id || c.respaldo_id !== c.titular_id, { message: 'El respaldo debe ser distinto del titular', path: ['respaldo_id'] });
export type CuentaInput = z.input<typeof cuentaSchema>;

export const personaSchema = z.object({
 id: z.guid().optional(), cuenta_id: z.guid('Selecciona la cuenta'),
 nombre: z.string().trim().min(2, 'Escribe el nombre').max(160), puesto: z.string().trim().min(2, 'Escribe el puesto').max(160),
 area: opt(120), reporta_a_id: optUuid,
 correo_laboral: z.string().trim().max(254).optional().transform(v => v ? v.toLowerCase() : null).refine(v => v === null || z.email().safeParse(v).success, 'Escribe un correo laboral válido'),
 telefono_laboral: opt(40), linkedin_url: url('Escribe un enlace de LinkedIn válido'), foto_url: url('Escribe un enlace de foto válido'),
 institucion_estudios: opt(160), dia_nacimiento: z.number().int().min(1).max(31).nullable().optional().transform(v => v ?? null), mes_nacimiento: z.number().int().min(1).max(12).nullable().optional().transform(v => v ?? null),
 rol_compra: z.enum(rolesCompra).nullable().optional().transform(v => v ?? null), influencia: z.enum(influencias).nullable().optional().transform(v => v ?? null), postura: z.enum(posturas).nullable().optional().transform(v => v ?? null),
 resultado_que_busca: opt(2000), ganancia_profesional: opt(2000), preferencias_trato: opt(2000),
 estado: z.enum(estadosPersona).default('activa'), fecha_ultimo_contacto: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().transform(v => v ?? null),
});
export type PersonaInput = z.input<typeof personaSchema>;

export const coberturaSchema = z.object({ ausente_id: z.guid('Selecciona a la persona ausente'), cubre_id: z.guid('Selecciona quién cubre'), fecha_inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de inicio inválida'), fecha_fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha de fin inválida'), motivo: opt(300) })
 .refine(c => c.fecha_fin >= c.fecha_inicio, { message: 'La fecha de fin debe ser igual o posterior al inicio', path: ['fecha_fin'] })
 .refine(c => c.ausente_id !== c.cubre_id, { message: 'Quien cubre debe ser distinto de la persona ausente', path: ['cubre_id'] });

/** Fecha de hoy (aaaa-mm-dd) en America/Mexico_City. */
export function hoyMx(d: Date = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
/** Días calendario transcurridos; sin fecha de contacto no hay un valor calculable. */
export function diasDesdeContacto(ultimoContacto: string | null, hoy: string = hoyMx()): number | null {
 if (!ultimoContacto) return null;
 const dias = (Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${ultimoContacto}T00:00:00Z`)) / 86_400_000;
 return Number.isFinite(dias) ? dias : null;
}
export function coberturaVigente(c: { fecha_inicio: string; fecha_fin: string; archivado?: boolean }, fecha: string = hoyMx()) { return !c.archivado && fecha >= c.fecha_inicio && fecha <= c.fecha_fin; }
/** Mismo criterio que la base de datos: titular, respaldo o cobertura vigente sobre alguno de ellos. */
export function esMiCuenta(cuenta: { titular_id: string; respaldo_id: string | null }, yo: string, coberturas: { ausente_id: string; cubre_id: string; fecha_inicio: string; fecha_fin: string; archivado?: boolean }[], fecha: string = hoyMx()) {
 if (cuenta.titular_id === yo || cuenta.respaldo_id === yo) return true;
 return coberturas.some(c => c.cubre_id === yo && coberturaVigente(c, fecha) && (c.ausente_id === cuenta.titular_id || c.ausente_id === cuenta.respaldo_id));
}

// ---------- Importación ----------
export const columnasCuentas = ['nombre', 'id_erp', 'rfc', 'industria', 'giro', 'grupo', 'sitio_web', 'potencial', 'rango_potencial', 'zona', 'pais', 'estado', 'municipio', 'calle_numero', 'colonia', 'codigo_postal', 'valor_estimado_anual', 'etapa', 'correo_titular', 'correo_respaldo', 'dias_sin_contacto'] as const;
export const columnasPersonas = ['nombre_cuenta', 'nombre', 'puesto', 'area', 'correo_laboral', 'telefono_laboral', 'rol_compra', 'influencia', 'postura', 'linkedin', 'institucion_estudios', 'dia_nacimiento', 'mes_nacimiento'] as const;
export type TipoImport = 'cuentas' | 'personas';
type Named = { id: string; nombre: string };
export type ImportContext = { etapas?: Named[]; cuentas: { id: string; nombre: string; rfc: string | null; id_erp: string | null }[]; correosPersonas: string[]; industrias: Named[]; giros: (Named & { industria_id: string })[]; grupos: Named[]; zonas: Named[]; usuarios: { id: string; correo: string }[]; administrador?: { id: string; correo: string } | null };
export type FilaImport = { fila: number; datos: Record<string, string>; errores: string[]; avisos: string[]; duplicado: string | null; omitible: boolean; registro: Record<string, unknown> | null };
// Identificador exclusivo para validar catálogos pendientes; el RPC lo reemplaza antes de guardar.
const CATALOGO_PENDIENTE = '00000000-0000-0000-0000-000000000000';
const norm = (v: unknown) => String(v ?? '').trim();
const key = (v: string) => v.trim().toLowerCase();
const byName = (list: Named[], name: string) => list.find(x => key(x.nombre) === key(name));
const fromLabel = (value: string, allowed: readonly string[]) => { const k = key(value).replace(/\s+/g, '_').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return allowed.find(a => a === k || key(labels[a] ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '') === key(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')); };
const num = (v: string) => v === '' ? null : Number(v.replace(/[$,\s]/g, ''));

export function validarImportacion(tipo: TipoImport, filas: Record<string, unknown>[], ctx: ImportContext): FilaImport[] {
 const vistos = { nombres: new Set<string>(), rfc: new Set<string>(), erp: new Set<string>(), correos: new Set<string>() };
 return filas.map((raw, i) => {
  const datos: Record<string, string> = {}; for (const [k, v] of Object.entries(raw)) datos[key(k)] = norm(v);
  const d = (k: string) => datos[k] ?? '';
  const errores: string[] = []; const avisos: string[] = []; let duplicado: string | null = null; let omitible = false; let registro: Record<string, unknown> | null = null;
  if (tipo === 'cuentas') {
   const industria = byName(ctx.industrias, d('industria'));
   if (d('industria') && (d('industria').length < 2 || d('industria').length > 500)) errores.push('La industria debe tener entre 2 y 500 caracteres');
   else if (d('industria') && !industria) avisos.push(`Se creará la industria "${d('industria')}"`);
   const grupo = d('grupo') ? byName(ctx.grupos, d('grupo')) : undefined;
   if (d('grupo') && (d('grupo').length < 2 || d('grupo').length > 500)) errores.push('El grupo debe tener entre 2 y 500 caracteres');
   else if (d('grupo') && !grupo) avisos.push(`Se creará el grupo "${d('grupo')}"`);
   const etapa = d('etapa') && ctx.etapas ? byName(ctx.etapas, d('etapa')) : undefined;
   if (d('etapa') && ctx.etapas && !etapa) errores.push(`La etapa "${d('etapa')}" no existe o está archivada; agrégala en Catálogos`);
   const zona = d('zona') ? byName(ctx.zonas, d('zona')) : undefined; if (d('zona') && !zona) errores.push(`La zona "${d('zona')}" no existe`);
   const titular = d('correo_titular') ? ctx.usuarios.find(u => key(u.correo) === key(d('correo_titular'))) : ctx.administrador;
   if (!titular) errores.push(d('correo_titular') ? `No hay un usuario activo con el correo ${d('correo_titular')}` : 'No hay un administrador activo para asignarlo como titular');
   else if (!d('correo_titular')) avisos.push(`Titular: administrador ${titular.correo}`);
   const respaldo = d('correo_respaldo') ? ctx.usuarios.find(u => key(u.correo) === key(d('correo_respaldo'))) : undefined; if (d('correo_respaldo') && !respaldo) errores.push(`No hay un usuario activo con el correo ${d('correo_respaldo')}`);
   const rfc = d('rfc').toUpperCase(); if (rfc && !RFC_REGEX.test(rfc)) { errores.push('RFC con formato inválido'); omitible = true; }
   const rango = d('rango_potencial') ? fromLabel(d('rango_potencial'), rangos) : 'medio'; if (!rango) errores.push('Rango de potencial inválido (alto, medio o bajo)');
   const n = key(d('nombre'));
   if (n && (ctx.cuentas.some(c => key(c.nombre) === n) || vistos.nombres.has(n))) duplicado = 'Ya existe una cuenta con este nombre';
   else if (rfc && (ctx.cuentas.some(c => c.rfc?.toUpperCase() === rfc) || vistos.rfc.has(rfc))) duplicado = 'Ya existe una cuenta con este RFC';
   else if (d('id_erp') && (ctx.cuentas.some(c => c.id_erp && key(c.id_erp) === key(d('id_erp'))) || vistos.erp.has(key(d('id_erp'))))) duplicado = 'Ya existe una cuenta con este ID del ERP';
   if (n) vistos.nombres.add(n); if (rfc) vistos.rfc.add(rfc); if (d('id_erp')) vistos.erp.add(key(d('id_erp')));
   const candidato = { nombre: d('nombre'), id_erp: d('id_erp'), rfc: omitible && rfc && !RFC_REGEX.test(rfc) ? '' : rfc, industria_id: industria?.id ?? (d('industria') ? CATALOGO_PENDIENTE : ''), giro: d('giro'), giro_id: null, grupo_id: grupo?.id ?? (d('grupo') ? CATALOGO_PENDIENTE : null), sitio_web: d('sitio_web'), potencial: d('potencial'), potencial_rango: rango ?? 'medio', zona_id: zona?.id ?? null, pais: d('pais') || 'México', estado: d('estado'), municipio: d('municipio'), calle_numero: d('calle_numero'), colonia: d('colonia'), codigo_postal: d('codigo_postal'), valor_estimado_anual: num(d('valor_estimado_anual')), etapa_relacion: etapa?.nombre ?? d('etapa'), titular_id: titular?.id ?? '', respaldo_id: respaldo?.id ?? null, dias_sin_contacto: num(d('dias_sin_contacto')) ?? 30 };
   const parsed = cuentaSchema.safeParse(candidato);
   if (!parsed.success) for (const issue of parsed.error.issues) { const m = issue.message.startsWith('Invalid') ? `Campo ${String(issue.path[0])} inválido` : issue.message; if (!errores.includes(m) && !(issue.path[0] === 'titular_id' && !titular) && !(issue.path[0] === 'industria_id' && d('industria') && !industria)) errores.push(issue.path[0] === 'industria_id' ? 'Falta la industria' : m); }
   else registro = parsed.data;
  } else {
   const cuenta = ctx.cuentas.find(c => key(c.nombre) === key(d('nombre_cuenta'))); if (!cuenta) errores.push(d('nombre_cuenta') ? `La cuenta "${d('nombre_cuenta')}" no existe` : 'Falta el nombre de la cuenta');
   const correo = key(d('correo_laboral'));
   if (correo && (ctx.correosPersonas.includes(correo) || vistos.correos.has(correo))) duplicado = 'Ya existe una persona con este correo laboral';
   if (correo) vistos.correos.add(correo);
   const rol = d('rol_compra') ? fromLabel(d('rol_compra'), rolesCompra) : null; if (d('rol_compra') && !rol) errores.push('Rol en la relación inválido');
   const inf = d('influencia') ? fromLabel(d('influencia'), influencias) : null; if (d('influencia') && !inf) errores.push('Influencia inválida');
   const pos = d('postura') ? fromLabel(d('postura'), posturas) : null; if (d('postura') && !pos) errores.push('Postura inválida');
   const parsed = personaSchema.safeParse({ cuenta_id: cuenta?.id ?? '', nombre: d('nombre'), puesto: d('puesto'), area: d('area'), correo_laboral: d('correo_laboral'), telefono_laboral: d('telefono_laboral'), rol_compra: rol, influencia: inf, postura: pos, linkedin_url: d('linkedin'), institucion_estudios: d('institucion_estudios'), dia_nacimiento: num(d('dia_nacimiento')), mes_nacimiento: num(d('mes_nacimiento')) });
   if (!parsed.success) for (const issue of parsed.error.issues) { if (issue.path[0] === 'cuenta_id') continue; const m = issue.message.startsWith('Invalid') || issue.message.startsWith('Too') ? `Campo ${String(issue.path[0])} inválido` : issue.message; if (!errores.includes(m)) errores.push(m); }
   else registro = parsed.data;
  }
  if (errores.length && !omitible) registro = null;
  if (omitible && errores.length && errores.some(e => !e.startsWith('RFC'))) { omitible = false; registro = null; }
  return { fila: i + 2, datos, errores, avisos, duplicado, omitible, registro };
 });
}
/** Filas que se guardarán: sin duplicado y sin errores; las omitibles solo si el usuario decide omitir el dato inválido. */
export function filasAGuardar(filas: FilaImport[], omitirInvalidos: boolean) { return filas.filter(f => f.registro && !f.duplicado && (f.errores.length === 0 || (f.omitible && omitirInvalidos))); }
