import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, MessageSquarePlus, Pencil, Plus, StickyNote, Archive } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { conocimientoQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { EditarInteraccion, EditarCompromiso, RegistrarCompromiso, CumplirCompromiso, type InterEdit, type CompEdit } from './editar-registro';
import { saveTransaccion, savePregunta, responderPregunta } from '@/lib/conocimiento.functions';
import { compromisoLabel, filtrarCompromisosPersona, filtrarInteraccionesPersona, filtrarPreguntasBitacora, interaccionLabel, transaccionLabel, transaccionSchema, errorTransaccion, estadosPosibles, type EstadoTransaccion } from '@/lib/conocimiento';
import { formatDate } from '@/lib/contacto';
import { hoyMx } from '@/lib/cuentas';
import { InteraccionDialog, type InteraccionInicial } from './interaccion-dialog';
import { NotaCard, NotaRapidaDialog } from './notas';
import { AdjuntosPanel } from './adjuntos-panel';
import { AudioPrivado } from './audio-privado';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const f = (d: string) => formatDate(d.length === 10 ? `${d}T12:00:00` : d);
type Personas = { id: string; nombre: string }[];
function useCon(id: string) { return useQuery(conocimientoQuery(id)); }
const Cargando = () => <p className="field-help">Cargando…</p>;

export function InteraccionesTab({ cuentaId, personas, personaId }: { cuentaId: string; personas: Personas; personaId?: string }) {
 const { data } = useCon(cuentaId); const [inter, setInter] = useState<InteraccionInicial | null>(null); const [ed, setEd] = useState<InterEdit | null>(null);
 if (!data) return <Cargando />;
 const nombre = new Map(personas.map(p => [p.id, p.nombre])); const titulo = new Map(data.notas.map(n => [n.id, n.titulo]));
 const interacciones = filtrarInteraccionesPersona(data.interacciones, personaId);
 return <>
  <div className="tab-actions"><p className="coverage-note">{interacciones.length} {interacciones.length === 1 ? 'interacción registrada' : 'interacciones registradas'}{personaId ? ' con esta persona.' : '.'}</p>{data.permisos.operar && <Button onClick={() => setInter({ cuentaId, ...(personaId ? { personaId } : {}) })}><MessageSquarePlus />Registrar interacción</Button>}</div>
  {interacciones.length === 0 ? <div className="empty-state"><h2>Sin interacciones</h2><p>{personaId ? 'Registra la primera conversación con esta persona: toma menos de 3 minutos.' : 'Registra la primera conversación con esta cuenta: toma menos de 3 minutos.'}</p></div> :
  <ol className="timeline">{interacciones.map(i => <li key={i.id}><div className="timeline-date">{f(i.fecha)}<small>{interaccionLabel[i.tipo]}</small></div><div className="min-w-0"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><span className="folio">I-{i.folio}</span> <strong>{(personaId ? [personaId] : i.personas).map(p => nombre.get(p) ?? '—').join(', ')}</strong></div>{(data.permisos.plantilla || i.creado_por === data.yo) && <Button size="sm" variant="ghost" className="shrink-0" aria-label={`Editar interacción I-${i.folio}`} onClick={() => setEd({ id: i.id, folio: i.folio, fecha: i.fecha, tipo: i.tipo, que_paso: i.que_paso })}><Pencil />Editar</Button>}</div>{i.que_paso && <p className="whitespace-pre-line">{i.que_paso}</p>}{i.nota_voz_url && <AudioPrivado ruta={i.nota_voz_url} />}{i.nota_origen_id && <small className="block text-muted-foreground mt-1">A partir de la nota: {titulo.get(i.nota_origen_id) ?? 'nota'}</small>}{data.compromisos.filter(c => c.interaccion_id === i.id).map(c => <small key={c.id} className="block mt-1"><span className="folio">C-{c.folio}</span> Compromiso: {c.descripcion} · {f(c.fecha_limite)}</small>)}</div></li>)}</ol>}
  <InteraccionDialog inicial={inter} onClose={() => setInter(null)} />
  <EditarInteraccion i={ed} onClose={() => setEd(null)} />
 </>;
}

export function CompromisosTab({ cuentaId, personaId }: { cuentaId: string; personaId?: string }) {
 const { data } = useCon(cuentaId); const { data: cat } = useSuspenseQuery(catalogosQuery); const [ed, setEd] = useState<CompEdit | null>(null);
 const [cumpliendo, setCumpliendo] = useState<Pick<CompEdit, 'id' | 'folio'> | null>(null);
 const [nuevo, setNuevo] = useState(false); const [orden, setOrden] = useState<Orden>(null);
 if (!data) return <Cargando />;
 const user = new Map(cat.usuarios.map(u => [u.id, u.nombre]));
 const compromisos = filtrarCompromisosPersona(data.compromisos, personaId);
 const rows = ordenar(compromisos, orden, (c, col) => col === 'folio' ? c.folio : col === 'responsable' ? user.get(c.responsable_id) : col === 'estado' ? compromisoLabel[c.estado] : (c as Record<string, unknown>)[col] as string);
 const p = { orden, setOrden };
 return <>
  <div className="tab-actions"><p className="coverage-note">{personaId ? 'Acuerdos relacionados con esta persona, con responsable y fecha límite.' : 'Acuerdos con el cliente, con responsable y fecha límite.'}</p>{(data.permisos.operar || data.permisos.plantilla) && <Button onClick={() => setNuevo(true)}><Plus />Registrar compromiso</Button>}</div>
  {compromisos.length === 0 ? <div className="empty-state"><h2>Sin compromisos</h2><p>Registra uno aquí o al capturar una interacción.</p></div> :
  <div className="table-wrap"><table className="user-table"><thead><tr><Th col="folio" label="ID" {...p} /><Th col="descripcion" label="Compromiso" {...p} /><Th col="responsable" label="Responsable" {...p} /><Th col="fecha_limite" label="Fecha límite" {...p} /><Th col="estado" label="Estado" {...p} /><th></th></tr></thead><tbody>{rows.map(c => <tr key={c.id}><td className="folio">C-{c.folio}</td><td className="whitespace-normal">{c.descripcion}{c.evidencia_cumplimiento && <small className="block text-muted-foreground mt-1">Evidencia: {c.evidencia_cumplimiento}</small>}</td><td>{user.get(c.responsable_id) ?? '—'}</td><td>{f(c.fecha_limite)}</td><td><span className={`commit-state ${c.estado}`}>{compromisoLabel[c.estado]}</span></td><td className="text-right">{c.estado !== 'cumplido' && c.puedeCumplir && <Button size="sm" variant="outline" onClick={() => setCumpliendo({ id: c.id, folio: c.folio })}><Check />Marcar cumplido</Button>}{(data.permisos.plantilla || c.creado_por === data.yo) && <Button size="sm" variant="ghost" aria-label={`Editar compromiso C-${c.folio}`} onClick={() => setEd({ id: c.id, folio: c.folio, descripcion: c.descripcion, responsable_id: c.responsable_id, fecha_limite: c.fecha_limite })}><Pencil />Editar</Button>}</td></tr>)}</tbody></table></div>}
  <EditarCompromiso c={ed} onClose={() => setEd(null)} /><CumplirCompromiso c={cumpliendo} onClose={() => setCumpliendo(null)} /><RegistrarCompromiso open={nuevo} cuentaId={cuentaId} {...(personaId ? { personaId } : {})} onClose={() => setNuevo(false)} />
 </>;
}

type Tx = { id: string; tipo: string; linea_producto_id: string | null; descripcion: string | null; monto: number; fecha: string; estado: string; razon_id: string | null; por_que_creemos: string | null; que_mas_pudo_pasar: string | null; creado_por: string | null };
export function ExpedienteTab({ cuentaId }: { cuentaId: string }) {
 const { data } = useCon(cuentaId); const [edit, setEdit] = useState<Tx | 'nueva' | null>(null);
 if (!data) return <Cargando />;
 const linea = new Map(data.lineas.map(l => [l.id, l.nombre])); const razon = new Map(data.razones.map(r => [r.id, r.nombre]));
 const estados = ['cotizada', 'ganada', 'entregada', 'perdida'].filter(e => data.transacciones.some(t => t.estado === e));
 const puedeEditar = (t: Tx) => data.permisos.plantilla || t.creado_por === data.yo;
 return <>
  <div className="tab-actions"><p className="coverage-note">Cotizaciones y ventas en MXN.</p>{data.permisos.transacciones && <Button onClick={() => setEdit('nueva')}><Plus />Nueva transacción</Button>}</div>
  {data.transacciones.length === 0 ? <div className="empty-state"><h2>Sin transacciones</h2><p>Aquí aparecerán cotizaciones y ventas de esta cuenta.</p></div> : estados.map(e => <div key={e} className="mb-8"><h2 className="group-title">{transaccionLabel[e]} <span>{data.transacciones.filter(t => t.estado === e).length}</span></h2><div className="table-wrap"><table className="user-table"><thead><tr><th>Fecha</th><th>Tipo</th><th>Línea</th><th>Descripción</th><th>Razón</th><th>Monto</th><th></th></tr></thead><tbody>{data.transacciones.filter(t => t.estado === e).map(t => <tr key={t.id}><td>{f(t.fecha)}</td><td>{transaccionLabel[t.tipo]}</td><td>{t.linea_producto_id ? linea.get(t.linea_producto_id) : '—'}</td><td className="whitespace-normal">{t.descripcion ?? '—'}</td><td>{t.razon_id ? razon.get(t.razon_id) : '—'}</td><td>{mxn.format(Number(t.monto))}</td><td className="text-right">{puedeEditar(t) && <Button size="icon" variant="ghost" aria-label="Editar transacción" onClick={() => setEdit(t)}><Pencil /></Button>}</td></tr>)}</tbody></table></div></div>)}
  <Dialog open={edit !== null} onOpenChange={o => { if (!o) setEdit(null); }}><DialogContent>{edit !== null && <TxForm key={edit === 'nueva' ? 'n' : edit.id} cuentaId={cuentaId} t={edit === 'nueva' ? null : edit} razones={data.razones} lineas={data.lineas} onClose={() => setEdit(null)} />}</DialogContent></Dialog>
 </>;
}
function TxForm({ cuentaId, t, razones, lineas, onClose }: { cuentaId: string; t: Tx | null; razones: { id: string; nombre: string; aplica_a: string }[]; lineas: { id: string; nombre: string }[]; onClose: () => void }) {
 const client = useQueryClient(); const save = useServerFn(saveTransaccion);
 const [v, setV] = useState({ tipo: t?.tipo ?? 'cotizacion', linea_producto_id: t?.linea_producto_id ?? '', descripcion: t?.descripcion ?? '', monto: t ? String(t.monto) : '', fecha: t?.fecha ?? hoyMx(), estado: t?.estado ?? 'cotizada', razon_id: t?.razon_id ?? '', por_que_creemos: t?.por_que_creemos ?? '', que_mas_pudo_pasar: t?.que_mas_pudo_pasar ?? '' });
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV(s => ({ ...s, [k]: e.target.value, ...(k === 'estado' ? { razon_id: '' } : {}) }));
 const aplica = v.estado === 'perdida' ? 'no_compra' : 'compra'; const pideRazon = v.estado !== 'cotizada';
 async function submit(e: FormEvent) {
  e.preventDefault(); setError('');
  const payload = { ...(t ? { id: t.id } : {}), cuenta_id: cuentaId, tipo: v.tipo, linea_producto_id: v.linea_producto_id || null, descripcion: v.descripcion || null, monto: v.monto === '' ? Number.NaN : Number(v.monto), fecha: v.fecha, estado: v.estado, razon_id: v.razon_id || null, por_que_creemos: v.por_que_creemos || null, que_mas_pudo_pasar: v.que_mas_pudo_pasar || null };
  const p = transaccionSchema.safeParse(payload); if (!p.success) { setError(p.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
  const te = errorTransaccion((t?.estado as EstadoTransaccion) ?? null, p.data.estado, p.data.razon_id); if (te) { setError(te); return; }
  setBusy(true); try { await save({ data: p.data }); await client.invalidateQueries({ queryKey: ['conocimiento', cuentaId] }); await client.invalidateQueries({ queryKey: ['cuenta', cuentaId] }); toast.success('Transacción guardada.'); onClose(); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); }
 }
 return <><DialogHeader><DialogTitle>{t ? 'Editar transacción' : 'Nueva transacción'}</DialogTitle><DialogDescription>Una cotización pasa a ganada o perdida; una ganada pasa a entregada.</DialogDescription></DialogHeader>
  <form className="dialog-form" onSubmit={submit} noValidate>
   <div className="form-grid-2"><label><span className="mini-label">Tipo *</span><select value={v.tipo} onChange={set('tipo')}><option value="cotizacion">Cotización</option><option value="venta">Venta</option></select></label><label><span className="mini-label">Estado *</span><select value={v.estado} onChange={set('estado')}>{estadosPosibles((t?.estado as EstadoTransaccion) ?? null).map(s => <option key={s} value={s}>{transaccionLabel[s]}</option>)}</select></label></div>
   <div className="form-grid-2"><label><span className="mini-label">Monto en MXN *</span><input inputMode="decimal" value={v.monto} onChange={set('monto')} placeholder="0" /></label><label><span className="mini-label">Fecha *</span><input type="date" value={v.fecha} onChange={set('fecha')} /></label></div>
   <label><span className="mini-label">Línea de producto</span><select value={v.linea_producto_id} onChange={set('linea_producto_id')}><option value="">Sin especificar</option>{lineas.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select></label>
   <label><span className="mini-label">Descripción</span><textarea rows={2} value={v.descripcion} onChange={set('descripcion')} /></label>
   {pideRazon && <label><span className="mini-label">Razón principal *</span><select value={v.razon_id} onChange={set('razon_id')}><option value="">Elige la razón</option>{razones.filter(r => r.aplica_a === aplica).map(r => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></label>}
   <label><span className="mini-label">Por qué creemos que compró o no</span><textarea rows={2} value={v.por_que_creemos} onChange={set('por_que_creemos')} /></label>
   <label><span className="mini-label">Qué más pudo pasar</span><textarea rows={2} value={v.que_mas_pudo_pasar} onChange={set('que_mas_pudo_pasar')} /></label>
   {error && <p role="alert" className="form-error">{error}</p>}
   <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button></div>
  </form></>;
}

export function NotasTab({ cuentaId, nombre, personaId }: { cuentaId: string; nombre: string; personaId?: string }) {
 const { data } = useCon(cuentaId); const { data: identity } = useSuspenseQuery(identityQuery); const [open, setOpen] = useState(false);
 if (!data) return <Cargando />;
 const analista = identity.roles.some(r => r !== 'ejecutivo');
 const notas = personaId ? data.notas.filter(n => n.personas.includes(personaId)) : data.notas;
 return <>
  <div className="tab-actions"><p className="coverage-note">{personaId ? 'Notas vinculadas a esta persona.' : 'Notas de la cuenta, de sus personas y de su industria.'}</p>{data.permisos.notaRapida && <Button onClick={() => setOpen(true)}><StickyNote />Nota rápida</Button>}</div>
  {notas.length === 0 ? <div className="empty-state"><h2>Sin notas</h2><p>{personaId ? 'Guarda aquí criterios, preferencias o cambios de esta persona.' : 'Guarda aquí criterios, cambios de persona o cómo compra este cliente.'}</p></div> : <div className="note-grid">{notas.map(n => <NotaCard key={n.id} n={n} hoy={data.hoy} org={identity.profile.organizacion_id} puedeRiesgo={analista || n.creado_por === identity.profile.id} puedeEditar={n.puedeEditar} />)}</div>}
  <NotaRapidaDialog open={open} onClose={() => setOpen(false)} cuentaId={cuentaId} {...(personaId ? { personaId } : {})} nombre={nombre} />
 </>;
}

export function BitacoraTab({ cuentaId, personas, personaId }: { cuentaId: string; personas: Personas; personaId?: string }) {
 const { data } = useCon(cuentaId); const { data: cat } = useSuspenseQuery(catalogosQuery); const client = useQueryClient(); const guardar = useServerFn(savePregunta); const responder = useServerFn(responderPregunta);
 const [sinResp, setSinResp] = useState(false); const [nueva, setNueva] = useState(''); const [plantilla, setPlantilla] = useState(false); const [abierta, setAbierta] = useState<string | null>(null); const [resp, setResp] = useState(''); const [respPersona, setRespPersona] = useState(''); const [editando, setEditando] = useState<{ id: string; texto: string } | null>(null);
 if (!data) return <Cargando />;
 const user = new Map(cat.usuarios.map(u => [u.id, u.nombre])); const per = new Map(personas.map(p => [p.id, p.nombre]));
 const preguntas = filtrarPreguntasBitacora(data.preguntas, personaId).map(p => ({ ...p, respuesta: personaId ? data.respuestas.find(r => r.pregunta_id === p.id && r.persona_id === personaId) ?? null : p.respuesta }));
 const refrescar = () => Promise.all(['conocimiento', 'contexto-interaccion'].map(k => client.invalidateQueries({ queryKey: [k] })));
 async function agregar(e: FormEvent) { e.preventDefault(); try { await guardar({ data: { texto: nueva, cuenta_id: personaId || plantilla ? null : cuentaId, ...(personaId ? { origen: 'persona' as const } : {}), archivar: false } }); setNueva(''); await refrescar(); toast.success('Pregunta agregada.'); } catch (err) { toast.error(err instanceof Error ? err.message : 'No se pudo.'); } }
 async function editar(id: string, texto: string, archivar: boolean) { try { await guardar({ data: { id, texto, cuenta_id: null, archivar } }); setEditando(null); await refrescar(); } catch (err) { toast.error(err instanceof Error ? err.message : 'No se pudo.'); } }
 async function enviar(e: FormEvent, pregunta_id: string) { e.preventDefault(); try { await responder({ data: { pregunta_id, cuenta_id: cuentaId, persona_id: personaId ?? (respPersona || null), contenido: resp } }); setResp(''); setRespPersona(''); setAbierta(null); await refrescar(); toast.success('Respuesta guardada.'); } catch (err) { toast.error(err instanceof Error ? err.message : 'No se pudo.'); } }
 const lista = preguntas.filter(p => !sinResp || !p.respuesta);
 return <>
  <div className="tab-actions"><label className="check-line"><input type="checkbox" checked={sinResp} onChange={e => setSinResp(e.target.checked)} />Sin responder ({preguntas.filter(p => !p.respuesta).length})</label></div>
  {lista.length === 0 ? <div className="empty-state"><h2>{sinResp ? 'Todo respondido' : 'Sin preguntas'}</h2><p>{personaId ? 'Las preguntas del perfil profesional de esta persona aparecen aquí.' : 'Las preguntas de la plantilla y las de esta cuenta aparecen aquí.'}</p></div> :
  <ul className="question-list">{lista.map(p => { const puedeEditar = p.origen === 'cuenta' ? data.permisos.preguntaCuenta : data.permisos.plantilla; return <li key={p.id}>
   <div className="question-head">{editando?.id === p.id ? <form className="inline-row flex-1" onSubmit={e => { e.preventDefault(); void editar(p.id, editando.texto, false); }}><input aria-label="Texto de la pregunta" value={editando.texto} onChange={e => setEditando({ id: p.id, texto: e.target.value })} /><Button size="sm" type="submit">Guardar</Button></form> : <strong>{p.texto}</strong>}<span className="role-tag">{p.origen === 'persona' ? 'Perfil de persona' : p.origen === 'plantilla' ? 'Plantilla' : 'De esta cuenta'}</span>
    {puedeEditar && editando?.id !== p.id && <><Button size="icon" variant="ghost" aria-label="Editar pregunta" onClick={() => setEditando({ id: p.id, texto: p.texto })}><Pencil /></Button><Button size="icon" variant="ghost" aria-label="Archivar pregunta" onClick={() => editar(p.id, p.texto, true)}><Archive /></Button></>}</div>
   {p.respuesta ? <p className="answer">{p.respuesta.contenido}<small>{user.get(p.respuesta.autor_id) ?? '—'} · {f(p.respuesta.fecha)}{p.respuesta.persona_id ? ` · ${per.get(p.respuesta.persona_id) ?? ''}` : ' · a nivel cuenta'}</small></p> : <p className="answer empty">Sin responder</p>}
   {data.permisos.operar && (abierta === p.id ? <form className="answer-form" onSubmit={e => enviar(e, p.id)}><textarea rows={2} aria-label="Respuesta" value={resp} onChange={e => setResp(e.target.value)} autoFocus /><div className="inline-row">{personaId ? <span className="field-help">Respuesta para {per.get(personaId) ?? 'esta persona'}.</span> : <select aria-label="Persona" value={respPersona} onChange={e => setRespPersona(e.target.value)}><option value="">A nivel cuenta</option>{personas.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}<Button size="sm" type="submit" disabled={!resp.trim()}>Guardar respuesta</Button><Button size="sm" variant="ghost" type="button" onClick={() => setAbierta(null)}>Cancelar</Button></div></form> : <Button size="sm" variant="ghost" onClick={() => { setAbierta(p.id); setResp(''); }}>{p.respuesta ? 'Actualizar respuesta' : 'Responder'}</Button>)}
  </li>; })}</ul>}
  {(personaId ? data.permisos.plantilla : (data.permisos.preguntaCuenta || data.permisos.plantilla)) && <form className="question-add" onSubmit={agregar}><input aria-label="Nueva pregunta" placeholder="Agrega una pregunta" value={nueva} onChange={e => setNueva(e.target.value)} />{!personaId && data.permisos.plantilla && <label className="check-line"><input type="checkbox" checked={plantilla} onChange={e => setPlantilla(e.target.checked)} />En la plantilla de la organización</label>}<Button type="submit" variant="outline" disabled={nueva.trim().length < 3}><Plus />Agregar pregunta</Button></form>}
 </>;
}

export function AdjuntosTab({ cuentaId }: { cuentaId: string }) {
 const { data } = useCon(cuentaId); const { data: identity } = useSuspenseQuery(identityQuery);
 if (!data) return <Cargando />;
 const puede = data.permisos.operar || identity.roles.includes('analista');
 return <AdjuntosPanel tipo="cuentas" id={cuentaId} org={identity.profile.organizacion_id} carpeta={cuentaId} puedeAgregar={puede} />;
}
