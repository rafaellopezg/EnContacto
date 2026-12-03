import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { aperturaFiltroSchema, catalogoSchema } from './administracion';

export const registrarApertura = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ evento: z.guid(), tipo: z.enum(['cuentas', 'personas', 'notas']), id: z.guid() }).parse(d)).handler(async ({ data, context }) => {
 const { error } = await context.supabase.rpc('registrar_apertura', { _evento: data.evento, _tipo: data.tipo, _id: data.id });
 if (error) throw new Error('No se pudo registrar la apertura de la ficha.');
 return { ok: true };
});
export const listarCatalogosAdmin = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data, error } = await context.supabase.rpc('listar_catalogos_admin');
 if (error) throw new Error('Solo el administrador puede consultar los catálogos.');
 return data;
});
export const guardarCatalogoAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => catalogoSchema.parse(d)).handler(async ({ data, context }) => {
 // PostgreSQL accepts a null ID for inserts; generated RPC types omit SQL nullability.
 const { data: id, error } = await context.supabase.rpc('guardar_catalogo_admin', { _catalogo: data.catalogo, _id: data.id as string, _nombre: data.nombre, _archivado: data.archivado, ...(data.industria_id ? { _industria: data.industria_id } : {}), ...(data.aplica_a ? { _aplica: data.aplica_a } : {}), _orden: data.orden });
 if (error) throw new Error(error.message);
 return { id };
});
export const listarAperturas = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => aperturaFiltroSchema.parse(d)).handler(async ({ data, context }) => {
 const sb = context.supabase;
 const admin = await sb.rpc('tiene_rol', { _rol: 'administrador' });
 if (admin.error || !admin.data) throw new Error('Solo el administrador puede consultar el registro.');
 let q = sb.from('aperturas_ficha').select('id,fecha,entidad_tipo,entidad_id,nombre_ficha,perfil_id,profiles(nombre)', { count: 'exact' });
 if (!data.orden) q = q.order('fecha', { ascending: false }).order('id');
 else {
  const asc = data.orden.dir === 'asc';
  if (data.orden.col === 'fecha') q = q.order('fecha', { ascending: asc });
  else if (data.orden.col === 'usuario') q = q.order('nombre', { ascending: asc, foreignTable: 'profiles' });
  else if (data.orden.col === 'tipo') q = q.order('entidad_tipo', { ascending: asc });
  else q = q.order('nombre_ficha', { ascending: asc });
  q = q.order('id', { ascending: asc });
 }
 if (data.usuario) q = q.eq('perfil_id', z.guid().parse(data.usuario));
 if (data.tipo) q = q.eq('entidad_tipo', data.tipo);
 if (data.desde) q = q.gte('fecha', `${z.iso.date().parse(data.desde)}T00:00:00-06:00`);
 if (data.hasta) q = q.lte('fecha', `${z.iso.date().parse(data.hasta)}T23:59:59.999-06:00`);
 if (data.buscar.trim()) q = q.ilike('nombre_ficha', `%${data.buscar.trim().replace(/[%_]/g, '')}%`);
 const limite = data.exportar ? 5000 : 50;
 q = q.range(data.pagina * limite, data.pagina * limite + limite - 1);
 const { data: rows, count, error } = await q;
 if (error) throw new Error('No fue posible cargar el registro.');
 return { rows, total: count ?? 0 };
});
