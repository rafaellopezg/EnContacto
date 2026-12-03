import { createFileRoute, redirect } from '@tanstack/react-router';
import { CatalogosPage } from '@/components/contacto/catalogos-page';
import { identityQuery } from '@/lib/contacto.queries';
import { adminCatalogosQuery } from '@/lib/administracion.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/catalogos')({ beforeLoad: async ({ context }) => { const me = await context.queryClient.ensureQueryData(identityQuery); if (!me.roles.includes('administrador')) throw redirect({ to: '/inicio' }); }, loader: ({ context }) => context.queryClient.ensureQueryData(adminCatalogosQuery), head: () => pageHead('Catálogos', 'Administra los catálogos de tu organización en En Contacto.'), component: CatalogosPage });