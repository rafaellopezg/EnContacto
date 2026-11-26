import { createFileRoute, redirect } from '@tanstack/react-router';
import { UsoNotasPage } from '@/components/contacto/uso-notas-page';
import { pageHead } from '@/lib/contacto';
import { identityQuery } from '@/lib/contacto.queries';
import { usoNotasQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
export const Route = createFileRoute('/_authenticated/uso-notas')({
 head: () => pageHead('Uso de notas', 'Qué notas se usaron o descartaron.'),
 beforeLoad: async ({ context }) => { const id = await context.queryClient.ensureQueryData(identityQuery); if (!id.roles.some(r => r !== 'ejecutivo')) throw redirect({ to: '/notas' }); },
 loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(usoNotasQuery), context.queryClient.ensureQueryData(catalogosQuery)]),
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudo cargar</h2><p>{error instanceof Error ? error.message : 'Inténtalo de nuevo.'}</p></div>,
 notFoundComponent: () => <div className="empty-state"><h2>No encontrado</h2></div>,
 component: UsoNotasPage,
});
