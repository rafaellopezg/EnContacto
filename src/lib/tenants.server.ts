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