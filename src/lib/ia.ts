import { z } from 'zod';

export const funcionesIa = ['preparar_visita', 'transcribir_voz'] as const;
export type FuncionIa = typeof funcionesIa[number];
export const funcionIaLabel = { preparar_visita: 'Preparar visita', transcribir_voz: 'Transcribir nota de voz' };
export const MAX_AUDIO_SEGUNDOS = 180;
export const MAX_AUDIO_BYTES = 5_760_044;
export const MAX_TEXTO_VISITA = 30_000;
export function puedeConfigurarIa(superadmin: boolean, roles: readonly string[], propia: string, empresa: string) {
 return superadmin || (roles.includes('administrador') && propia === empresa);
}
export const configuracionIaSchema = z.object({
 organizacion_id: z.guid(), activa: z.boolean(), preparar_visita: z.boolean(), transcribir_voz: z.boolean(),
 cuota_mensual: z.number().int().min(0).max(10000),
}).refine(c => !c.activa || c.cuota_mensual > 0, 'Asigna una cuota antes de activar IA.');
export const estadoIaSchema = z.object({ activa: z.boolean(), preparar_visita: z.boolean(), transcribir_voz: z.boolean(), cuota_mensual: z.number(), consumidas: z.number(), pausa: z.string().nullable() });
export type EstadoIa = z.infer<typeof estadoIaSchema>;
const configuracionLectura = z.object({ organizacion_id: z.string(), nombre: z.string(), activa: z.boolean(), preparar_visita: z.boolean(), transcribir_voz: z.boolean(), cuota_mensual: z.number(), consumidas: z.number(), pausa: z.string().nullable() });
export type ConfiguracionIa = z.infer<typeof configuracionLectura>;
export const controlIaSchema = z.object({
 configuraciones: z.array(configuracionLectura),
 solicitudes: z.array(z.object({ id: z.string(), organizacion_id: z.string(), fecha: z.string(), empresa: z.string(), usuario: z.string(), cuenta: z.string(), funcion: z.enum(funcionesIa), modelo: z.string(), estado: z.string(), duracion_ms: z.number().nullable(), tokens_entrada: z.number().nullable(), tokens_salida: z.number().nullable(), segundos_audio: z.number().nullable(), costo_creditos: z.number().nullable(), costo_estimado: z.number().nullable(), gateway_id: z.string().nullable(), error_codigo: z.string().nullable(), evaluacion: z.string().nullable() })),
 cambios: z.array(z.object({ id: z.string(), fecha: z.string(), empresa: z.string(), usuario: z.string(), configuracion: z.object({ activa: z.boolean(), preparar_visita: z.boolean(), transcribir_voz: z.boolean(), cuota_mensual: z.number() }) })),
});
export const solicitudIaSchema = z.object({ id: z.guid(), cuentaId: z.guid(), funcion: z.enum(funcionesIa) });
export const evaluacionIaSchema = z.object({ id: z.guid(), evaluacion: z.enum(['aceptada', 'modificada', 'descartada']) });
export function estadoCuota(consumidas: number, cuota: number) {
 const disponibles = Math.max(0, cuota - consumidas);
 return { disponibles, alerta: cuota > 0 && consumidas / cuota >= .8, agotada: cuota <= 0 || consumidas >= cuota };
}
export function impedimentoIa(estado: EstadoIa | undefined, funcion: FuncionIa) {
 if (!estado) return 'Consultando disponibilidad de IA…';
 if (!estado.activa) return 'IA desactivada para esta empresa.';
 if (estado.pausa) return 'IA pausada; el superadministrador debe revisarla.';
 if (!estado[funcion]) return 'Esta función de IA está desactivada.';
 if (estadoCuota(estado.consumidas, estado.cuota_mensual).agotada) return 'Cuota mensual de IA agotada.';
 return '';
}
// Canonical PCM WAV only: the server calculates duration from actual samples,
// never from a client-supplied duration or file extension.
export function validarWav(bytes: Uint8Array) {
 if (bytes.byteLength < 46 || bytes.byteLength > MAX_AUDIO_BYTES) throw new Error('El audio debe durar entre un instante y 3 minutos.');
 const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
 const texto = (offset: number, length: number) => String.fromCharCode(...bytes.slice(offset, offset + length));
 if (texto(0, 4) !== 'RIFF' || texto(8, 4) !== 'WAVE' || texto(12, 4) !== 'fmt ' || texto(36, 4) !== 'data' || v.getUint32(16, true) !== 16 || v.getUint16(20, true) !== 1 || v.getUint16(22, true) !== 1 || v.getUint32(24, true) !== 16000 || v.getUint32(28, true) !== 32000 || v.getUint16(32, true) !== 2 || v.getUint16(34, true) !== 16 || v.getUint32(4, true) !== bytes.length - 8 || v.getUint32(40, true) !== bytes.length - 44 || (bytes.length - 44) % 2) throw new Error('Formato de audio no válido. Vuelve a grabar o cargar el archivo.');
 const segundos = (bytes.length - 44) / 32000;
 if (segundos > MAX_AUDIO_SEGUNDOS) throw new Error('El audio excede los 3 minutos.');
 return segundos;
}