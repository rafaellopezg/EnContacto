import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { CuentasList } from '@/components/contacto/cuentas-list';
import { cuentasQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/cuentas/')({
 validateSearch: z.object({ grupo: z.string().default('').catch(''), relacion: z.string().default('').catch('') }),
 loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(cuentasQuery), context.queryClient.ensureQueryData(catalogosQuery)]),
 head: () => pageHead('Cuentas', 'Cuentas clave de tu organización en En Contacto.'),
 component: CuentasList,
});
