import { useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { personasQuery } from '@/lib/cuentas.queries';
import { formatDate } from '@/lib/contacto';
import { labels } from '@/lib/cuentas';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';
export function PersonasList() {
 const { data: personas } = useSuspenseQuery(personasQuery);
 const [q, setQ] = useState(''); const [orden, setOrden] = useState<Orden>(null);
 const t = q.trim().toLowerCase();
 const filtradas = personas.filter(p => !t || [p.nombre, p.puesto, p.cuenta, p.correo_laboral].some(v => (v ?? '').toLowerCase().includes(t)));
 const rows = ordenar(filtradas, orden, (p, c) => c === 'rol_compra' || c === 'postura' || c === 'estado' ? labels[p[c] ?? ''] ?? p[c] : (p as Record<string, unknown>)[c] as string | null);
 const p = { orden, setOrden };
 return <>
  <div className="page-heading"><div><div className="section-eyebrow">Relaciones</div><h1>Personas</h1><p>Las personas que forman nuestras cuentas clave.</p></div></div>
  <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar personas" placeholder="Buscar por nombre, puesto, cuenta o correo" value={q} onChange={e => setQ(e.target.value)} /></div></div>
  <div className="user-count">{rows.length} {rows.length === 1 ? 'persona' : 'personas'}</div>
  <div className="table-wrap"><table className="user-table"><thead><tr><Th col="nombre" label="Nombre" {...p} /><Th col="cuenta" label="Cuenta" {...p} /><Th col="puesto" label="Puesto" {...p} /><Th col="rol_compra" label="Rol de compra" {...p} /><Th col="postura" label="Postura" {...p} /><Th col="estado" label="Estado" {...p} /><Th col="fecha_ultimo_contacto" label="Último contacto" {...p} /></tr></thead><tbody>
   {rows.map(r => <tr key={r.id}><td><Link to="/personas/$personaId" params={{ personaId: r.id }} className="table-link">{r.nombre}</Link>{r.correo_laboral && <small className="block text-muted-foreground">{r.correo_laboral}</small>}</td><td>{r.cuenta ? <Link to="/cuentas/$cuentaId" params={{ cuentaId: r.cuenta_id }} className="table-link font-normal">{r.cuenta}</Link> : '—'}</td><td>{r.puesto ?? '—'}</td><td>{r.rol_compra ? labels[r.rol_compra] ?? r.rol_compra : '—'}</td><td>{r.postura ? labels[r.postura] ?? r.postura : '—'}</td><td>{labels[r.estado] ?? r.estado}</td><td className="text-muted-foreground">{r.fecha_ultimo_contacto ? formatDate(`${r.fecha_ultimo_contacto}T12:00:00`) : 'Sin registro'}</td></tr>)}
   {rows.length === 0 && <tr><td colSpan={7} className="text-center text-muted-foreground">No se encontraron personas.</td></tr>}
  </tbody></table></div>
 </>;
}
