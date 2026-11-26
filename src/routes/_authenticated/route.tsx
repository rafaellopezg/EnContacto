import { createFileRoute, redirect } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { AppShell } from '@/components/contacto/app-shell';
import { identityQuery } from '@/lib/contacto.queries';
export const Route = createFileRoute('/_authenticated')({
 ssr: false,
 beforeLoad: async () => {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw redirect({ to: '/auth' });
  const { data: profile } = await supabase.from('profiles').select('activo,password_definida').eq('id', data.user.id).maybeSingle();
  if (!profile?.activo) throw redirect({ to: '/auth' });
  if (!profile.password_definida) throw redirect({ to: '/invitacion' });
 },
 loader: ({ context }) => context.queryClient.ensureQueryData(identityQuery),
 component: AppShell,
});
