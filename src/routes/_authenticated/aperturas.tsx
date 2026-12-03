import { createFileRoute, redirect } from '@tanstack/react-router';
import { AperturasPage } from '@/components/contacto/aperturas-page';
import { identityQuery } from '@/lib/contacto.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { aperturasQuery } from '@/lib/administracion.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/aperturas')({ beforeLoad: async ({ context }) => { const me = await context.queryClient.ensureQueryData(identityQuery); if (!me.roles.includes('administrador')) throw redirect({ to: '/inicio' }); }, loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(aperturasQuery()), context.queryClient.ensureQueryData(catalogosQuery)]), head: () => pageHead('Registro de aperturas', 'Consulta las aperturas de fichas de tu organización en En Contacto.'), component: AperturasPage });