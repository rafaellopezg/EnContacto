import { createFileRoute } from '@tanstack/react-router';
import { InteraccionesPage } from '@/components/contacto/interacciones-page';
import { pageHead } from '@/lib/contacto';
import { interaccionesQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery, cuentasQuery } from '@/lib/cuentas.queries';
import { interaccionesSearchSchema, filtrosInteracciones } from '@/lib/listas-conocimiento';
export const Route = createFileRoute('/_authenticated/interacciones')({
 head: () => pageHead('Interacciones', 'Conversaciones con cuentas y personas de tu organización en En Contacto.'),
 validateSearch: interaccionesSearchSchema,
 loaderDeps: ({ search }) => filtrosInteracciones(search),
 loader: ({ context, deps }) => Promise.all([context.queryClient.ensureQueryData(interaccionesQuery(deps)), context.queryClient.ensureQueryData(catalogosQuery), context.queryClient.ensureQueryData(cuentasQuery)]),
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudieron cargar las interacciones</h2><p>{error instanceof Error ? error.message : 'Inténtalo de nuevo.'}</p></div>,
 notFoundComponent: () => <div className="empty-state"><h2>No encontrado</h2></div>,
 component: InteraccionesPage,
});
