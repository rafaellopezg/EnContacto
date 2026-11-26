import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { CuentaForm } from '@/components/contacto/cuenta-form';
import { cuentaQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/cuentas/$cuentaId_/editar')({
 loader: async ({ context, params }) => { const [c] = await Promise.all([context.queryClient.ensureQueryData(cuentaQuery(params.cuentaId)), context.queryClient.ensureQueryData(catalogosQuery)]); if (!c) throw notFound(); if (!c.permisos.editarCuenta) throw redirect({ to: '/cuentas/$cuentaId', params: { cuentaId: params.cuentaId } }); },
 head: () => pageHead('Editar cuenta', 'Actualiza los datos de la cuenta.'),
 notFoundComponent: () => <div className="empty-state"><h2>No encontramos esta cuenta</h2></div>,
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudo abrir la cuenta</h2><p>{error instanceof Error ? error.message : ''}</p></div>,
 component: Editar,
});
function Editar() { const { cuentaId } = Route.useParams(); const { data } = useSuspenseQuery(cuentaQuery(cuentaId)); return data ? <CuentaForm key={data.cuenta.actualizado_en} cuenta={data.cuenta} /> : null; }
