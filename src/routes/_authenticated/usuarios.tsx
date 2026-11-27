import { createFileRoute, redirect } from '@tanstack/react-router';
import { UsersPage } from '@/components/contacto/users-page';
import { usersQuery, identityQuery } from '@/lib/contacto.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/usuarios')({ beforeLoad: async ({ context }) => { const identity = await context.queryClient.ensureQueryData(identityQuery); if (!identity.roles.includes('administrador')) throw redirect({ to: '/inicio' }); }, loader: ({ context }) => context.queryClient.ensureQueryData(usersQuery), head: () => pageHead('Usuarios', 'Gestiona las invitaciones, roles y accesos de tu organización en En Contacto.'), component: UsersPage });
