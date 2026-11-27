import { createFileRoute } from '@tanstack/react-router';
import { SetPasswordPage } from '@/components/contacto/auth-page';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/invitacion')({ head: () => pageHead('Aceptar invitación', 'Define tu contraseña para entrar a tu organización en En Contacto.'), component: () => <SetPasswordPage invitation /> });
