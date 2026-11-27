import { createFileRoute, redirect } from '@tanstack/react-router';
import { CuentaForm } from '@/components/contacto/cuenta-form';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/cuentas/nueva')({ beforeLoad: async ({ context }) => { const me = await context.queryClient.ensureQueryData(identityQuery); if (!me.roles.some(r => r !== 'ejecutivo')) throw redirect({ to: '/cuentas' }); }, loader: ({ context }) => context.queryClient.ensureQueryData(catalogosQuery), head: () => pageHead('Nueva cuenta', 'Da de alta una cuenta clave en En Contacto.'), component: () => <CuentaForm /> });
