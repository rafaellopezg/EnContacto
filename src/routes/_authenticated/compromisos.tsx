import { createFileRoute } from '@tanstack/react-router';
import { CompromisosPage } from '@/components/contacto/compromisos-page';
import { pageHead } from '@/lib/contacto';
import { compromisosQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
export const Route = createFileRoute('/_authenticated/compromisos')({
 head: () => pageHead('Compromisos', 'Compromisos con las cuentas clave en En Contacto.'),
 loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(compromisosQuery), context.queryClient.ensureQueryData(catalogosQuery)]),
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudieron cargar los compromisos</h2><p>{error instanceof Error ? error.message : 'Inténtalo de nuevo.'}</p></div>,
 notFoundComponent: () => <div className="empty-state"><h2>No encontrado</h2></div>,
 component: CompromisosPage,
});
