import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

type GuardarResponsableOptions = {
 perfilId: string | null;
 correoAnterior: string;
 correoNuevo: string;
 cambiarAcceso: (id: string, correo: string) => Promise<void>;
 guardar: () => Promise<void>;
};

class ReconciliacionPendiente extends Error {}

export async function conEdicionExclusiva<T>(bloquear: () => Promise<void>, liberar: () => Promise<void>, editar: () => Promise<T>): Promise<T> {
 await bloquear();
 let reconciliado = true;
 try { return await editar(); }
 catch (cause) { reconciliado = !(cause instanceof ReconciliacionPendiente); throw cause; }
 finally { if (reconciliado) await liberar(); }
}

// Auth and PostgreSQL cannot share a transaction; undo Auth if the app save fails.
export async function guardarResponsable(options: GuardarResponsableOptions) {
 const { perfilId, correoAnterior, correoNuevo, cambiarAcceso, guardar } = options;
 const cambiaCorreo = perfilId !== null && correoAnterior.toLowerCase() !== correoNuevo.toLowerCase();
 if (cambiaCorreo) await cambiarAcceso(perfilId, correoNuevo);
 try {
  await guardar();
 } catch (cause) {
  if (cambiaCorreo) {
   try { await cambiarAcceso(perfilId, correoAnterior); }
   catch { throw new ReconciliacionPendiente('No se pudo restaurar el correo de acceso. La edición quedó bloqueada para evitar cambios adicionales hasta reconciliar el acceso.'); }
  }
  throw cause;
 }
}

async function eliminarArchivosTenant(admin: SupabaseClient<Database>, organizacionId: string) {
 const bucket = admin.storage.from('adjuntos');
 const carpetas = [organizacionId];
 for (let indice = 0; indice < carpetas.length; indice++) {
  const carpeta = carpetas[indice]!;
  const rutas: string[] = [];
  let offset = 0;
  while (true) {
   const { data, error } = await bucket.list(carpeta, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } });
   if (error) throw new Error('No se pudieron consultar los archivos del tenant.');
   if (!data?.length) break;
   for (const item of data) {
    const ruta = `${carpeta}/${item.name}`;
    if (item.id === null) carpetas.push(ruta);
    else rutas.push(ruta);
   }
   if (data.length < 100) break;
   offset += data.length;
  }
  for (let indice = 0; indice < rutas.length; indice += 100) {
   const { error } = await bucket.remove(rutas.slice(indice, indice + 100));
   if (error) throw new Error('No se pudieron eliminar todos los archivos del tenant.');
  }
 }
}

async function eliminarAccesosTenant(admin: SupabaseClient<Database>, perfiles: string[]) {
 let fallos = 0;
 for (const perfil of perfiles) {
  try {
   const { error } = await admin.auth.admin.deleteUser(perfil);
   if (error && error.status !== 404 && error.code !== 'user_not_found') fallos++;
  } catch { fallos++; }
 }
 return fallos;
}

/** La base ya quedó limpia; este paso es reintentable y conserva el manifiesto hasta terminar. */
export async function completarLimpiezaTenant(admin: SupabaseClient<Database>, organizacionId: string, perfiles: string[]) {
 const pendientes: string[] = [];
 try { await eliminarArchivosTenant(admin, organizacionId); }
 catch { pendientes.push('archivos almacenados'); }
 const accesosFallidos = await eliminarAccesosTenant(admin, perfiles);
 if (accesosFallidos > 0) pendientes.push(`${accesosFallidos} acceso${accesosFallidos === 1 ? '' : 's'} anterior${accesosFallidos === 1 ? '' : 'es'}`);
 if (pendientes.length) {
  throw new Error(`La información principal ya se eliminó, pero falta retirar ${pendientes.join(' y ')}. Vuelve a intentarlo para completar la limpieza.`);
 }
 const { error } = await admin.rpc('finalizar_limpieza_tenant', { _org: organizacionId });
 if (error) throw new Error('La limpieza terminó, pero falta cerrar su registro interno. Vuelve a intentarlo para confirmar el cierre.');
}