import { createFileRoute } from '@tanstack/react-router';
import { NotasPage } from '@/components/contacto/notas';
import { pageHead } from '@/lib/contacto';
import { notasQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
export const Route = createFileRoute('/_authenticated/notas')({
 head: () => pageHead('Notas', 'Notas de tu organización en En Contacto.'),
 loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(notasQuery), context.queryClient.ensureQueryData(catalogosQuery)]),
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudieron cargar las notas</h2><p>{error instanceof Error ? error.message : 'Inténtalo de nuevo.'}</p></div>,
 notFoundComponent: () => <div className="empty-state"><h2>No encontrado</h2></div>,
 component: NotasPage,
});
