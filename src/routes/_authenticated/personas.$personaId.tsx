import { createFileRoute, notFound } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { PersonaForm } from '@/components/contacto/persona-form';
import { personaQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/personas/$personaId')({
 loader: async ({ context, params }) => { const [p] = await Promise.all([context.queryClient.ensureQueryData(personaQuery(params.personaId)), context.queryClient.ensureQueryData(catalogosQuery)]); if (!p) throw notFound(); return { nombre: String(p.persona?.['nombre'] ?? 'Persona') }; },
 head: ({ loaderData }) => pageHead(loaderData?.nombre ?? 'Persona', 'Ficha de persona en En Contacto.'),
 notFoundComponent: () => <div className="empty-state"><h2>No encontramos a esta persona</h2></div>,
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudo abrir la ficha</h2><p>{error instanceof Error ? error.message : ''}</p></div>,
 component: Ficha,
});
function Ficha() { const { personaId } = Route.useParams(); const { data } = useSuspenseQuery(personaQuery(personaId)); return <PersonaForm key={`${personaId}-${String(data?.persona?.['actualizado_en'])}`} id={personaId} />; }
