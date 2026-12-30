import { z } from 'zod';

export const tiposNota = ['noticia_industria', 'noticia_empresa', 'competidor', 'cambio_persona', 'historia_relacion', 'como_compra', 'preferencias', 'riesgo', 'ventaja_competitiva', 'criterio'] as const;
export const tipoNotaLabel: Record<string, string> = { noticia_industria: 'Noticia de industria', noticia_empresa: 'Noticia de empresa', competidor: 'Competidor', cambio_persona: 'Cambio de persona', historia_relacion: 'Historia de la relación', como_compra: 'Cómo compra', preferencias: 'Preferencias', riesgo: 'Riesgo', ventaja_competitiva: 'Ventaja competitiva', criterio: 'Criterio' };
export const tiposValidables = ['historia_relacion', 'como_compra', 'preferencias', 'ventaja_competitiva'] as const;
export const estadosRiesgo = ['abierto', 'en_atencion', 'cerrado'] as const;
export const estadoNotaSchema = z.enum(['activa', 'inactiva']);
export type EstadoNota = z.infer<typeof estadoNotaSchema>;
export const riesgoLabel: Record<string, string> = { abierto: 'Abierto', en_atencion: 'En atención', cerrado: 'Cerrado' };
export const tiposInteraccion = ['reunion', 'llamada', 'correo', 'visita', 'mensaje'] as const;
export const interaccionLabel: Record<string, string> = { reunion: 'Reunión', llamada: 'Llamada', correo: 'Correo', visita: 'Visita', mensaje: 'Mensaje' };
export const estadosTransaccion = ['cotizada', 'ganada', 'entregada', 'perdida'] as const;
export type EstadoTransaccion = typeof estadosTransaccion[number];
export const transaccionLabel: Record<string, string> = { cotizada: 'Cotizada', ganada: 'Ganada', entregada: 'Entregada', perdida: 'Perdida', cotizacion: 'Cotización', venta: 'Venta' };
export const compromisoLabel: Record<string, string> = { pendiente: 'Pendiente', cumplido: 'Cumplido', vencido: 'Vencido' };
export const cumplirCompromisoSchema = z.object({
 id: z.guid(),
 evidencia: z.string().trim().min(5, 'Describe la evidencia de cumplimiento').max(2000, 'La evidencia no puede superar 2000 caracteres'),
});
export const DIAS_DESACTUALIZADA = 90;

const dia = (s: string) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
export const diasEntre = (desde: string, hasta: string) => Math.round((dia(hasta) - dia(desde)) / 86_400_000);
export const sumarDias = (f: string, n: number) => new Date(dia(f) + n * 86_400_000).toISOString().slice(0, 10);

/** Días que faltan para la fecha límite; negativos cuando la fecha ya quedó atrás. */
export const diasParaFechaLimite = (fechaLimite: string, hoy: string = hoyLocal()) => diasEntre(hoy, fechaLimite);

/** Un compromiso pendiente pasa a vencido solo cuando hoy ya es posterior a su fecha límite. */
export function estadoCompromiso(estado: string, fechaLimite: string, hoy: string) { return estado === 'pendiente' && fechaLimite < hoy ? 'vencido' : estado; }

/** En una ficha de persona solo aparecen sus compromisos; sin persona se conserva la lista de cuenta. */
export function filtrarCompromisosPersona<T extends { persona_id: string | null }>(compromisos: T[], personaId?: string): T[] {
 return personaId ? compromisos.filter(c => c.persona_id === personaId) : compromisos;
}

/** En una ficha de persona solo aparecen las interacciones en las que participó; la cuenta conserva todas. */
export function filtrarInteraccionesPersona<T extends { personas: string[] }>(interacciones: T[], personaId?: string): T[] {
 return personaId ? interacciones.filter(i => i.personas.includes(personaId)) : interacciones;
}

/** Los cuestionarios de cuenta y de persona son independientes. */
export function filtrarPreguntasBitacora<T extends { origen: string }>(preguntas: T[], personaId?: string): T[] {
 return preguntas.filter(p => personaId ? p.origen === 'persona' : p.origen !== 'persona');
}

/** Plantilla que corresponde a la relación: clientes y proveedores tienen la suya; "otros" no tiene. Una relación sin clave la creó el administrador y no se puede descartar como cliente. */
export function plantillaDeRelacion(clave: string | null | undefined): 'plantilla' | 'proveedor' | null {
 return !clave || clave === 'cliente' ? 'plantilla' : clave === 'proveedor' ? 'proveedor' : null;
}
/** Conserva las preguntas propias de la cuenta y de personas, y solo la plantilla de su relación. */
export function filtrarPreguntasRelacion<T extends { origen: string }>(preguntas: T[], claveRelacion: string | null | undefined): T[] {
 const plantilla = plantillaDeRelacion(claveRelacion);
 return preguntas.filter(p => (p.origen !== 'plantilla' && p.origen !== 'proveedor') || p.origen === plantilla);
}

export const actividadesCuenta = ['Retener', 'Continuidad', 'Crecer', 'Recuperar'] as const;
export const areasProveedor = ['Dependencia', 'Desempeño', 'Riesgo', 'Negociación', 'Desarrollo'] as const;
export const temasPersona = ['Poder', 'Resultados', 'Motivación', 'Relación', 'Trato', 'Trayectoria'] as const;
const etiquetasPregunta = [...actividadesCuenta, ...areasProveedor, ...temasPersona];
/** La actividad (clientes), el área (proveedores) o el tema (personas) se guarda al inicio del texto ("Retener: ¿…?") para poder editarla en Catálogos. */
export function separarActividad(texto: string): { actividad: typeof etiquetasPregunta[number] | null; pregunta: string } {
 const actividad = etiquetasPregunta.find(a => texto.toLowerCase().startsWith(`${a.toLowerCase()}:`)) ?? null;
 return { actividad, pregunta: actividad ? texto.slice(actividad.length + 1).trim() : texto };
}

/** Respuestas cuya pregunta ya no está vigente: se siguen mostrando, solo de lectura. */
export function respuestasAnteriores<R extends { pregunta_id: string; persona_id: string | null }, P extends { id: string; texto: string; origen: string }>(respuestas: R[], vigentes: { id: string }[], todas: P[], personaId?: string): (R & { texto: string })[] {
 const activas = new Set(vigentes.map(p => p.id)); const porId = new Map(filtrarPreguntasBitacora(todas, personaId).map(p => [p.id, p.texto]));
 return respuestas.flatMap(r => { const texto = porId.get(r.pregunta_id); return texto === undefined || activas.has(r.pregunta_id) || (personaId && r.persona_id !== personaId) ? [] : [{ ...r, texto }]; });
}

const siguientes: Record<EstadoTransaccion, EstadoTransaccion[]> = { cotizada: ['ganada', 'perdida'], ganada: ['entregada'], entregada: [], perdida: [] };
export function estadosPosibles(actual?: EstadoTransaccion | null): EstadoTransaccion[] { return actual ? [actual, ...siguientes[actual]] : [...estadosTransaccion]; }
/** Devuelve el error de la transición o null. La razón es obligatoria al ganar o perder. */
export function errorTransaccion(anterior: EstadoTransaccion | null, nuevo: EstadoTransaccion, razonId: string | null | undefined) {
 if (anterior && anterior !== nuevo && !siguientes[anterior].includes(nuevo)) return `No se puede pasar de ${transaccionLabel[anterior]?.toLowerCase()} a ${transaccionLabel[nuevo]?.toLowerCase()}.`;
 if (nuevo !== 'cotizada' && !razonId) return 'Elige la razón principal para marcarla como ganada o perdida.';
 return null;
}

export function validacionNota(tipo: string, fecha: string | null, hoy: string) {
 if (!(tiposValidables as readonly string[]).includes(tipo) || !fecha) return null;
 const dias = diasEntre(fecha, hoy); return { dias, desactualizada: dias > DIAS_DESACTUALIZADA };
}

/** Próximo cumpleaños (día y mes, sin año) en los próximos `dias` días; devuelve la fecha o null. */
export function proximoCumple(diaN: number | null, mes: number | null, hoy: string, dias = 7) {
 if (!diaN || !mes) return null;
 for (let i = 0; i <= dias; i++) { const f = sumarDias(hoy, i); if (Number(f.slice(5, 7)) === mes && Number(f.slice(8, 10)) === diaN) return f; }
 return null;
}

const guid = z.guid();
const hoyLocal = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
export const interaccionSchema = z.object({
 cuenta_id: guid,
 personas: z.array(guid).min(1, 'Elige al menos una persona'),
 fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha').refine(f => f <= hoyLocal(), 'La fecha no puede ser futura'),
 que_paso: z.string().trim().max(8000).optional().default(''),
 nota_voz_url: z.string().max(500).nullable().optional(),
 tipo: z.enum(tiposInteraccion).nullable().optional(),
 nota_origen_id: guid.nullable().optional(),
 compromisos: z.array(z.object({ descripcion: z.string().trim().min(2, 'Describe el compromiso').max(500), responsable_id: guid, fecha_limite: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha límite') })).default([]),
 respuesta: z.object({ pregunta_id: guid, contenido: z.string().trim().min(1).max(4000), persona_id: guid.nullable().optional() }).nullable().optional(),
 posturas: z.array(z.object({ persona_id: guid, postura: z.enum(['promotor', 'neutral', 'detractor']) })).default([]),
}).refine(v => v.que_paso.length > 0 || Boolean(v.nota_voz_url), { message: 'Escribe qué pasó o graba una nota de voz', path: ['que_paso'] });

export const notaSchema = z.object({
 tipo: z.enum(tiposNota), titulo: z.string().trim().min(2, 'Escribe un título').max(200), contenido: z.string().trim().max(8000).optional().default(''),
 fuente: z.string().trim().max(200).optional().default(''), enlace: z.union([z.literal(''), z.url({ protocol: /^https?$/, message: 'El enlace debe empezar con http:// o https://' })]).optional().default(''),
 industrias: z.array(guid).default([]), cuentas: z.array(guid).default([]), personas: z.array(guid).default([]),
}).refine(v => v.industrias.length + v.cuentas.length + v.personas.length > 0, { message: 'Liga la nota al menos a una industria, cuenta o persona', path: ['cuentas'] });

export type CuentaPermisoNota = { id: string; titular_id: string; respaldo_id: string | null };

/**
 * Las cuentas y personas ya llegan filtradas por RLS. La autorización final se repite
 * en el RPC editar_nota para que un enlace directo no pueda saltarse esta regla.
 */
export function puedeEditarNota(
 roles: ReadonlySet<string>,
 usuarioId: string,
 nota: { cuentas?: string[]; personas?: string[] },
 cuentas: CuentaPermisoNota[],
 personas: { id: string; cuenta_id: string }[],
): boolean {
 if (roles.has('administrador') || roles.has('director') || roles.has('analista')) return true;
 if (!roles.has('ejecutivo')) return false;
 const propias = new Set(cuentas.filter(c => c.titular_id === usuarioId || c.respaldo_id === usuarioId).map(c => c.id));
 if ((nota.cuentas ?? []).some(id => propias.has(id))) return true;
 const cuentaDePersona = new Map(personas.map(p => [p.id, p.cuenta_id]));
 return (nota.personas ?? []).some(id => {
  const cuentaId = cuentaDePersona.get(id);
  return cuentaId !== undefined && propias.has(cuentaId);
 });
}

export const transaccionSchema = z.object({
 id: guid.optional(), cuenta_id: guid, tipo: z.enum(['cotizacion', 'venta']), linea_producto_id: guid.nullable(), descripcion: z.string().trim().max(2000).nullable(),
 monto: z.number({ message: 'Escribe el monto' }).min(0, 'El monto no puede ser negativo'), fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha'), estado: z.enum(estadosTransaccion),
 razon_id: guid.nullable(), por_que_creemos: z.string().trim().max(4000).nullable(), que_mas_pudo_pasar: z.string().trim().max(4000).nullable(),
});

export type Razon = { clave: string; tipo: 'nota' | 'compromiso' | 'sin_contacto' | 'cambio' | 'cumpleanos'; fecha: string; titulo: string; detalle?: string; cuentaId: string; cuentaNombre: string; personaId: string | null; personaNombre: string | null; notaId?: string; estadoNota?: string; nuevo: boolean };
export const razonLabel: Record<Razon['tipo'], string> = { nota: 'Nota nueva', compromiso: 'Compromiso', sin_contacto: 'Sin contacto', cambio: 'Cambio de persona', cumpleanos: 'Cumpleaños' };

/** Nota nueva usa la misma condición que la etiqueta nuevo, incluso tras marcar la visita. */
export function filtrarRazones(razones: Razon[], cuenta: string, tipo: string, nuevasAlCargar: ReadonlySet<string>, estadoNota: string = ''): Razon[] {
 return razones.filter(r => (!cuenta || r.cuentaId === cuenta) && (!tipo || r.tipo === tipo) && (tipo !== 'nota' || r.nuevo || nuevasAlCargar.has(r.clave)) && (!estadoNota || r.tipo !== 'nota' || (r.estadoNota ?? 'activa') === estadoNota));
}

type P = { id: string; nombre: string; cuenta_id: string; estado: string; fecha_ultimo_contacto: string | null; dia_nacimiento: number | null; mes_nacimiento: number | null; influencia: string | null; actualizado_en: string };
type C = { id: string; nombre: string; industria_id: string | null; dias_sin_contacto: number };
export type RazonesInput = {
 hoy: string; cuentas: C[]; personas: P[];
 notas: { id: string; titulo: string; tipo: string; estado?: string; creado_en: string; cuentas: string[]; personas: string[]; industrias: string[] }[];
 compromisos: { id: string; descripcion: string; cuenta_id: string; persona_id: string | null; fecha_limite: string; estado: string }[];
 notasAtendidas: string[]; vistas: string[]; diasNotaNueva?: number;
};
const pesoInfluencia: Record<string, number> = { alta: 0, media: 1, baja: 2 };

/** Construye las razones para contactar hoy de las cuentas en cartera, ordenadas por fecha. */
export function construirRazones(i: RazonesInput): Razon[] {
 const cuentas = new Map(i.cuentas.map(c => [c.id, c])); const vistas = new Set(i.vistas); const atendidas = new Set(i.notasAtendidas);
 const personas = i.personas.filter(p => cuentas.has(p.cuenta_id)); const porId = new Map(personas.map(p => [p.id, p]));
 const sugerida = (cuentaId: string) => personas.filter(p => p.cuenta_id === cuentaId && p.estado === 'activa').sort((a, b) => (pesoInfluencia[a.influencia ?? ''] ?? 3) - (pesoInfluencia[b.influencia ?? ''] ?? 3) || a.nombre.localeCompare(b.nombre))[0] ?? null;
 const out: Omit<Razon, 'nuevo'>[] = []; const limiteNota = sumarDias(i.hoy, -(i.diasNotaNueva ?? 30));
 for (const n of i.notas) {
  if (atendidas.has(n.id) || n.creado_en.slice(0, 10) < limiteNota) continue;
  const pares = new Map<string, string | null>();
  for (const pid of n.personas) { const p = porId.get(pid); if (p && !pares.has(p.cuenta_id)) pares.set(p.cuenta_id, p.id); }
  for (const cid of n.cuentas) if (cuentas.has(cid) && !pares.has(cid)) pares.set(cid, null);
  for (const c of i.cuentas) if (c.industria_id && n.industrias.includes(c.industria_id) && !pares.has(c.id)) pares.set(c.id, null);
  for (const [cid, pid] of pares) { const c = cuentas.get(cid); if (!c) continue; const p = pid ? porId.get(pid) : sugerida(cid); out.push({ clave: `nota:${n.id}:${cid}`, tipo: 'nota', fecha: n.creado_en.slice(0, 10), titulo: n.titulo, detalle: n.tipo, cuentaId: cid, cuentaNombre: c.nombre, personaId: p?.id ?? null, personaNombre: p?.nombre ?? null, notaId: n.id, estadoNota: n.estado ?? 'activa' }); }
 }
 const limiteCompromiso = sumarDias(i.hoy, 7);
 for (const k of i.compromisos) { const c = cuentas.get(k.cuenta_id); const estado = estadoCompromiso(k.estado, k.fecha_limite, i.hoy); if (!c || estado === 'cumplido' || k.fecha_limite > limiteCompromiso) continue; const p = k.persona_id ? porId.get(k.persona_id) ?? null : sugerida(c.id); out.push({ clave: `compromiso:${k.id}`, tipo: 'compromiso', fecha: k.fecha_limite, titulo: k.descripcion, detalle: estado === 'vencido' ? 'Vencido' : 'Vence pronto', cuentaId: c.id, cuentaNombre: c.nombre, personaId: p?.id ?? null, personaNombre: p?.nombre ?? null }); }
 for (const p of personas) {
  const c = cuentas.get(p.cuenta_id)!;
  if (p.estado === 'activa') { const sin = p.fecha_ultimo_contacto ? diasEntre(p.fecha_ultimo_contacto, i.hoy) : null; if (sin === null || sin > c.dias_sin_contacto) out.push({ clave: `sin_contacto:${p.id}:${p.fecha_ultimo_contacto ?? 'nunca'}`, tipo: 'sin_contacto', fecha: p.fecha_ultimo_contacto ? sumarDias(p.fecha_ultimo_contacto, c.dias_sin_contacto + 1) : i.hoy, titulo: sin === null ? `Sin interacciones registradas con ${p.nombre}` : `${sin} días sin contacto con ${p.nombre}`, detalle: `Umbral de la cuenta: ${c.dias_sin_contacto} días`, cuentaId: c.id, cuentaNombre: c.nombre, personaId: p.id, personaNombre: p.nombre }); }
  else { const f = p.actualizado_en.slice(0, 10); if (f >= sumarDias(i.hoy, -30)) out.push({ clave: `cambio:${p.id}:${p.estado}`, tipo: 'cambio', fecha: f, titulo: `${p.nombre} ${p.estado === 'salio_empresa' ? 'salió de la empresa' : 'cambió de puesto'}`, cuentaId: c.id, cuentaNombre: c.nombre, personaId: p.id, personaNombre: p.nombre }); }
  const cumple = proximoCumple(p.dia_nacimiento, p.mes_nacimiento, i.hoy); if (cumple && p.estado !== 'salio_empresa') out.push({ clave: `cumpleanos:${p.id}:${cumple}`, tipo: 'cumpleanos', fecha: cumple, titulo: `Cumpleaños de ${p.nombre}`, cuentaId: c.id, cuentaNombre: c.nombre, personaId: p.id, personaNombre: p.nombre });
 }
 return out.map(r => ({ ...r, nuevo: !vistas.has(r.clave) })).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo));
}

const fechaIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha');
export const editarInteraccionSchema = z.object({ id: z.guid(), fecha: fechaIso, tipo: z.enum(tiposInteraccion), que_paso: z.string().trim().max(8000) });
export const editarCompromisoSchema = z.object({ id: z.guid(), descripcion: z.string().trim().min(2, 'Describe el compromiso').max(500), responsable_id: z.guid(), fecha_limite: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha límite') });
export const crearCompromisoSchema = z.object({ cuenta_id: z.guid('Elige la cuenta'), persona_id: guid.nullable().default(null), descripcion: z.string().trim().min(2, 'Describe el compromiso').max(500), responsable_id: z.guid('Elige el responsable'), fecha_limite: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha límite') });
