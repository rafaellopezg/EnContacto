import { createFileRoute, redirect } from '@tanstack/react-router';
import { ImportPage } from '@/components/contacto/import-page';
import { identityQuery } from '@/lib/contacto.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/importar')({ beforeLoad: async ({ context }) => { const me = await context.queryClient.ensureQueryData(identityQuery); if (!me.roles.some(r => r === 'administrador' || r === 'analista')) throw redirect({ to: '/cuentas' }); }, head: () => pageHead('Importación masiva', 'Importa cuentas y personas desde Excel o CSV.'), component: ImportPage });
