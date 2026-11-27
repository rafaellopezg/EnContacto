import { createFileRoute, redirect } from '@tanstack/react-router';
import { EmptyPage } from '@/components/contacto/empty-page';
import { pageHead, visibleSections } from '@/lib/contacto';
import { identityQuery } from '@/lib/contacto.queries';
export const Route = createFileRoute('/_authenticated/administracion')({ beforeLoad: async ({ context }) => { const identity = await context.queryClient.ensureQueryData(identityQuery); if (!visibleSections(identity.roles).administracion) throw redirect({ to: '/inicio' }); }, head: () => pageHead('Administración', 'Administración de tu organización en En Contacto.'), component: () => <EmptyPage section="Administración" /> });
