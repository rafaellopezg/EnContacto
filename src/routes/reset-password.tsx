import { createFileRoute } from '@tanstack/react-router';
import { SetPasswordPage } from '@/components/contacto/auth-page';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/reset-password')({ head: () => pageHead('Restablecer contraseña', 'Recupera tu acceso a En Contacto con una nueva contraseña.'), component: () => <SetPasswordPage /> });
