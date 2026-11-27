import { createFileRoute } from '@tanstack/react-router';
import { ProfilePage } from '@/components/contacto/profile-page';
import { pageHead } from '@/lib/contacto';
import { coberturasQuery, catalogosQuery } from '@/lib/cuentas.queries';
export const Route = createFileRoute('/_authenticated/mi-perfil')({ loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(coberturasQuery), context.queryClient.ensureQueryData(catalogosQuery)]), head: () => pageHead('Mi perfil', 'Administra tu nombre, contraseña y preferencias en En Contacto.'), component: ProfilePage });
