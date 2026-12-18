import { createFileRoute } from '@tanstack/react-router';
import { NotasPage } from '@/components/contacto/notas';
import { pageHead } from '@/lib/contacto';
import { notasRangoQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { notasSearchSchema, fechaFiltro } from '@/lib/listas-conocimiento';
export const Route = createFileRoute('/_authenticated/notas')({
 head: () => pageHead('Notas', 'Notas de tu organización en En Contacto.'),
 validateSearch: notasSearchSchema,
 loaderDeps: ({ search }) => ({ desde: fechaFiltro(search.desde), hasta: fechaFiltro(search.hasta) }),
 loader: ({ context, deps }) => Promise.all([context.queryClient.ensureQueryData(notasRangoQuery(deps.desde, deps.hasta)), context.queryClient.ensureQueryData(catalogosQuery)]),
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudieron cargar las notas</h2><p>{error instanceof Error ? error.message : 'Inténtalo de nuevo.'}</p></div>,
 notFoundComponent: () => <div className="empty-state"><h2>No encontrado</h2></div>,
 component: NotasPage,
});
