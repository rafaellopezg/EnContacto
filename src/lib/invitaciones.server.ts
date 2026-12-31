import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { enviarInvitacion } from './resend.server';

export async function enviarInvitacionResend(input: {
 admin: SupabaseClient<Database>;
 correo: string;
 origen: string;
 tipo: 'invite' | 'recovery';
 idempotencia: string;
}) {
 const { data, error } = await input.admin.auth.admin.generateLink({
  type: input.tipo,
  email: input.correo,
  options: { redirectTo: `${input.origen}/invitacion` },
 });
 const enlace = data?.properties?.action_link;
 if (error || !enlace) throw new Error('No se pudo preparar el enlace de invitación.');
 try {
  await enviarInvitacion({ correo: input.correo, origen: input.origen, enlace, idempotencia: input.idempotencia });
 } catch {
  throw new Error('No se pudo enviar la invitación por correo.');
 }
}
