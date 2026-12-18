import { useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { Pencil, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { interaccionesQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery, cuentasQuery } from '@/lib/cuentas.queries';
import { interaccionLabel, tiposInteraccion } from '@/lib/conocimiento';
import { filtrosInteracciones, errorRangoFechas } from '@/lib/listas-conocimiento';
import { formatDate } from '@/lib/contacto';
import type { Orden } from '@/lib/pantallas';
import { Th } from './orden';
import { EditarInteraccion, type InterEdit } from './editar-registro';
import { InteraccionDialog } from './interaccion-dialog';
const route = getRouteApi('/_authenticated/interacciones');
export function InteraccionesPage() {
 const search = route.useSearch(); const navigate = route.useNavigate(); const f = filtrosInteracciones(search);
 const { data } = useSuspenseQuery(interaccionesQuery(f)); const { data: cat } = useSuspenseQuery(catalogosQuery); const { data: cuentas } = useSuspenseQuery(cuentasQuery);
 const [show, setShow] = useState(false); const [ed, setEd] = useState<InterEdit | null>(null); const [nuevo, setNuevo] = useState(false); const [cuenta, setCuenta] = useState(''); const [registrar, setRegistrar] = useState<{ cuentaId: string } | null>(null);
 const set = (key: 'q' | 'cuenta' | 'persona' | 'tipo' | 'autor' | 'desde' | 'hasta', value: string) => void navigate({ search: prev => ({ ...prev, [key]: value || undefined, page: 1 }), replace: true });
 const activos = [f.cuenta, f.persona, f.tipo, f.autor, f.desde, f.hasta].filter(Boolean).length;
 const usuarios = new Map(cat.usuarios.map(u => [u.id, u.nombre]));
 const orden: Orden = { col: f.sort, dir: f.dir }; const setOrden = (o: Orden) => void navigate({ search: prev => ({ ...prev, sort: o?.col ?? 'fecha', dir: o?.dir ?? 'desc', page: 1 }), replace: true });
 const p = { orden, setOrden }; const pages = Math.max(1, Math.ceil(data.total / 50));
 return <>
  <div className="page-heading"><div><div className="section-eyebrow">Seguimiento</div><h1>Interacciones</h1><p>Las conversaciones con nuestras cuentas y personas, en un solo lugar.</p></div><Button onClick={() => setNuevo(true)}><Plus />Registrar interacción</Button></div>
  <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar interacciones" placeholder="Buscar por ID (I-…) o qué pasó" value={f.q} onChange={e => set('q', e.target.value)} /></div><Button variant="outline" onClick={() => setShow(!show)} aria-expanded={show}><SlidersHorizontal />Filtros{activos ? ` (${activos})` : ''}</Button></div>
  {show && <div className="filter-grid">
   <Sel label="Cuenta" value={f.cuenta} onChange={v => set('cuenta', v)} options={cuentas.map(c => [c.id, c.nombre])} />
   <Sel label="Tipo" value={f.tipo} onChange={v => set('tipo', v)} options={tiposInteraccion.map(t => [t, interaccionLabel[t] ?? t])} />
   <Sel label="Autor" value={f.autor} onChange={v => set('autor', v)} options={cat.usuarios.map(u => [u.id, u.nombre])} />
   <label><span className="mini-label">Fecha desde</span><input aria-label="Fecha desde" type="date" className="filter-select w-full" value={f.desde} onChange={e => set('desde', e.target.value)} /></label>
   <label><span className="mini-label">Fecha hasta</span><input aria-label="Fecha hasta" type="date" className="filter-select w-full" value={f.hasta} onChange={e => set('hasta', e.target.value)} /></label>
   {errorRangoFechas(f.desde, f.hasta) && <p role="alert" className="form-error">{errorRangoFechas(f.desde, f.hasta)}</p>}
   {activos > 0 && <Button variant="ghost" onClick={() => void navigate({ search: { q: f.q, sort: f.sort, dir: f.dir }, replace: true })}><X />Limpiar filtros</Button>}
  </div>}
  <div className="user-count">{data.total} {data.total === 1 ? 'interacción' : 'interacciones'}</div>
  <div className="table-wrap"><table className="user-table"><thead><tr><Th col="folio" label="ID" {...p} /><Th col="fecha" label="Fecha" {...p} /><Th col="tipo" label="Tipo" {...p} /><Th col="que_paso" label="Qué pasó" {...p} /><th>Cuenta</th><th>Personas</th><th>Autor</th><th>Acciones</th></tr></thead><tbody>
   {data.interacciones.map(i => <tr key={i.id}><td className="folio">I-{i.folio}</td><td>{formatDate(i.fecha)}</td><td>{interaccionLabel[i.tipo] ?? i.tipo}</td><td className="whitespace-pre-line min-w-48">{i.que_paso ?? '—'}</td><td><Link to="/cuentas/$cuentaId" params={{ cuentaId: i.cuenta_id }} className="table-link">{i.cuenta}</Link></td><td className="whitespace-normal">{i.personas.length ? i.personas.map(persona => <div key={persona.id}><Link to="/personas/$personaId" params={{ personaId: persona.id }} className="table-link">{persona.nombre}</Link></div>) : '—'}</td><td>{usuarios.get(i.creado_por) ?? '—'}</td><td>{i.puedeEditar && <Button size="sm" variant="ghost" aria-label={`Editar interacción I-${i.folio}`} onClick={() => setEd(i)}><Pencil />Editar</Button>}</td></tr>)}
   {data.interacciones.length === 0 && <tr><td colSpan={8} className="text-center text-muted-foreground">No se encontraron interacciones.</td></tr>}
  </tbody></table></div>
  <div className="flex items-center justify-end gap-3 mt-4"><Button variant="outline" disabled={f.page <= 1} onClick={() => void navigate({ search: prev => ({ ...prev, page: f.page - 1 }) })}>Anterior</Button><span className="text-sm text-muted-foreground">Página {f.page} de {pages}</span><Button variant="outline" disabled={f.page >= pages} onClick={() => void navigate({ search: prev => ({ ...prev, page: f.page + 1 }) })}>Siguiente</Button></div>
  <EditarInteraccion i={ed} onClose={() => setEd(null)} /><InteraccionDialog inicial={registrar} onClose={() => setRegistrar(null)} />
  <Dialog open={nuevo} onOpenChange={setNuevo}><DialogContent><DialogHeader><DialogTitle>Elegir cuenta</DialogTitle><DialogDescription>Elige la cuenta para registrar la conversación; se conservan tus permisos habituales.</DialogDescription></DialogHeader><label><span className="mini-label">Cuenta</span><select aria-label="Cuenta para registrar interacción" value={cuenta} onChange={e => setCuenta(e.target.value)}><option value="">Elige una cuenta</option>{cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label><Button disabled={!cuenta} onClick={() => { setNuevo(false); setRegistrar({ cuentaId: cuenta }); }}>Continuar</Button></DialogContent></Dialog>
 </>;
}
function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
 return <label><span className="mini-label">{label}</span><select aria-label={label} className="filter-select w-full" value={value} onChange={e => onChange(e.target.value)}><option value="">Todos</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
}
