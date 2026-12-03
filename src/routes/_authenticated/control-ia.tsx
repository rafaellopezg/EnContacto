import { createFileRoute, redirect } from '@tanstack/react-router';
import { IaControlPage } from '@/components/contacto/ia-control-page';
import { identityQuery } from '@/lib/contacto.queries';
import { controlIaQuery } from '@/lib/ia.queries';
import { pageHead } from '@/lib/contacto';
export const Route = createFileRoute('/_authenticated/control-ia')({
 beforeLoad: async ({context})=>{const me=await context.queryClient.ensureQueryData(identityQuery);if(!me.superadmin&&!me.roles.includes('administrador'))throw redirect({to:'/inicio'});},
 loader: ({context})=>context.queryClient.ensureQueryData(controlIaQuery),
 head:()=>pageHead('Control de IA','Autorizaciones, cuotas mensuales y registro de uso de IA por empresa en En Contacto.'),
 component:IaControlPage,
});