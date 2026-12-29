import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link, getRouteApi } from '@tanstack/react-router';
import { Check, CheckCircle2, Download, ExternalLink, FileUp, Paperclip, Pencil, Plus, Search, SlidersHorizontal, Upload, X } from 'lucide-react';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { crearNota, editarNota, validarNota, setRiesgo, addAdjunto } from '@/lib/conocimiento.functions';
import { notaSchema, tiposNota, tipoNotaLabel, validacionNota, estadosRiesgo, riesgoLabel, type EstadoNota } from '@/lib/conocimiento';
import { catalogosQuery, cuentasQuery } from '@/lib/cuentas.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { notasQuery, notasRangoQuery } from '@/lib/conocimiento.queries';
import { formatDate } from '@/lib/contacto';
import { AdjuntosPanel, subirArchivo, validarArchivo, ACEPTA } from './adjuntos-panel';
import { useApertura } from './use-apertura';

import { fechaFiltro, errorRangoFechas } from '@/lib/listas-conocimiento';
const notasRoute = getRouteApi('/_authenticated/notas');
const fecha = (d: string) => formatDate(d.length === 10 ? `${d}T12:00:00` : d);
export type NotaVista = { id: string; tipo: string; estado: string; titulo: string; contenido: string | null; fuente: string | null; enlace: string | null; fecha_ultima_validacion: string | null; estado_riesgo: string | null; creado_por: string | null; creado_en: string; puedeEditar?: boolean; cuentas?: string[]; industrias?: string[]; personas?: string[] };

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

function EditarNota({ n, onDone }: { n: NotaVista; onDone: () => void }) {
 const client = useQueryClient(); const save = useServerFn(editarNota);
 const [estado, setEstado] = useState<EstadoNota>(n.estado === 'inactiva' ? 'inactiva' : 'activa');
 const [tipo, setTipo] = useState<string>(n.tipo); const [titulo, setTitulo] = useState(n.titulo); const [contenido, setContenido] = useState(n.contenido ?? ''); const [fuente, setFuente] = useState(n.fuente ?? ''); const [enlace, setEnlace] = useState(n.enlace ?? '');
 const { data: cat } = useSuspenseQuery(catalogosQuery); const { data: cuentas = [] } = useQuery(cuentasQuery); const { data: nd } = useQuery(notasQuery);
 const [ind, setInd] = useState<string[]>(n.industrias ?? []); const [cts, setCts] = useState<string[]>(n.cuentas ?? []); const [per, setPer] = useState<string[]>(n.personas ?? []);
 const nombreCuenta = new Map(cuentas.map(c => [c.id, c.nombre]));
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 async function submit(e: FormEvent) {
  e.preventDefault(); setError(''); setBusy(true);
  try { await save({ data: { id: n.id, tipo: tipo as never, estado, titulo, contenido, fuente, enlace, industrias: ind, cuentas: cts, personas: per } }); await Promise.all(['notas', 'conocimiento', 'razones'].map(k => client.invalidateQueries({ queryKey: [k] }))); toast.success('Nota actualizada.'); onDone(); }
  catch (e) { const m = e instanceof Error ? e.message : 'No se pudo guardar.'; setError(m.startsWith('[') ? 'Revisa los datos: título de al menos 2 letras y enlace con http:// o https://.' : m); } finally { setBusy(false); }
 }
 return <form className="dialog-form" onSubmit={submit} noValidate>
  <label><span className="mini-label">Estado de la nota</span><select aria-label="Estado de la nota" value={estado} onChange={e => setEstado(e.target.value === 'inactiva' ? 'inactiva' : 'activa')}><option value="activa">Activa</option><option value="inactiva">Inactiva</option></select></label>
  <div className="form-grid-2"><label><span className="mini-label">Tipo *</span><select value={tipo} onChange={e => setTipo(e.target.value)}>{tiposNota.map(t => <option key={t} value={t}>{tipoNotaLabel[t]}</option>)}</select></label><label><span className="mini-label">Título *</span><input value={titulo} onChange={e => setTitulo(e.target.value)} autoFocus /></label></div>
  <label><span className="mini-label">Contenido</span><textarea rows={5} value={contenido} onChange={e => setContenido(e.target.value)} /></label>
  <div className="form-grid-2"><label><span className="mini-label">Fuente</span><input value={fuente} onChange={e => setFuente(e.target.value)} /></label><label><span className="mini-label">Enlace</span><input value={enlace} onChange={e => setEnlace(e.target.value)} placeholder="https://" /></label></div>
  <div className="form-grid-3"><Picker label="Industrias" opciones={cat.industrias} valor={ind} onChange={setInd} /><Picker label="Cuentas" opciones={cuentas.map(c => ({ id: c.id, nombre: c.nombre }))} valor={cts} onChange={setCts} /><Picker label="Personas" opciones={(nd?.personas ?? []).map(p => ({ id: p.id, nombre: p.nombre, extra: nombreCuenta.get(p.cuenta_id) }))} valor={per} onChange={setPer} /></div>
  {error && <p role="alert" className="form-error">{error}</p>}
  <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</Button></div>
 </form>;
}

export function NotaCard({ n, hoy, puedeRiesgo, org, nombres, puedeEditar = false }: { n: NotaVista; hoy: string; puedeRiesgo: boolean; org: string; nombres?: string[]; puedeEditar?: boolean }) {
 useApertura('notas', n.id);
 const client = useQueryClient(); const validar = useServerFn(validarNota); const riesgo = useServerFn(setRiesgo); const [adj, setAdj] = useState(false); const [editando, setEditando] = useState(false);
 if (editando) return <EditarNota n={n} onDone={() => setEditando(false)} />;
 const v = validacionNota(n.tipo, n.fecha_ultima_validacion, hoy);
 const refrescar = () => Promise.all(['notas', 'conocimiento'].map(k => client.invalidateQueries({ queryKey: [k] })));
 async function vigente() { try { await validar({ data: { id: n.id } }); await refrescar(); toast.success('Marcada como vigente.'); } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo validar.'); } }
 async function cambiarRiesgo(estado: string) { try { await riesgo({ data: { id: n.id, estado: estado as never } }); await refrescar(); } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo cambiar.'); } }
 return <article className={`note-card ${v?.desactualizada ? 'stale' : ''}`}>
  <header><span className="note-type">{tipoNotaLabel[n.tipo] ?? n.tipo} · {n.estado === 'inactiva' ? 'Inactiva' : 'Activa'}</span><small>{fecha(n.creado_en)}</small></header>
  <h3>{n.titulo}</h3>{n.contenido && <p className="whitespace-pre-line">{n.contenido}</p>}
  {(n.fuente || n.enlace) && <p className="note-meta">{n.fuente}{n.enlace && <a href={n.enlace} target="_blank" rel="noopener noreferrer" className="table-link inline-flex items-center gap-1 ml-2">Abrir enlace<ExternalLink size={11} /></a>}</p>}
  {nombres && nombres.length > 0 && <div className="note-links">{nombres.map(x => <span key={x}>{x}</span>)}</div>}
  <footer>
   {v && <span className={v.desactualizada ? 'stale-label' : 'valid-label'}>{v.desactualizada ? `Desactualizada · validada hace ${v.dias} días` : v.dias === 0 ? 'Validada hoy' : `Validada hace ${v.dias} día${v.dias === 1 ? '' : 's'}`}</span>}
   {v && <Button size="sm" variant="outline" onClick={vigente}><CheckCircle2 />Sigue vigente</Button>}
   {n.tipo === 'riesgo' && <select aria-label="Estado del riesgo" value={n.estado_riesgo ?? 'abierto'} disabled={!puedeRiesgo} onChange={e => cambiarRiesgo(e.target.value)} className="risk-select">{estadosRiesgo.map(s => <option key={s} value={s}>{riesgoLabel[s]}</option>)}</select>}
   <Button size="sm" variant="ghost" onClick={() => setAdj(!adj)} aria-expanded={adj}><Paperclip />Adjuntos</Button>
   {puedeEditar && <Button size="sm" variant="outline" onClick={() => setEditando(true)}><Pencil />Editar</Button>}
  </footer>
  {adj && <AdjuntosPanel tipo="notas" id={n.id} org={org} carpeta="notas" puedeAgregar={puedeRiesgo} />}
 </article>;
}

function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: (readonly [string, string])[] }) {
 return <div><label className="mini-label">{label}</label><select className="filter-select w-full" aria-label={label} value={value} onChange={e => onChange(e.target.value)}><option value="">Todos</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
}

const columnasNotas = ['tipo', 'titulo', 'contenido', 'fuente', 'enlace', 'industria', 'cuenta'] as const;
type FilaNota = { fila: number; titulo: string; error: string | null; datos: ReturnType<typeof notaSchema.parse> | null };

function ImportarNotasDialog({ open, onClose, industrias, cuentas }: { open: boolean; onClose: () => void; industrias: { id: string; nombre: string }[]; cuentas: { id: string; nombre: string }[] }) {
 const client = useQueryClient(); const save = useServerFn(crearNota);
 const [filas, setFilas] = useState<FilaNota[] | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [hechas, setHechas] = useState<number | null>(null);
 const norm = (x: unknown) => String(x ?? '').trim().toLowerCase();
 async function plantilla() { const XLSX = await import('xlsx'); const ws = XLSX.utils.json_to_sheet([{ tipo: 'Noticia de industria', titulo: 'Nueva norma de empaque', contenido: 'Resumen de la nota', fuente: 'El Economista', enlace: 'https://ejemplo.com', industria: industrias[0]?.nombre ?? '', cuenta: '' }], { header: [...columnasNotas] }); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'notas'); XLSX.writeFile(wb, 'plantilla-notas.xlsx'); }
 async function subir(file: File) {
  setError(''); setFilas(null); setHechas(null); setBusy(true);
  try {
   const XLSX = await import('xlsx'); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0] ?? '']; if (!ws) throw new Error('El archivo no tiene hojas.');
   const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: '', raw: false }).filter(r => Object.values(r).some(x => String(x).trim()));
   if (!rows.length) throw new Error('El archivo no tiene filas.'); if (rows.length > 500) throw new Error('Sube como máximo 500 notas por archivo.');
   const ind = new Map(industrias.map(i => [norm(i.nombre), i.id])); const cu = new Map(cuentas.map(c => [norm(c.nombre), c.id]));
   const tipoDe = (t: string) => tiposNota.find(k => k === norm(t) || norm(tipoNotaLabel[k]) === norm(t));
   setFilas(rows.map((r, n) => {
    const errs: string[] = []; const t = tipoDe(r['tipo'] ?? ''); if (!t) errs.push('Tipo no reconocido');
    const iId = norm(r['industria']) ? ind.get(norm(r['industria'])) : undefined; if (norm(r['industria']) && !iId) errs.push('Industria no encontrada');
    const cId = norm(r['cuenta']) ? cu.get(norm(r['cuenta'])) : undefined; if (norm(r['cuenta']) && !cId) errs.push('Cuenta no encontrada');
    const p = notaSchema.safeParse({ tipo: t ?? 'criterio', titulo: r['titulo'] ?? '', contenido: r['contenido'] ?? '', fuente: r['fuente'] ?? '', enlace: r['enlace'] ?? '', industrias: iId ? [iId] : [], cuentas: cId ? [cId] : [], personas: [] });
    if (!p.success) errs.push(p.error.issues[0]?.message ?? 'Datos inválidos');
    return { fila: n + 2, titulo: String(r['titulo'] ?? ''), error: errs.length ? errs.join(' · ') : null, datos: p.success && !errs.length ? p.data : null };
   }));
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo leer el archivo.'); } finally { setBusy(false); }
 }
 const listas = filas?.filter(f => f.datos) ?? [];
 async function guardar() {
  setBusy(true); setError(''); let ok = 0; const fallos: string[] = [];
  for (const f of listas) { try { await save({ data: f.datos! }); ok++; } catch (e) { fallos.push(`Fila ${f.fila}: ${e instanceof Error ? e.message : 'error'}`); } }
  await Promise.all(['notas', 'conocimiento', 'razones'].map(k => client.invalidateQueries({ queryKey: [k] })));
  setHechas(ok); setFilas(null); setBusy(false); if (fallos.length) setError(fallos.join(' · ')); else toast.success(`${ok} notas importadas.`);
 }
 return <Dialog open={open} onOpenChange={o => { if (!o) { onClose(); setFilas(null); setHechas(null); setError(''); } }}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Importar notas</DialogTitle><DialogDescription>Columnas: {columnasNotas.join(', ')}. Revisa la vista previa; nada se guarda hasta que confirmes.</DialogDescription></DialogHeader>
  <div className="flex gap-2 flex-wrap"><Button variant="outline" onClick={plantilla}><Download />Plantilla Excel</Button><label className="upload-inline"><FileUp size={14} />{busy ? 'Procesando…' : 'Elegir archivo'}<input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={e => { const file = e.target.files?.[0]; if (file) void subir(file); e.target.value = ''; }} /></label></div>
  {error && <p role="alert" className="form-error">{error}</p>}
  {filas && <><div className="flex justify-between items-center gap-3 flex-wrap"><span className="user-count m-0">{filas.length} filas · {listas.length} listas · {filas.length - listas.length} con errores</span><Button onClick={guardar} disabled={busy || !listas.length}><Check />Confirmar e importar {listas.length}</Button></div>
   <div className="table-wrap max-h-80 overflow-auto"><table className="user-table"><thead><tr><th>Fila</th><th>Título</th><th>Resultado</th></tr></thead><tbody>{filas.map(f => <tr key={f.fila} className={f.error ? 'row-error' : ''}><td>{f.fila}</td><td>{f.titulo || '—'}</td><td className="whitespace-normal">{f.error ? <span className="text-destructive">{f.error}</span> : <span className="text-muted-foreground">Lista</span>}</td></tr>)}</tbody></table></div></>}
  {hechas !== null && <p className="field-help" aria-live="polite"><strong>{hechas}</strong> notas creadas.</p>}
 </DialogContent></Dialog>;
}

export function NotasPage() {
 const search = notasRoute.useSearch(); const navigate = notasRoute.useNavigate();
 const desde = fechaFiltro(search.desde); const hasta = fechaFiltro(search.hasta);
 const { data } = useSuspenseQuery(notasRangoQuery(desde, hasta)); const { data: cat } = useSuspenseQuery(catalogosQuery); const { data: identity } = useSuspenseQuery(identityQuery); const { data: cuentas = [] } = useQuery(cuentasQuery);
 const q = search.q ?? ''; const setQ = (q: string) => void navigate({ search: prev => ({ ...prev, q: q || undefined }), replace: true });
 const [show, setShow] = useState(false); const [orden, setOrden] = useState<Orden>(null);
 const vacio = { tipo: '', industria: '', cuenta: '', validacion: '', riesgo: '', autor: '', desde: '', hasta: '' };
 const f = { tipo: search.tipo ?? '', industria: search.industria ?? '', cuenta: search.cuenta ?? '', validacion: search.validacion ?? '', riesgo: search.riesgo ?? '', autor: search.autor ?? '', desde, hasta };
 const setF = (value: typeof vacio) => void navigate({ search: { ...value, q }, replace: true });
 const [nueva, setNueva] = useState(false); const [importar, setImportar] = useState(false); const [abierta, setAbierta] = useState<string | null>(null);
 const ind = new Map(cat.industrias.map(i => [i.id, i.nombre])); const cu = new Map(cuentas.map(c => [c.id, c.nombre])); const pe = new Map(data.personas.map(p => [p.id, p.nombre])); const us = new Map(cat.usuarios.map(u => [u.id, u.nombre]));
 const analista = identity.roles.some(r => r === 'analista' || r === 'director' || r === 'administrador');
 const nombresDe = (n: (typeof data.notas)[number]) => [...n.industrias.map(x => ind.get(x) ?? ''), ...n.cuentas.map(x => cu.get(x) ?? ''), ...n.personas.map(x => pe.get(x) ?? '')].filter(Boolean);
 const estadoVal = (n: (typeof data.notas)[number]) => { const v = validacionNota(n.tipo, n.fecha_ultima_validacion, data.hoy); return !v ? 'na' : v.desactualizada ? 'desactualizada' : 'vigente'; };
 const term = q.trim().toLowerCase();
 const filtradas = data.notas.filter(n => (!term || `${n.titulo} ${n.contenido ?? ''} ${n.fuente ?? ''} ${nombresDe(n).join(' ')}`.toLowerCase().includes(term))
  && (!f.tipo || n.tipo === f.tipo) && (!f.industria || n.industrias.includes(f.industria)) && (!f.cuenta || n.cuentas.includes(f.cuenta)) && (!f.validacion || estadoVal(n) === f.validacion) && (!f.riesgo || (n.tipo === 'riesgo' && (n.estado_riesgo ?? 'abierto') === f.riesgo)) && (!f.autor || n.creado_por === f.autor));
 const rows = ordenar(filtradas, orden, (n, col) => col === 'tipo' ? tipoNotaLabel[n.tipo] : col === 'vinculos' ? nombresDe(n)[0] : col === 'validacion' ? n.fecha_ultima_validacion : col === 'autor' ? us.get(n.creado_por ?? '') : col === 'fecha' ? n.creado_en : n.titulo);
 const op = { orden, setOrden }; const activos = Object.values(f).filter(Boolean).length; const set = (k: keyof typeof vacio, v: string) => setF({ ...f, [k]: v });
 const sel = data.notas.find(n => n.id === abierta);
 return <>
  <div className="page-heading"><div><div className="section-eyebrow">Conocimiento</div><h1>Notas</h1><p>Lo que sabemos de industrias, cuentas y personas, listo para usarse.</p></div><div className="flex gap-2 flex-wrap">{analista && <Button variant="outline" asChild><Link to="/uso-notas">Uso de notas</Link></Button>}{data.puedeCrear && <Button variant="outline" onClick={() => setImportar(true)}><Upload />Importar</Button>}{data.puedeCrear && <Button onClick={() => setNueva(true)}><Plus />Nueva nota</Button>}</div></div>
  <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar notas" placeholder="Buscar por título, contenido, fuente o vínculo" value={q} onChange={e => setQ(e.target.value)} /></div><Button variant="outline" onClick={() => setShow(!show)} aria-expanded={show}><SlidersHorizontal />Filtros{activos ? ` (${activos})` : ''}</Button></div>
  {show && <div className="filter-grid">
   <Sel label="Tipo" value={f.tipo} onChange={v => set('tipo', v)} options={tiposNota.map(t => [t, tipoNotaLabel[t] ?? t] as const)} />
   <Sel label="Industria" value={f.industria} onChange={v => set('industria', v)} options={cat.industrias.map(i => [i.id, i.nombre] as const)} />
   <Sel label="Cuenta" value={f.cuenta} onChange={v => set('cuenta', v)} options={cuentas.map(c => [c.id, c.nombre] as const)} />
   <Sel label="Validación" value={f.validacion} onChange={v => set('validacion', v)} options={[['vigente', 'Vigente'], ['desactualizada', 'Desactualizada']] as const} />
   <Sel label="Estado del riesgo" value={f.riesgo} onChange={v => set('riesgo', v)} options={estadosRiesgo.map(s => [s, riesgoLabel[s] ?? s] as const)} />
   <Sel label="Autor" value={f.autor} onChange={v => set('autor', v)} options={cat.usuarios.map(u => [u.id, u.nombre] as const)} />
   <label><span className="mini-label">Creada desde</span><input aria-label="Creada desde" type="date" className="filter-select w-full" value={desde} onChange={e => set('desde', e.target.value)} /></label>
   <label><span className="mini-label">Creada hasta</span><input aria-label="Creada hasta" type="date" className="filter-select w-full" value={hasta} onChange={e => set('hasta', e.target.value)} /></label>
   {errorRangoFechas(desde, hasta) && <p role="alert" className="form-error">{errorRangoFechas(desde, hasta)}</p>}
   {activos > 0 && <Button variant="ghost" onClick={() => setF(vacio)}><X />Limpiar filtros</Button>}
  </div>}
  <div className="user-count">{rows.length} {rows.length === 1 ? 'nota' : 'notas'}</div>
  <div className="table-wrap"><table className="user-table"><thead><tr><Th col="titulo" label="Título" {...op} /><Th col="tipo" label="Tipo" {...op} /><Th col="vinculos" label="Vinculada a" {...op} /><Th col="validacion" label="Validación" {...op} /><Th col="autor" label="Autor" {...op} /><Th col="fecha" label="Creada" {...op} /></tr></thead><tbody>
   {rows.map(n => { const v = validacionNota(n.tipo, n.fecha_ultima_validacion, data.hoy); const nom = nombresDe(n); return <tr key={n.id}><td className="whitespace-normal"><button type="button" className="table-link text-left" onClick={() => setAbierta(n.id)}>{n.titulo}</button></td><td>{tipoNotaLabel[n.tipo] ?? n.tipo}{n.tipo === 'riesgo' && <small className="block text-muted-foreground">{riesgoLabel[n.estado_riesgo ?? 'abierto']}</small>}</td><td className="whitespace-normal">{nom.length ? nom.slice(0, 3).join(', ') + (nom.length > 3 ? ` +${nom.length - 3}` : '') : '—'}</td><td>{v ? <span className={v.desactualizada ? 'stale-label' : 'valid-label'}>{v.desactualizada ? 'Desactualizada' : 'Vigente'}</span> : <span className="text-muted-foreground">—</span>}</td><td>{us.get(n.creado_por ?? '') ?? '—'}</td><td className="text-muted-foreground">{fecha(n.creado_en)}</td></tr>; })}
   {rows.length === 0 && <tr><td colSpan={6} className="text-center text-muted-foreground">No se encontraron notas.</td></tr>}
  </tbody></table></div>
  <Dialog open={nueva} onOpenChange={setNueva}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>Nueva nota</DialogTitle><DialogDescription>Liga la nota a industrias, cuentas o personas.</DialogDescription></DialogHeader>{nueva && <NotaForm personasOpc={data.personas} onSaved={() => setNueva(false)} />}</DialogContent></Dialog>
  <ImportarNotasDialog open={importar} onClose={() => setImportar(false)} industrias={cat.industrias} cuentas={cuentas.map(c => ({ id: c.id, nombre: c.nombre }))} />
  <Dialog open={!!sel} onOpenChange={o => { if (!o) setAbierta(null); }}><DialogContent className="max-w-2xl"><DialogHeader><DialogTitle className="sr-only">Nota</DialogTitle><DialogDescription className="sr-only">Detalle de la nota</DialogDescription></DialogHeader>{sel && <NotaCard n={sel} hoy={data.hoy} org={identity.profile.organizacion_id} puedeRiesgo={analista || sel.creado_por === identity.profile.id} nombres={nombresDe(sel)} puedeEditar={sel.puedeEditar} />}</DialogContent></Dialog>
 </>;
}
