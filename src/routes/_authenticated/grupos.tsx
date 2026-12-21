import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { GruposPage } from '@/components/contacto/grupos-page';
import { adminCatalogosQuery } from '@/lib/administracion.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { pageHead } from '@/lib/contacto';

export const Route = createFileRoute('/_authenticated/grupos')({
 validateSearch: z.object({ q: z.string().default('').catch(''), estado: z.string().default('activos').catch('activos'), col: z.string().default('nombre').catch('nombre'), dir: z.string().default('asc').catch('asc') }),
 beforeLoad: async ({ context }) => { const me = await context.queryClient.ensureQueryData(identityQuery); if (!me.roles.includes('administrador')) throw redirect({ to: '/inicio' }); },
 loader: ({ context }) => context.queryClient.ensureQueryData(adminCatalogosQuery),
 head: () => pageHead('Grupos', 'Administra los grupos empresariales de tus cuentas en En Contacto.'),
 component: GruposPage,
});
