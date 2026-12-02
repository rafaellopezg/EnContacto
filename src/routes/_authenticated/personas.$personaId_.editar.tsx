import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { PersonaForm } from '@/components/contacto/persona-form';
import { personaQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/personas/$personaId_/editar')({
 loader: async ({ context, params }) => { const [p] = await Promise.all([context.queryClient.ensureQueryData(personaQuery(params.personaId)), context.queryClient.ensureQueryData(catalogosQuery)]); if (!p?.persona) throw notFound(); if (!p.permisos.editar) throw redirect({ to: '/personas/$personaId', params: { personaId: params.personaId } }); return { nombre: String(p.persona['nombre'] ?? 'Persona') }; },
 head: ({ loaderData }) => pageHead(`Editar a ${loaderData?.nombre ?? 'persona'}`, 'Actualiza los datos de la persona.'),
 notFoundComponent: () => <div className="empty-state"><h2>No encontramos a esta persona</h2></div>,
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudo abrir la edición</h2><p>{error instanceof Error ? error.message : ''}</p></div>,
 component: Editar,
});
function Editar() { const { personaId } = Route.useParams(); const { data } = useSuspenseQuery(personaQuery(personaId)); return data ? <PersonaForm key={`${personaId}-${String(data.persona?.['actualizado_en'])}`} id={personaId} /> : null; }
