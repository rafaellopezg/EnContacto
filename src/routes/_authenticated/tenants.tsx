import { createFileRoute, redirect } from '@tanstack/react-router';
import { TenantsPage } from '@/components/contacto/tenants-page';
import { identityQuery } from '@/lib/contacto.queries';
import { tenantsQuery } from '@/lib/tenants.queries';
import { pageHead } from '@/lib/contacto';

export const Route = createFileRoute('/_authenticated/tenants')({
 beforeLoad: async ({ context }) => {
  const identity = await context.queryClient.ensureQueryData(identityQuery);
  if (!identity.superadmin) throw redirect({ to: '/inicio' });
 },
 loader: ({ context }) => context.queryClient.ensureQueryData(tenantsQuery),
 head: () => pageHead('Tenants', 'Crea y administra espacios aislados para las pruebas de tus clientes en En Contacto.'),
 component: TenantsPage,
});
