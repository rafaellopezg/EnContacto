import { createFileRoute } from '@tanstack/react-router';
import { AuthPage } from '@/components/contacto/auth-page';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/')({ head: () => pageHead('Iniciar sesión', 'Accede por invitación a En Contacto. Somos Personas que atienden Personas.'), component: AuthPage });
