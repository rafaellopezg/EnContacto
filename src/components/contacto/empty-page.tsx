import { useSuspenseQuery } from '@tanstack/react-query';
import { Home, Building2, StickyNote, ChartNoAxesCombined, Settings2 } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { identityQuery } from '@/lib/contacto.queries';
import { roleLabels } from '@/lib/contacto';
export function EmptyPage({ section }: { section: 'Inicio' | 'Cuentas' | 'Notas' | 'Tablero' | 'Administración' }) {
 const { data } = useSuspenseQuery(identityQuery);
 const Icon = { Inicio: Home, Cuentas: Building2, Notas: StickyNote, Tablero: ChartNoAxesCombined, Administración: Settings2 }[section];
 const firstName = data.profile.nombre.split(' ')[0] ?? data.profile.nombre;
 return <><div className="page-heading"><div>{section === 'Inicio' && <div className="section-eyebrow">{data.organization} · {data.roles.map(r => roleLabels[r]).join(' / ')}</div>}<h1>{section === 'Inicio' ? `Hola, ${firstName}` : section}</h1><p>{section === 'Inicio' ? 'Bienvenido a tu espacio en En Contacto.' : data.organization}</p></div></div><div className="empty-state"><div className="empty-icon"><Icon size={29} strokeWidth={1.3} /></div><h2>{section === 'Inicio' ? 'Tu espacio está listo' : section === 'Administración' ? 'Administración de tu organización' : 'Todavía no hay contenido aquí'}</h2>{section === 'Inicio' ? <p>Por ahora, no tienes novedades.</p> : section === 'Administración' && data.roles.includes('administrador') ? <Button variant="outline" asChild className="mt-4"><Link to="/usuarios"><Settings2 />Gestionar usuarios</Link></Button> : null}</div></>;
}
