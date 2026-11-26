import { createFileRoute, notFound, Link } from '@tanstack/react-router';
import { CuentaFicha } from '@/components/contacto/cuenta-ficha';
import { cuentaQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/cuentas/$cuentaId')({
 loader: async ({ context, params }) => { const [c] = await Promise.all([context.queryClient.ensureQueryData(cuentaQuery(params.cuentaId)), context.queryClient.ensureQueryData(catalogosQuery)]); if (!c) throw notFound(); return { nombre: c.cuenta.nombre }; },
 head: ({ loaderData }) => pageHead(loaderData?.nombre ?? 'Cuenta', 'Ficha de la cuenta: datos, personas y expediente.'),
 notFoundComponent: () => <div className="empty-state"><h2>No encontramos esta cuenta</h2><p>Puede estar archivada o no pertenecer a tu organización.</p><Link to="/cuentas" className="table-link">Volver a cuentas</Link></div>,
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudo abrir la cuenta</h2><p>{error instanceof Error ? error.message : 'Inténtalo de nuevo.'}</p></div>,
 component: Ficha,
});
function Ficha() { const { cuentaId } = Route.useParams(); return <CuentaFicha id={cuentaId} />; }
