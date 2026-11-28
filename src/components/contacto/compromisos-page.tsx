import { useState } from 'react';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Check, Pencil, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { compromisosQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { cumplirCompromiso } from '@/lib/conocimiento.functions';
import { compromisoLabel, diasParaFechaLimite } from '@/lib/conocimiento';
import { formatDate } from '@/lib/contacto';
import { hoyMx } from '@/lib/cuentas';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';
import { EditarCompromiso, RegistrarCompromiso, type CompEdit } from './editar-registro';

const fecha = (d: string) => formatDate(`${d}T12:00:00`);
export function CompromisosPage() {
 const { data } = useSuspenseQuery(compromisosQuery); const { data: cat } = useSuspenseQuery(catalogosQuery);
 const client = useQueryClient(); const cumplir = useServerFn(cumplirCompromiso);
 const user = new Map(cat.usuarios.map(u => [u.id, u.nombre]));
 const [q, setQ] = useState(''); const [orden, setOrden] = useState<Orden>(null); const [show, setShow] = useState(false);
 const [nuevo, setNuevo] = useState(false); const [ed, setEd] = useState<CompEdit | null>(null);
 const vacios = { cuenta: '', responsable: '', estado: '', desde: '', hasta: '' };
 const [f, setF] = useState(vacios); const activos = Object.values(f).filter(Boolean).length;
 const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }));
 const cuentas = [...new Map(data.compromisos.map(c => [c.cuenta_id, c.cuenta])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'es-MX'));
 const responsables = [...new Set(data.compromisos.map(c => c.responsable_id))].map(id => [id, user.get(id) ?? '—'] as const).sort((a, b) => a[1].localeCompare(b[1], 'es-MX'));
 const t = q.trim().toLowerCase();
 const filtrados = data.compromisos.filter(c => (!t || [c.descripcion, c.cuenta, `c-${c.folio}`, user.get(c.responsable_id)].some(v => (v ?? '').toLowerCase().includes(t)))
  && (!f.cuenta || c.cuenta_id === f.cuenta) && (!f.responsable || c.responsable_id === f.responsable) && (!f.estado || c.estado === f.estado)
  && (!f.desde || c.fecha_limite >= f.desde) && (!f.hasta || c.fecha_limite <= f.hasta));
 const hoy = hoyMx();
 const rows = ordenar(filtrados, orden, (c, col) => col === 'folio' ? c.folio : col === 'responsable' ? user.get(c.responsable_id) : col === 'estado' ? compromisoLabel[c.estado] : col === 'dias' ? diasParaFechaLimite(c.fecha_limite, hoy) : (c as Record<string, unknown>)[col] as string);
 const p = { orden, setOrden };
 async function go(id: string) { try { await cumplir({ data: { id } }); await Promise.all(['compromisos', 'conocimiento', 'razones'].map(k => client.invalidateQueries({ queryKey: [k] }))); toast.success('Compromiso cumplido.'); } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo.'); } }
 return <>
  <div className="page-heading"><div><div className="section-eyebrow">Seguimiento</div><h1>Compromisos</h1><p>Lo que acordamos con nuestras cuentas clave, y quién lo cumple.</p></div><div className="flex gap-2 flex-wrap"><Button onClick={() => setNuevo(true)}><Plus />Registrar compromiso</Button></div></div>
  <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar compromisos" placeholder="Buscar por ID, compromiso, cuenta o responsable" value={q} onChange={e => setQ(e.target.value)} /></div><Button variant="outline" onClick={() => setShow(!show)} aria-expanded={show} aria-controls="filtros-compromisos"><SlidersHorizontal />Filtros{activos ? ` (${activos})` : ''}</Button></div>
  {show && <div className="filter-grid" id="filtros-compromisos">
   <Sel label="Cuenta" value={f.cuenta} onChange={v => set('cuenta', v)} options={cuentas} />
   <Sel label="Responsable" value={f.responsable} onChange={v => set('responsable', v)} options={responsables} />
   <Sel label="Estado" value={f.estado} onChange={v => set('estado', v)} options={Object.entries(compromisoLabel)} />
   <div><label className="mini-label" htmlFor="f-desde">Fecha límite desde</label><input id="f-desde" type="date" className="filter-select w-full" value={f.desde} onChange={e => set('desde', e.target.value)} /></div>
   <div><label className="mini-label" htmlFor="f-hasta">Fecha límite hasta</label><input id="f-hasta" type="date" className="filter-select w-full" value={f.hasta} onChange={e => set('hasta', e.target.value)} /></div>
   {activos > 0 && <Button variant="ghost" onClick={() => setF(vacios)}><X />Limpiar filtros</Button>}
  </div>}
  <div className="table-wrap"><table className="user-table"><thead><tr><Th col="folio" label="ID" {...p} /><Th col="descripcion" label="Compromiso" {...p} /><Th col="cuenta" label="Cuenta" {...p} /><Th col="responsable" label="Responsable" {...p} /><Th col="fecha_limite" label="Fecha límite" {...p} /><Th col="dias" label="Días para la fecha límite" {...p} /><Th col="estado" label="Estado" {...p} /><th></th></tr></thead><tbody>
   {rows.map(c => <tr key={c.id}><td className="folio">C-{c.folio}</td><td className="whitespace-normal">{c.descripcion}</td><td><Link to="/cuentas/$cuentaId" params={{ cuentaId: c.cuenta_id }} className="table-link">{c.cuenta}</Link></td><td>{user.get(c.responsable_id) ?? '—'}</td><td className={c.estado === 'vencido' ? 'text-destructive' : ''}>{fecha(c.fecha_limite)}</td><td className={`tabular-nums ${c.estado === 'vencido' ? 'text-destructive' : ''}`}>{diasParaFechaLimite(c.fecha_limite, hoy)}</td><td><span className={`commit-state ${c.estado}`}>{compromisoLabel[c.estado]}</span></td><td className="text-right whitespace-nowrap">{c.estado !== 'cumplido' && c.puedeCumplir && <Button size="sm" variant="outline" onClick={() => go(c.id)}><Check />Marcar cumplido</Button>}{c.puedeEditar && <Button size="sm" variant="ghost" aria-label={`Editar compromiso C-${c.folio}`} onClick={() => setEd({ id: c.id, folio: c.folio, descripcion: c.descripcion, responsable_id: c.responsable_id, fecha_limite: c.fecha_limite })}><Pencil />Editar</Button>}</td></tr>)}
   {rows.length === 0 && <tr><td colSpan={8} className="text-center text-muted-foreground">No se encontraron compromisos.</td></tr>}
  </tbody></table></div>
  <EditarCompromiso c={ed} onClose={() => setEd(null)} /><RegistrarCompromiso open={nuevo} cuentas={data.cuentas} onClose={() => setNuevo(false)} />
 </>;
}
function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: (readonly [string, string])[] }) {
 return <div><label className="mini-label">{label}</label><select className="filter-select w-full" aria-label={label} value={value} onChange={e => onChange(e.target.value)}><option value="">Todos</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
}
