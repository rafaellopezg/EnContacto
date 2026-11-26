import { createFileRoute } from '@tanstack/react-router';
import { zodValidator, fallback } from '@tanstack/zod-adapter';
import { z } from 'zod';
import { PersonaForm } from '@/components/contacto/persona-form';
import { personaQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/personas/nueva')({
 validateSearch: zodValidator(z.object({ cuenta: fallback(z.string(), '').default('') })),
 loaderDeps: ({ search }) => ({ cuenta: search['cuenta'] }),
 loader: ({ context, deps }) => Promise.all([context.queryClient.ensureQueryData(personaQuery(undefined, z.guid().safeParse(deps.cuenta).success ? deps.cuenta : undefined)), context.queryClient.ensureQueryData(catalogosQuery)]),
 head: () => pageHead('Nueva persona', 'Agrega a una persona de una cuenta clave.'),
 component: Nueva,
});
function Nueva() { const { cuenta } = Route.useSearch(); const id = z.guid().safeParse(cuenta).success ? cuenta : undefined; return <PersonaForm key={id ?? 'sin'} {...(id ? { cuentaId: id } : {})} />; }
