import { createFileRoute } from '@tanstack/react-router';
import { ProfilePage } from '@/components/contacto/profile-page';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/mi-perfil')({ head: () => pageHead('Mi perfil', 'Administra tu nombre, contraseña y preferencias en Contacto.'), component: ProfilePage });
