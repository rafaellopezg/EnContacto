import { createFileRoute, redirect } from '@tanstack/react-router';
import { EmptyPage } from '@/components/contacto/empty-page';
import { pageHead, visibleSections } from '@/lib/contacto';
import { identityQuery } from '@/lib/contacto.queries';
export const Route = createFileRoute('/_authenticated/tablero')({ beforeLoad: async ({ context }) => { const identity = await context.queryClient.ensureQueryData(identityQuery); if (!visibleSections(identity.roles).tablero) throw redirect({ to: '/inicio' }); }, head: () => pageHead('Tablero', 'Tablero de tu organización en Contacto.'), component: () => <EmptyPage section="Tablero" /> });
