import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { configuracionIaSchema, controlIaSchema, estadoIaSchema, evaluacionIaSchema } from './ia';

export const getEstadoIa = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data, error } = await context.supabase.rpc('estado_ia');
 if (error) throw new Error('No se pudo consultar la disponibilidad de IA.');
 return estadoIaSchema.parse(data);
});
export const getControlIa = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ organizacion_id: z.guid().optional() }).parse(d)).handler(async ({ data, context }) => {
 const result = await context.supabase.rpc('consultar_control_ia', data.organizacion_id ? { _org: data.organizacion_id } : {});
 if (result.error) throw new Error(result.error.message);
 return controlIaSchema.parse(result.data);
});
export const guardarConfiguracionIa = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => configuracionIaSchema.parse(d)).handler(async ({ data, context }) => {
 const { error } = await context.supabase.rpc('configurar_ia', { _org: data.organizacion_id, _activa: data.activa, _visita: data.preparar_visita, _voz: data.transcribir_voz, _cuota: data.cuota_mensual });
 if (error) throw new Error(error.message);
 return { ok: true };
});
export const evaluarIa = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => evaluacionIaSchema.parse(d)).handler(async ({ data, context }) => {
 const { error } = await context.supabase.rpc('evaluar_ia', { _id: data.id, _evaluacion: data.evaluacion });
 if (error) throw new Error(error.message);
 return { ok: true };
});