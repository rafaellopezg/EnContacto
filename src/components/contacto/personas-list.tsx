import { useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { personasQuery } from '@/lib/cuentas.queries';
import { formatDate } from '@/lib/contacto';
import { labels, rolesCompra, influencias, posturas, estadosPersona } from '@/lib/cuentas';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';
export function PersonasList() {
 const { data: personas } = useSuspenseQuery(personasQuery);
 const [q, setQ] = useState(''); const [orden, setOrden] = useState<Orden>(null);
  const [show, setShow] = useState(false);
  const vacios = { cuenta: '', puesto: '', area: '', rol: '', influencia: '', postura: '', estado: '' };
  const [f, setF] = useState(vacios);
  const activos = Object.values(f).filter(Boolean).length;
  const set = (key: keyof typeof f, value: string) => setF(prev => ({ ...prev, [key]: value }));
  const cuentas = [...new Map(personas.filter(p => p.cuenta).map(p => [p.cuenta_id, p.cuenta ?? ''])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'es-MX'));
  const opciones = (campo: 'puesto' | 'area') => [...new Set(personas.map(p => p[campo]).filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b, 'es-MX')).map(v => [v, v] as const);
 const t = q.trim().toLowerCase();
  const filtradas = personas.filter(p => (!t || [p.nombre, p.puesto, p.cuenta, p.correo_laboral].some(v => (v ?? '').toLowerCase().includes(t)))
   && (!f.cuenta || p.cuenta_id === f.cuenta) && (!f.puesto || p.puesto === f.puesto) && (!f.area || p.area === f.area)
   && (!f.rol || p.rol_compra === f.rol) && (!f.influencia || p.influencia === f.influencia) && (!f.postura || p.postura === f.postura) && (!f.estado || p.estado === f.estado));
 const rows = ordenar(filtradas, orden, (p, c) => c === 'rol_compra' || c === 'postura' || c === 'estado' ? labels[p[c] ?? ''] ?? p[c] : (p as Record<string, unknown>)[c] as string | null);
 const p = { orden, setOrden };
 return <>
  <div className="page-heading"><div><div className="section-eyebrow">Relaciones</div><h1>Personas</h1><p>Las personas que forman nuestras cuentas clave.</p></div></div>
   <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar personas" placeholder="Buscar por nombre, puesto, cuenta o correo" value={q} onChange={e => setQ(e.target.value)} /></div><Button variant="outline" onClick={() => setShow(!show)} aria-expanded={show} aria-controls="filtros-personas"><SlidersHorizontal />Filtros{activos ? ` (${activos})` : ''}</Button></div>
   {show && <div className="filter-grid" id="filtros-personas">
    <Sel label="Cuenta" value={f.cuenta} onChange={v => set('cuenta', v)} options={cuentas} />
    <Sel label="Puesto" value={f.puesto} onChange={v => set('puesto', v)} options={opciones('puesto')} />
    <Sel label="Área" value={f.area} onChange={v => set('area', v)} options={opciones('area')} />
    <Sel label="Rol en la relación" value={f.rol} onChange={v => set('rol', v)} options={rolesCompra.map(v => [v, labels[v] ?? v])} />
    <Sel label="Influencia" value={f.influencia} onChange={v => set('influencia', v)} options={influencias.map(v => [v, labels[v] ?? v])} />
    <Sel label="Postura" value={f.postura} onChange={v => set('postura', v)} options={posturas.map(v => [v, labels[v] ?? v])} />
    <Sel label="Estado" value={f.estado} onChange={v => set('estado', v)} options={estadosPersona.map(v => [v, labels[v] ?? v])} />
    {activos > 0 && <Button variant="ghost" onClick={() => setF(vacios)}><X />Limpiar filtros</Button>}
   </div>}
  <div className="user-count">{rows.length} {rows.length === 1 ? 'persona' : 'personas'}</div>
  <div className="table-wrap"><table className="user-table"><thead><tr><Th col="nombre" label="Nombre" {...p} /><Th col="cuenta" label="Cuenta" {...p} /><Th col="puesto" label="Puesto" {...p} /><Th col="rol_compra" label="Rol en la relación" {...p} /><Th col="postura" label="Postura" {...p} /><Th col="estado" label="Estado" {...p} /><Th col="fecha_ultimo_contacto" label="Último contacto" {...p} /></tr></thead><tbody>
   {rows.map(r => <tr key={r.id}><td><Link to="/personas/$personaId" params={{ personaId: r.id }} className="table-link">{r.nombre}</Link>{r.correo_laboral && <small className="block text-muted-foreground">{r.correo_laboral}</small>}</td><td>{r.cuenta ? <Link to="/cuentas/$cuentaId" params={{ cuentaId: r.cuenta_id }} className="table-link font-normal">{r.cuenta}</Link> : '—'}</td><td>{r.puesto ?? '—'}</td><td>{r.rol_compra ? labels[r.rol_compra] ?? r.rol_compra : '—'}</td><td>{r.postura ? labels[r.postura] ?? r.postura : '—'}</td><td>{labels[r.estado] ?? r.estado}</td><td className="text-muted-foreground">{r.fecha_ultimo_contacto ? formatDate(`${r.fecha_ultimo_contacto}T12:00:00`) : 'Sin registro'}</td></tr>)}
   {rows.length === 0 && <tr><td colSpan={7} className="text-center text-muted-foreground">No se encontraron personas.</td></tr>}
  </tbody></table></div>
 </>;
}
function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: (readonly [string, string] | string[])[] }) {
 return <div><label className="mini-label">{label}</label><select className="filter-select w-full" aria-label={label} value={value} onChange={e => onChange(e.target.value)}><option value="">Todos</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
}
