import { createFileRoute, redirect } from '@tanstack/react-router';
import { EmptyPage } from '@/components/contacto/empty-page';
import { pageHead, visibleSections } from '@/lib/contacto';
import { identityQuery } from '@/lib/contacto.queries';
export const Route = createFileRoute('/_authenticated/cuentas')({  head: () => pageHead('Cuentas', 'Cuentas de tu organización en Contacto.'), component: () => <EmptyPage section="Cuentas" /> });
