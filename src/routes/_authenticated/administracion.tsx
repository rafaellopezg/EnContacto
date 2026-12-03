import { createFileRoute, redirect, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { BookOpen, History, Users, CalendarClock, ChartNoAxesCombined } from 'lucide-react';
import { pageHead, visibleSections } from '@/lib/contacto';
import { identityQuery } from '@/lib/contacto.queries';
export const Route = createFileRoute('/_authenticated/administracion')({ beforeLoad: async ({ context }) => { const identity = await context.queryClient.ensureQueryData(identityQuery); if (!visibleSections(identity.roles).administracion) throw redirect({ to: '/inicio' }); }, head: () => pageHead('Administración', 'Administración de tu organización en En Contacto.'), component: Administracion });
function Administracion() { const { data: me } = useSuspenseQuery(identityQuery); return <><div className="page-heading"><div><div className="section-eyebrow">{me.organization}</div><h1>Administración</h1></div></div><div className="flex flex-wrap gap-3">{me.roles.includes('administrador') && <><Button variant="outline" asChild><Link to="/catalogos"><BookOpen />Catálogos</Link></Button><Button variant="outline" asChild><Link to="/aperturas"><History />Registro de aperturas</Link></Button><Button variant="outline" asChild><Link to="/usuarios"><Users />Usuarios</Link></Button><Button variant="outline" asChild><Link to="/control-ia"><ChartNoAxesCombined />Control de IA</Link></Button></>}<Button variant="outline" asChild><Link to="/coberturas"><CalendarClock />Coberturas</Link></Button></div></>; }
