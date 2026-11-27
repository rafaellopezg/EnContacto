import { createFileRoute, redirect } from '@tanstack/react-router';
import { TableroPage } from '@/components/contacto/tablero-page';
import { pageHead, visibleSections } from '@/lib/contacto';
import { identityQuery } from '@/lib/contacto.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { tableroQuery } from '@/lib/tablero.queries';
export const Route = createFileRoute('/_authenticated/tablero')({ beforeLoad: async ({ context }) => { const identity = await context.queryClient.ensureQueryData(identityQuery); if (!visibleSections(identity.roles).tablero) throw redirect({ to: '/inicio' }); }, loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(tableroQuery),context.queryClient.ensureQueryData(catalogosQuery)]), head: () => pageHead('Tablero de exposición', 'Salud, cobertura y conocimiento por cuenta de tu organización en En Contacto.'), component: TableroPage });
