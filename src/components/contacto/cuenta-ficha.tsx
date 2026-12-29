import { useState, type FormEvent } from 'react';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { ExternalLink, Pencil, Plus, UserRoundCog, Eye, MessageSquarePlus } from 'lucide-react';
import { InteraccionDialog } from './interaccion-dialog';
import { PrepararVisita } from './preparar-visita';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cuentaQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { reasignarCuenta } from '@/lib/cuentas.functions';
import { useApertura } from './use-apertura';
import { formatDate, initials } from '@/lib/contacto';
import { labels } from '@/lib/cuentas';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';
import { HealthDot } from './cuentas-list';
import { InteraccionesTab, CompromisosTab, ExpedienteTab, NotasTab, BitacoraTab, AdjuntosTab } from './cuenta-conocimiento';

const tabs = ['Resumen', 'Personas', 'Interacciones', 'Compromisos', 'Expediente', 'Notas', 'Bitácora', 'Adjuntos'] as const;
const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const fecha = (d: string | null | undefined) => d ? formatDate(`${d}T12:00:00`) : 'Sin registro';

export function CuentaFicha({ id }: { id: string }) {
 const { data } = useSuspenseQuery(cuentaQuery(id)); const { data: cat } = useSuspenseQuery(catalogosQuery);
 const [tab, setTab] = useState<typeof tabs[number]>('Resumen'); const [reasignar, setReasignar] = useState(false); const [inter, setInter] = useState(false);
 const [ordenPersonas, setOrdenPersonas] = useState<Orden>(null);
 useApertura('cuentas', id, Boolean(data));
 if (!data) return null;
 const { cuenta: c, personas, relaciones, coberturas, permisos } = data;
 const user = new Map(cat.usuarios.map(u => [u.id, u.nombre]));
 const nombreDe = (m: { id: string; nombre: string }[], v: string | null) => m.find(x => x.id === v)?.nombre ?? '—';
 const conRelacion = new Set(relaciones.map(r => r.persona_id));
 const personasOrdenadas = ordenar(personas, ordenPersonas, (p, col) => {
  if (col === 'conoce') return relaciones.filter(r => r.persona_id === p.id).map(r => r.nombre ?? (r.perfil_id ? user.get(r.perfil_id) : undefined) ?? '—').join(' · ') || 'Nadie todavía';
  if (col === 'nombre' || col === 'puesto' || col === 'area') return p[col] || '—';
  if (col === 'rol_compra' || col === 'influencia' || col === 'postura' || col === 'estado') return labels[p[col] ?? ''] ?? p[col] ?? '—';
  return null;
 });
  return <>
  <div className="page-heading"><div><div className="section-eyebrow"><Link to="/cuentas">Cuentas</Link> · {nombreDe(cat.industrias, c.industria_id)}</div><h1>{c.nombre}</h1><p className="flex items-center gap-3"><HealthDot value={c.estado_salud} motivo={c.motivo_salud} />{c.motivo_salud && <span>{c.motivo_salud}</span>}</p></div><div className="flex gap-2 flex-wrap"><PrepararVisita cuentaId={c.id} nombre={c.nombre}/>{(permisos.enCartera || permisos.reasignar) && <Button onClick={() => setInter(true)}><MessageSquarePlus />Registrar interacción</Button>}{permisos.reasignar && <Button variant="outline" onClick={() => setReasignar(true)}><UserRoundCog />Cambiar titular o respaldo</Button>}{permisos.editarCuenta && <Button variant="outline" asChild><Link to="/cuentas/$cuentaId/editar" params={{ cuentaId: c.id }}><Pencil />Editar cuenta</Link></Button>}</div></div>
  {!permisos.editarCuenta && !permisos.agregarPersona && <div className="read-only-note"><Eye size={14} />Estás viendo esta cuenta en modo lectura: no está en tu cartera ni en una cobertura vigente.</div>}
  <div className="tab-row" role="tablist" aria-label="Secciones de la cuenta">{tabs.map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}{t === 'Personas' && <span>{personas.length}</span>}</button>)}</div>
  {tab === 'Resumen' && <div className="detail-grid">
   <Info label="Titular" value={user.get(c.titular_id) ?? '—'} /><Info label="Respaldo" value={c.respaldo_id ? user.get(c.respaldo_id) ?? '—' : 'Sin respaldo'} />
   <Info label="Cobertura vigente" value={coberturas.length ? coberturas.map(co => `${user.get(co.cubre_id)} cubre a ${user.get(co.ausente_id)} hasta el ${fecha(co.fecha_fin)}`).join(' · ') : 'Ninguna'} />
   <Info label="Último contacto" value={fecha(c.fecha_ultimo_contacto)} /><Info label="Días sin contacto permitidos" value={String(c.dias_sin_contacto)} />
   <Info label="Grupo empresarial" value={nombreDe(cat.grupos, c.grupo_id)} /><Info label="ID del ERP" value={c.id_erp ?? '—'} /><Info label="RFC" value={c.rfc ?? '—'} />
   <div className="info"><span>Sitio web</span>{c.sitio_web ? <a href={c.sitio_web} target="_blank" rel="noopener noreferrer" className="table-link inline-flex items-center gap-1">{c.sitio_web.replace(/^https?:\/\//, '')}<ExternalLink size={12} /></a> : <strong>—</strong>}</div>
   <Info label="Industria" value={nombreDe(cat.industrias, c.industria_id)} />
   <Info label="Giro" value={c.giro ?? '—'} /><Info label="Zona" value={nombreDe(cat.zonas, c.zona_id)} /><Info label="Dirección" value={[c.calle_numero, c.colonia, c.codigo_postal ? `C. P. ${c.codigo_postal}` : null].filter(Boolean).join(', ') || '—'} /><Info label="Ubicación" value={[c.municipio, c.estado, c.pais].filter(Boolean).join(', ') || '—'} />
   <Info label="Relación" value={nombreDe(cat.relaciones, c.relacion_id)} /><Info label="Etapa de la relación" value={c.etapa_relacion_id ? nombreDe(cat.etapas, c.etapa_relacion_id) : c.etapa_relacion ?? '—'} /><Info label="Valor estimado anual" value={c.valor_estimado_anual != null ? mxn.format(Number(c.valor_estimado_anual)) : '—'} /><Info label="Rango de potencial" value={c.potencial_rango ? labels[c.potencial_rango] ?? '—' : '—'} />
   <div className="info col-span-full"><span>Potencial</span><strong className="whitespace-pre-line font-normal">{c.potencial || '—'}</strong></div>
  </div>}
  {tab === 'Personas' && <>
   <div className="flex justify-between items-center gap-4 flex-wrap mb-5"><p className="coverage-note"><strong>{conRelacion.size} de {personas.length}</strong> personas del cliente tienen al menos una relación con nuestro equipo.</p>{permisos.agregarPersona && <Button asChild><Link to="/personas/nueva" search={{ cuenta: c.id }}><Plus />Agregar persona</Link></Button>}</div>
   <div className="table-wrap"><table className="user-table" aria-label="Personas de la cuenta"><thead><tr>{[['nombre', 'Nombre'], ['area', 'Área'], ['puesto', 'Puesto'], ['rol_compra', 'Rol en la relación'], ['influencia', 'Influencia'], ['postura', 'Postura'], ['conoce', 'Quién la conoce'], ['estado', 'Estado']].map(([col, label]) => <Th key={col} col={col!} label={label!} orden={ordenPersonas} setOrden={setOrdenPersonas} />)}</tr></thead><tbody>{personasOrdenadas.map(p => <tr key={p.id}>
    <td><Link to="/personas/$personaId" params={{ personaId: p.id }} className="table-link inline-flex items-center gap-3">{p.foto_url ? <img src={p.foto_url} alt="" className="avatar object-cover shrink-0" loading="lazy" /> : <span className="avatar shrink-0">{initials(p.nombre)}</span>}{p.nombre}</Link></td>
    <td>{p.area || '—'}</td><td>{p.puesto || '—'}</td><td>{p.rol_compra ? labels[p.rol_compra] : '—'}</td><td>{p.influencia ? labels[p.influencia] : '—'}</td><td><span className={`posture ${p.postura ?? ''}`}>{p.postura ? labels[p.postura] : '—'}</span></td>
    <td className="whitespace-normal"><div className="flex flex-col gap-1">{relaciones.filter(r => r.persona_id === p.id).length ? relaciones.filter(r => r.persona_id === p.id).map(r => <span key={r.id}>{r.nombre ?? (r.perfil_id ? user.get(r.perfil_id) : undefined) ?? '—'} <small className="text-muted-foreground">· fuerza {r.fuerza} de 5</small></span>) : <span className="text-muted-foreground">Nadie todavía</span>}</div></td>
    <td>{labels[p.estado] ?? p.estado}</td>
   </tr>)}{personas.length === 0 && <tr><td colSpan={8} className="text-center text-muted-foreground">Aún no hay personas. Agrega a quienes deciden, usan o influyen en esta cuenta.</td></tr>}</tbody></table></div>
  </>}
  {tab === 'Interacciones' && <InteraccionesTab cuentaId={c.id} personas={personas} />}
  {tab === 'Compromisos' && <CompromisosTab cuentaId={c.id} />}
  {tab === 'Expediente' && <ExpedienteTab cuentaId={c.id} />}
  {tab === 'Notas' && <NotasTab cuentaId={c.id} nombre={c.nombre} />}
  {tab === 'Bitácora' && <BitacoraTab cuentaId={c.id} personas={personas} />}
  {tab === 'Adjuntos' && <AdjuntosTab cuentaId={c.id} />}
  <InteraccionDialog inicial={inter ? { cuentaId: c.id } : null} onClose={() => setInter(false)} />
  {permisos.reasignar && <ReasignarDialog open={reasignar} onClose={() => setReasignar(false)} cuenta={c} usuarios={cat.usuarios.filter(u => u.activo)} />}
 </>;
}
function Info({ label, value }: { label: string; value: string }) { return <div className="info"><span>{label}</span><strong>{value}</strong></div>; }
function ReasignarDialog({ open, onClose, cuenta, usuarios }: { open: boolean; onClose: () => void; cuenta: { id: string; titular_id: string; respaldo_id: string | null }; usuarios: { id: string; nombre: string }[] }) {
 const client = useQueryClient(); const run = useServerFn(reasignarCuenta);
 const [t, setT] = useState(cuenta.titular_id); const [r, setR] = useState(cuenta.respaldo_id ?? ''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 async function submit(e: FormEvent) { e.preventDefault(); setError(''); if (t === r) { setError('El respaldo debe ser distinto del titular.'); return; } setBusy(true); try { await run({ data: { id: cuenta.id, titular_id: t, respaldo_id: r || null } }); await Promise.all([client.invalidateQueries({ queryKey: ['cuenta', cuenta.id] }), client.invalidateQueries({ queryKey: ['cuentas'] })]); toast.success('Cuenta reasignada.'); onClose(); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo reasignar.'); } finally { setBusy(false); } }
 return <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Cambiar titular o respaldo</DialogTitle><DialogDescription>El nuevo titular debe estar activo.</DialogDescription></DialogHeader><form className="dialog-form" onSubmit={submit}><div><label htmlFor="r-titular">Titular</label><select id="r-titular" value={t} onChange={e => setT(e.target.value)}>{usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></div><div><label htmlFor="r-respaldo">Respaldo</label><select id="r-respaldo" value={r} onChange={e => setR(e.target.value)}><option value="">Sin respaldo</option>{usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></div>{error && <p role="alert" className="form-error">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button></div></form></DialogContent></Dialog>;
}
