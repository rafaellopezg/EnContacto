import { createFileRoute } from '@tanstack/react-router';
import { PersonasList } from '@/components/contacto/personas-list';
import { personasQuery } from '@/lib/cuentas.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/personas/')({
 loader: ({ context }) => context.queryClient.ensureQueryData(personasQuery),
 head: () => pageHead('Personas', 'Personas de las cuentas clave en En Contacto.'),
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudieron cargar las personas</h2><p>{error instanceof Error ? error.message : ''}</p></div>,
 notFoundComponent: () => <div className="empty-state"><h2>No encontrado</h2></div>,
 component: PersonasList,
});
