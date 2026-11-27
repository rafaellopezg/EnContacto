import { createFileRoute } from '@tanstack/react-router';
import { AuthPage } from '@/components/contacto/auth-page';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/auth')({ head: () => pageHead('Acceso a tu organización', 'Inicia sesión o recupera tu contraseña de En Contacto.'), component: AuthPage });
