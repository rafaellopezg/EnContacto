import { createFileRoute, redirect } from '@tanstack/react-router';
import { CoberturasPage } from '@/components/contacto/coberturas-page';
import { coberturasQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/coberturas')({ beforeLoad: async ({ context }) => { const me = await context.queryClient.ensureQueryData(identityQuery); if (!me.roles.some(r => r === 'administrador' || r === 'director')) throw redirect({ to: '/inicio' }); }, loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(coberturasQuery), context.queryClient.ensureQueryData(catalogosQuery)]), head: () => pageHead('Coberturas', 'Coberturas temporales de cuentas en En Contacto.'), component: CoberturasPage });
