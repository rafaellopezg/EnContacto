import { useState, type FormEvent } from 'react';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Plus, Archive } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { coberturasQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { saveCobertura, archivarCobertura } from '@/lib/cuentas.functions';
import { coberturaSchema, coberturaVigente, hoyMx } from '@/lib/cuentas';
import { formatDate } from '@/lib/contacto';
const f = (d: string) => formatDate(`${d}T12:00:00`);
export function estadoCobertura(c: { fecha_inicio: string; fecha_fin: string }) { const h = hoyMx(); return coberturaVigente(c, h) ? 'Vigente' : c.fecha_inicio > h ? 'Programada' : 'Terminada'; }
export function CoberturasPage() {
 const { data } = useSuspenseQuery(coberturasQuery); const { data: cat } = useSuspenseQuery(catalogosQuery);
 const client = useQueryClient(); const save = useServerFn(saveCobertura); const archive = useServerFn(archivarCobertura);
 const [open, setOpen] = useState(false); const [v, setV] = useState({ ausente_id: '', cubre_id: '', fecha_inicio: hoyMx(), fecha_fin: hoyMx(), motivo: '' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 const nombre = (id: string) => cat.usuarios.find(u => u.id === id)?.nombre ?? '—'; const activos = cat.usuarios.filter(u => u.activo);
 async function submit(e: FormEvent) { e.preventDefault(); setError(''); const p = coberturaSchema.safeParse(v); if (!p.success) { setError(p.error.issues[0]?.message ?? 'Revisa los datos.'); return; } setBusy(true); try { await save({ data: v }); await client.invalidateQueries({ queryKey: ['coberturas'] }); await client.invalidateQueries({ queryKey: ['cuentas'] }); toast.success('Cobertura creada.'); setOpen(false); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); } }
 async function end(id: string) { try { await archive({ data: { id } }); await client.invalidateQueries({ queryKey: ['coberturas'] }); toast.success('Cobertura archivada.'); } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo archivar.'); } }
 return <><div className="page-heading"><div><div className="section-eyebrow">Administración</div><h1>Coberturas</h1><p>Mientras una cobertura está vigente, quien cubre atiende las cuentas de la persona ausente como respaldo.</p></div><Button onClick={() => { setError(''); setOpen(true); }}><Plus />Nueva cobertura</Button></div>
  <div className="table-wrap"><table className="user-table"><thead><tr><th>Ausente</th><th>Cubre</th><th>Del</th><th>Al</th><th>Motivo</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>{data.map(c => <tr key={c.id}><td>{nombre(c.ausente_id)}</td><td>{nombre(c.cubre_id)}</td><td>{f(c.fecha_inicio)}</td><td>{f(c.fecha_fin)}</td><td className="whitespace-normal">{c.motivo ?? '—'}</td><td><span className="status-text"><span className={`status-dot ${estadoCobertura(c) === 'Vigente' ? 'pending' : ''}`} />{estadoCobertura(c)}</span></td><td><Button variant="ghost" size="icon" title="Archivar cobertura" aria-label={`Archivar cobertura de ${nombre(c.ausente_id)}`} onClick={() => end(c.id)}><Archive size={15} /></Button></td></tr>)}{data.length === 0 && <tr><td colSpan={7} className="text-center text-muted-foreground">No hay coberturas registradas.</td></tr>}</tbody></table></div>
  <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Nueva cobertura</DialogTitle><DialogDescription>El permiso se da y se retira solo según las fechas.</DialogDescription></DialogHeader><form className="dialog-form" onSubmit={submit} noValidate>
   <div><label htmlFor="co-ausente">Persona ausente</label><select id="co-ausente" value={v.ausente_id} onChange={e => setV({ ...v, ausente_id: e.target.value })}><option value="">Selecciona</option>{activos.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></div>
   <div><label htmlFor="co-cubre">Quién cubre</label><select id="co-cubre" value={v.cubre_id} onChange={e => setV({ ...v, cubre_id: e.target.value })}><option value="">Selecciona</option>{activos.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></div>
   <div className="inline-row"><div className="grow"><label htmlFor="co-inicio">Inicio</label><input id="co-inicio" type="date" value={v.fecha_inicio} onChange={e => setV({ ...v, fecha_inicio: e.target.value })} /></div><div className="grow"><label htmlFor="co-fin">Fin</label><input id="co-fin" type="date" value={v.fecha_fin} onChange={e => setV({ ...v, fecha_fin: e.target.value })} /></div></div>
   <div><label htmlFor="co-motivo">Motivo</label><input id="co-motivo" value={v.motivo} onChange={e => setV({ ...v, motivo: e.target.value })} maxLength={300} placeholder="Vacaciones, incapacidad…" /></div>
   {error && <p role="alert" className="form-error">{error}</p>}<div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancelar</Button><Button disabled={busy}>{busy ? 'Guardando…' : 'Crear cobertura'}</Button></div>
  </form></DialogContent></Dialog></>;
}
