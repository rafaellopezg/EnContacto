import { createFileRoute } from '@tanstack/react-router';
import { RazonesPage } from '@/components/contacto/razones-page';
import { pageHead } from '@/lib/contacto';
import { razonesQuery } from '@/lib/conocimiento.queries';
export const Route = createFileRoute('/_authenticated/inicio')({
 head: () => pageHead('Inicio', 'Razones para contactar hoy a tus cuentas.'),
 loader: ({ context }) => context.queryClient.ensureQueryData(razonesQuery),
 errorComponent: ({ error }) => <div className="empty-state"><h2>No se pudo cargar tu inicio</h2><p>{error instanceof Error ? error.message : 'Inténtalo de nuevo.'}</p></div>,
 notFoundComponent: () => <div className="empty-state"><h2>No encontrado</h2></div>,
 component: RazonesPage,
});
