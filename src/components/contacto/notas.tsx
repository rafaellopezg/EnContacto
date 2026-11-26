import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { CheckCircle2, ExternalLink, Paperclip, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { crearNota, validarNota, setRiesgo, addAdjunto } from '@/lib/conocimiento.functions';
import { notaSchema, tiposNota, tipoNotaLabel, validacionNota, estadosRiesgo, riesgoLabel } from '@/lib/conocimiento';
import { catalogosQuery, cuentasQuery } from '@/lib/cuentas.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { notasQuery } from '@/lib/conocimiento.queries';
import { formatDate } from '@/lib/contacto';
import { AdjuntosPanel, subirArchivo, validarArchivo, ACEPTA } from './adjuntos-panel';

const fecha = (d: string) => formatDate(d.length === 10 ? `${d}T12:00:00` : d);
export type NotaVista = { id: string; tipo: string; titulo: string; contenido: string | null; fuente: string | null; enlace: string | null; fecha_ultima_validacion: string | null; estado_riesgo: string | null; creado_por: string | null; creado_en: string; cuentas?: string[]; industrias?: string[]; personas?: string[] };

function Picker({ label, opciones, valor, onChange }: { label: string; opciones: { id: string; nombre: string; extra?: string | undefined }[]; valor: string[]; onChange: (v: string[]) => void }) {
 const [q, setQ] = useState(''); const sel = new Set(valor);
 const vis = opciones.filter(o => !sel.has(o.id) && (`${o.nombre} ${o.extra ?? ''}`).toLowerCase().includes(q.toLowerCase())).slice(0, 6);
 return <div className="picker"><span className="mini-label">{label}</span><div className="chip-pick">{opciones.filter(o => sel.has(o.id)).map(o => <button type="button" key={o.id} className="on" onClick={() => onChange(valor.filter(v => v !== o.id))} aria-label={`Quitar ${o.nombre}`}>{o.nombre}<X size={11} /></button>)}</div>
  <input aria-label={`Buscar ${label.toLowerCase()}`} placeholder="Escribe para buscar…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && vis[0]) { e.preventDefault(); onChange([...valor, vis[0].id]); setQ(''); } }} />
  {q && <div className="picker-list">{vis.map(o => <button type="button" key={o.id} onClick={() => { onChange([...valor, o.id]); setQ(''); }}>{o.nombre}{o.extra && <small>{o.extra}</small>}</button>)}{vis.length === 0 && <small className="field-help">Sin resultados</small>}</div>}
 </div>;
}

/** Formulario de nota. En modo rápido los vínculos vienen fijos desde la cuenta o la persona. */
export function NotaForm({ fijos, personasOpc, onSaved, rapida = false }: { fijos?: { cuentas?: string[]; personas?: string[] }; personasOpc?: { id: string; nombre: string; cuenta_id: string }[]; onSaved?: () => void; rapida?: boolean }) {
 const { data: cat } = useSuspenseQuery(catalogosQuery); const { data: identity } = useSuspenseQuery(identityQuery); const { data: cuentas = [] } = useQuery({ ...cuentasQuery, enabled: !rapida });
 const client = useQueryClient(); const save = useServerFn(crearNota); const add = useServerFn(addAdjunto);
 const [tipo, setTipo] = useState<string>(rapida ? 'criterio' : 'noticia_industria'); const [titulo, setTitulo] = useState(''); const [contenido, setContenido] = useState(''); const [fuente, setFuente] = useState(''); const [enlace, setEnlace] = useState('');
 const [ind, setInd] = useState<string[]>([]); const [cts, setCts] = useState<string[]>(fijos?.cuentas ?? []); const [per, setPer] = useState<string[]>(fijos?.personas ?? []); const [files, setFiles] = useState<File[]>([]);
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [guardadas, setGuardadas] = useState(0); const tituloRef = useRef<HTMLInputElement>(null);
 const nombreCuenta = useMemo(() => new Map(cuentas.map(c => [c.id, c.nombre])), [cuentas]);
 async function submit(e?: FormEvent) {
  e?.preventDefault(); setError('');
  const parsed = notaSchema.safeParse({ tipo, titulo, contenido, fuente, enlace, industrias: ind, cuentas: cts, personas: per }); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
  for (const f of files) { const m = validarArchivo(f); if (m) { setError(m); return; } }
  setBusy(true);
  try { const { id } = await save({ data: parsed.data }); for (const f of files) { const r = await subirArchivo(identity.profile.organizacion_id, 'notas', f, f.name); await add({ data: { entidad_tipo: 'notas', entidad_id: id, tipo: 'archivo', nombre: f.name, ruta_storage: r, enlace: null, fuente: null, tamano_bytes: f.size } }); }
   await Promise.all(['notas', 'conocimiento', 'razones'].map(k => client.invalidateQueries({ queryKey: [k] }))); toast.success('Nota guardada.'); setGuardadas(n => n + 1);
   setTitulo(''); setContenido(''); setFuente(''); setEnlace(''); setFiles([]); tituloRef.current?.focus(); onSaved?.();
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); }
 }
 return <form className="dialog-form" onSubmit={submit} noValidate onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void submit(); } }}>
  <div className="form-grid-2"><label><span className="mini-label">Tipo *</span><select value={tipo} onChange={e => setTipo(e.target.value)}>{tiposNota.map(t => <option key={t} value={t}>{tipoNotaLabel[t]}</option>)}</select></label><label><span className="mini-label">Título *</span><input ref={tituloRef} value={titulo} onChange={e => setTitulo(e.target.value)} autoFocus /></label></div>
  <label><span className="mini-label">Contenido</span><textarea rows={rapida ? 3 : 4} value={contenido} onChange={e => setContenido(e.target.value)} /></label>
  {!rapida && <div className="form-grid-2"><label><span className="mini-label">Fuente</span><input value={fuente} onChange={e => setFuente(e.target.value)} placeholder="Medio, persona o reporte" /></label><label><span className="mini-label">Enlace</span><input value={enlace} onChange={e => setEnlace(e.target.value)} placeholder="https://" /></label></div>}
  {!rapida && <div className="form-grid-3"><Picker label="Industrias" opciones={cat.industrias} valor={ind} onChange={setInd} /><Picker label="Cuentas" opciones={cuentas.map(c => ({ id: c.id, nombre: c.nombre }))} valor={cts} onChange={setCts} /><Picker label="Personas" opciones={(personasOpc ?? []).map(p => ({ id: p.id, nombre: p.nombre, extra: nombreCuenta.get(p.cuenta_id) }))} valor={per} onChange={setPer} /></div>}
  {!rapida && <label className="upload-inline"><Upload size={14} />{files.length ? `${files.length} archivo(s) listo(s)` : 'Adjuntar archivos (opcional, hasta 20 MB)'}<input type="file" multiple accept={ACEPTA} className="sr-only" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label>}
  {error && <p role="alert" className="form-error">{error}</p>}
  <div className="flex justify-between items-center gap-3 flex-wrap"><small className="field-help m-0">{guardadas > 0 ? `${guardadas} nota(s) guardada(s) en esta sesión. ` : ''}{rapida ? '' : 'Ctrl + Enter guarda y deja listos los vínculos para la siguiente.'}</small><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar nota'}</Button></div>
 </form>;
}

export function NotaRapidaDialog({ open, onClose, cuentaId, personaId, nombre }: { open: boolean; onClose: () => void; cuentaId?: string; personaId?: string; nombre: string }) {
 return <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Nota rápida</DialogTitle><DialogDescription>Queda ligada a {nombre}. Por ejemplo: un criterio, un cambio de persona o cómo compra.</DialogDescription></DialogHeader>{open && <NotaForm rapida fijos={{ cuentas: cuentaId ? [cuentaId] : [], personas: personaId ? [personaId] : [] }} onSaved={onClose} />}</DialogContent></Dialog>;
}

export function NotaCard({ n, hoy, puedeRiesgo, org, nombres }: { n: NotaVista; hoy: string; puedeRiesgo: boolean; org: string; nombres?: string[] }) {
 const client = useQueryClient(); const validar = useServerFn(validarNota); const riesgo = useServerFn(setRiesgo); const [adj, setAdj] = useState(false);
 const v = validacionNota(n.tipo, n.fecha_ultima_validacion, hoy);
 const refrescar = () => Promise.all(['notas', 'conocimiento'].map(k => client.invalidateQueries({ queryKey: [k] })));
 async function vigente() { try { await validar({ data: { id: n.id } }); await refrescar(); toast.success('Marcada como vigente.'); } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo validar.'); } }
 async function cambiarRiesgo(estado: string) { try { await riesgo({ data: { id: n.id, estado: estado as never } }); await refrescar(); } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo cambiar.'); } }
 return <article className={`note-card ${v?.desactualizada ? 'stale' : ''}`}>
  <header><span className="note-type">{tipoNotaLabel[n.tipo] ?? n.tipo}</span><small>{fecha(n.creado_en)}</small></header>
  <h3>{n.titulo}</h3>{n.contenido && <p className="whitespace-pre-line">{n.contenido}</p>}
  {(n.fuente || n.enlace) && <p className="note-meta">{n.fuente}{n.enlace && <a href={n.enlace} target="_blank" rel="noopener noreferrer" className="table-link inline-flex items-center gap-1 ml-2">Abrir enlace<ExternalLink size={11} /></a>}</p>}
  {nombres && nombres.length > 0 && <div className="note-links">{nombres.map(x => <span key={x}>{x}</span>)}</div>}
  <footer>
   {v && <span className={v.desactualizada ? 'stale-label' : 'valid-label'}>{v.desactualizada ? `Desactualizada · validada hace ${v.dias} días` : v.dias === 0 ? 'Validada hoy' : `Validada hace ${v.dias} día${v.dias === 1 ? '' : 's'}`}</span>}
   {v && <Button size="sm" variant="outline" onClick={vigente}><CheckCircle2 />Sigue vigente</Button>}
   {n.tipo === 'riesgo' && <select aria-label="Estado del riesgo" value={n.estado_riesgo ?? 'abierto'} disabled={!puedeRiesgo} onChange={e => cambiarRiesgo(e.target.value)} className="risk-select">{estadosRiesgo.map(s => <option key={s} value={s}>{riesgoLabel[s]}</option>)}</select>}
   <Button size="sm" variant="ghost" onClick={() => setAdj(!adj)} aria-expanded={adj}><Paperclip />Adjuntos</Button>
  </footer>
  {adj && <AdjuntosPanel tipo="notas" id={n.id} org={org} carpeta="notas" puedeAgregar={puedeRiesgo} />}
 </article>;
}

export function NotasPage() {
 const { data } = useSuspenseQuery(notasQuery); const { data: cat } = useSuspenseQuery(catalogosQuery); const { data: identity } = useSuspenseQuery(identityQuery); const { data: cuentas = [] } = useQuery(cuentasQuery);
 const [tipo, setTipo] = useState(''); const [q, setQ] = useState('');
 const ind = new Map(cat.industrias.map(i => [i.id, i.nombre])); const cu = new Map(cuentas.map(c => [c.id, c.nombre])); const pe = new Map(data.personas.map(p => [p.id, p.nombre]));
 const analista = identity.roles.some(r => r === 'analista' || r === 'director' || r === 'administrador');
 const lista = data.notas.filter(n => (!tipo || n.tipo === tipo) && `${n.titulo} ${n.contenido ?? ''}`.toLowerCase().includes(q.toLowerCase()));
 return <>
  <div className="page-heading"><div><h1>Notas</h1><p>Lo que sabemos de industrias, cuentas y personas, listo para usarse.</p></div>{analista && <Button variant="outline" asChild><Link to="/uso-notas">Uso de notas</Link></Button>}</div>
  {data.puedeCrear && <section className="summary-box mb-8"><h2>Nueva nota</h2><NotaForm personasOpc={data.personas} /></section>}
  <div className="filter-grid mb-5"><input className="search-box" aria-label="Buscar notas" placeholder="Buscar en notas" value={q} onChange={e => setQ(e.target.value)} /><select className="filter-select" aria-label="Tipo de nota" value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos los tipos</option>{tiposNota.map(t => <option key={t} value={t}>{tipoNotaLabel[t]}</option>)}</select></div>
  {lista.length === 0 ? <div className="empty-state"><h2>Sin notas</h2><p>{data.puedeCrear ? 'Crea la primera con el formulario de arriba.' : 'Aquí aparecerán las notas de tu organización.'}</p></div> :
   <div className="note-grid">{lista.map(n => <NotaCard key={n.id} n={n} hoy={data.hoy} org={identity.profile.organizacion_id} puedeRiesgo={analista || n.creado_por === identity.profile.id} nombres={[...n.industrias.map(x => ind.get(x) ?? ''), ...n.cuentas.map(x => cu.get(x) ?? ''), ...n.personas.map(x => pe.get(x) ?? '')].filter(Boolean)} />)}</div>}
 </>;
}
