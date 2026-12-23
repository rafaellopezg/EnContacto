import { useState, type FormEvent } from 'react';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Archive, Pencil, Plus, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { adminCatalogosQuery } from '@/lib/administracion.queries';
import { guardarCatalogoAdmin } from '@/lib/administracion.functions';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';

const routeApi = getRouteApi('/_authenticated/grupos');
type GrupoForm = { id: string | null; nombre: string; archivado: boolean };

export function GruposPage() {
 const { data: rows } = useSuspenseQuery(adminCatalogosQuery);
 const { q, estado, col, dir } = routeApi.useSearch();
 const navigate = routeApi.useNavigate();
 const client = useQueryClient();
 const guardar = useServerFn(guardarCatalogoAdmin);
 const [form, setForm] = useState<GrupoForm | null>(null);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const estadoActual = ['activos', 'archivados', 'todos'].includes(estado) ? estado : 'activos';
 const orden: Orden = col ? { col, dir: dir === 'desc' ? 'desc' : 'asc' } : null;
 const grupos = rows.filter(r => r.catalogo === 'grupos' && r.nombre.toLowerCase().includes(q.trim().toLowerCase()) && (estadoActual === 'todos' || r.archivado === (estadoActual === 'archivados')));
 const visibles = ordenar(grupos, orden, (r, columna) => columna === 'estado' ? (r.archivado ? 'Archivado' : 'Activo') : r.nombre);

 function cambiar(clave: 'q' | 'estado', valor: string) {
  void navigate({ search: prev => ({ ...prev, [clave]: valor }), replace: true });
 }
 function setOrden(valor: Orden) {
  void navigate({ search: prev => ({ ...prev, col: valor?.col ?? '', dir: valor?.dir ?? '' }), replace: true });
 }
 async function save(datos: GrupoForm) {
  setBusy(true); setError('');
  try {
   await guardar({ data: { catalogo: 'grupos', id: datos.id, nombre: datos.nombre, archivado: datos.archivado, industria_id: null, aplica_a: null, orden: 0 } });
   await client.invalidateQueries();
   setForm(null);
   toast.success(datos.id ? 'Grupo actualizado.' : 'Grupo creado.');
  } catch (e) {
   const mensaje = e instanceof Error ? e.message : 'No se pudo guardar el grupo.';
   setError(mensaje); toast.error(mensaje);
  } finally { setBusy(false); }
 }
 function editar(r: (typeof rows)[number]) { setError(''); setForm({ id: r.id, nombre: r.nombre, archivado: r.archivado }); }

 return <>
  <div className="page-heading"><div><div className="section-eyebrow">Cuentas</div><h1>Grupos</h1><p>Administra los grupos empresariales disponibles para tus cuentas.</p></div><Button disabled={busy} onClick={() => { setError(''); setForm({ id: null, nombre: '', archivado: false }); }}><Plus />Nuevo grupo</Button></div>
  <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar grupos" value={q} onChange={e => cambiar('q', e.target.value)} placeholder="Buscar por nombre" /></div><label><span className="mini-label">Estado</span><select aria-label="Estado de los grupos" className="filter-select" value={estadoActual} onChange={e => cambiar('estado', e.target.value)}><option value="activos">Activos</option><option value="archivados">Archivados</option><option value="todos">Todos</option></select></label></div>
  <div className="user-count">{visibles.length} {visibles.length === 1 ? 'grupo' : 'grupos'}</div>
  <div className="table-wrap"><table className="user-table"><thead><tr><Th col="nombre" label="Nombre" orden={orden} setOrden={setOrden} /><Th col="estado" label="Estado" orden={orden} setOrden={setOrden} /><th>Acciones</th></tr></thead><tbody>{visibles.map(r => <tr key={r.id}><td className="whitespace-normal"><Link to="/cuentas" search={{ grupo: r.id, relacion: '' }} className="table-link">{r.nombre}</Link></td><td>{r.archivado ? 'Archivado' : 'Activo'}</td><td><div className="flex gap-1"><Button variant="ghost" size="icon" title="Editar" aria-label={`Editar ${r.nombre}`} onClick={() => editar(r)}><Pencil /></Button><Button variant="ghost" size="icon" disabled={busy} title={r.archivado ? 'Reactivar' : 'Archivar'} aria-label={`${r.archivado ? 'Reactivar' : 'Archivar'} ${r.nombre}`} onClick={() => void save({ id: r.id, nombre: r.nombre, archivado: !r.archivado })}>{r.archivado ? <RotateCcw /> : <Archive />}</Button></div></td></tr>)}{!visibles.length && <tr><td colSpan={3} className="text-muted-foreground text-center">No se encontraron grupos.</td></tr>}</tbody></table></div>
  <Dialog open={Boolean(form)} onOpenChange={open => { if (!open && !busy) setForm(null); }}><DialogContent><DialogHeader><DialogTitle>{form?.id ? 'Editar grupo' : 'Nuevo grupo'}</DialogTitle><DialogDescription>Este grupo estará disponible en el campo Grupo empresarial de las cuentas.</DialogDescription></DialogHeader>{form && <form className="dialog-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void save(form); }}><label><span className="mini-label">Nombre *</span><input aria-label="Nombre del grupo" required minLength={2} maxLength={120} value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} autoFocus /></label>{error && <p role="alert" className="form-error">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setForm(null)}>Cancelar</Button><Button disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button></div></form>}</DialogContent></Dialog>
 </>;
}
