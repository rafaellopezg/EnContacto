type GuardarResponsableOptions = {
 perfilId: string | null;
 correoAnterior: string;
 correoNuevo: string;
 cambiarAcceso: (id: string, correo: string) => Promise<void>;
 guardar: () => Promise<void>;
};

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
   catch { throw new Error('No se guardaron los datos de la empresa y no se pudo restaurar el correo de acceso. Reintenta con el correo nuevo para sincronizarlo.'); }
  }
  throw cause;
 }
}