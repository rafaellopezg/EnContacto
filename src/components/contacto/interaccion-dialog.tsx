import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronDown, Mic, Plus, Square, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { contextoInteraccionQuery } from '@/lib/conocimiento.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { registrarInteraccion, addAdjunto } from '@/lib/conocimiento.functions';
import { interaccionSchema, interaccionLabel, tiposInteraccion } from '@/lib/conocimiento';
import { hoyMx, labels } from '@/lib/cuentas';
import { subirArchivo, validarArchivo, ACEPTA } from './adjuntos-panel';
import { TranscribirVoz } from './transcribir-voz';
import { MAX_AUDIO_SEGUNDOS } from '@/lib/ia';

export type InteraccionInicial = { cuentaId: string; personaId?: string | null; notaOrigenId?: string | null; notaTitulo?: string };
type Comp = { descripcion: string; responsable_id: string; fecha_limite: string };

export function InteraccionDialog({ inicial, onClose }: { inicial: InteraccionInicial | null; onClose: () => void }) {
 return <Dialog open={Boolean(inicial)} onOpenChange={o => { if (!o) onClose(); }}><DialogContent className="interaction-dialog">{inicial && <Formulario key={`${inicial.cuentaId}-${inicial.personaId}-${inicial.notaOrigenId}`} inicial={inicial} onClose={onClose} />}</DialogContent></Dialog>;
}

function Formulario({ inicial, onClose }: { inicial: InteraccionInicial; onClose: () => void }) {
 const { data: identity } = useSuspenseQuery(identityQuery); const { data: cat } = useQuery(catalogosQuery);
 const { data: ctx, isLoading } = useQuery(contextoInteraccionQuery(inicial.cuentaId));
 const client = useQueryClient(); const save = useServerFn(registrarInteraccion); const add = useServerFn(addAdjunto);
 const yo = identity.profile.id; const org = identity.profile.organizacion_id;
 const [personas, setPersonas] = useState<string[]>(inicial.personaId ? [inicial.personaId] : []);
 const [fecha, setFecha] = useState(hoyMx()); const [quePaso, setQuePaso] = useState(''); const [tipo, setTipo] = useState('');
 const [mas, setMas] = useState(false); const [comps, setComps] = useState<Comp[]>([]); const [preg, setPreg] = useState(''); const [resp, setResp] = useState(''); const [respPersona, setRespPersona] = useState('');
 const [posturas, setPosturas] = useState<Record<string, string>>({}); const [files, setFiles] = useState<File[]>([]);
 const [voz, setVoz] = useState<Blob | null>(null); const [grabando, setGrabando] = useState(false); const rec = useRef<MediaRecorder | null>(null); const [vozUrl, setVozUrl] = useState('');
 const limiteGrabacion = useRef<ReturnType<typeof setTimeout> | null>(null);
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 useEffect(() => () => { if (vozUrl) URL.revokeObjectURL(vozUrl); }, [vozUrl]);
 useEffect(() => () => { if (limiteGrabacion.current) clearTimeout(limiteGrabacion.current); if (rec.current?.state === 'recording') rec.current.stop(); rec.current?.stream.getTracks().forEach(t => t.stop()); }, []);
 async function grabar() {
  setError('');
  if (grabando) { rec.current?.stop(); return; }
  try {
   const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const mr = new MediaRecorder(stream); const partes: Blob[] = [];
   mr.ondataavailable = e => partes.push(e.data); mr.onstop = () => { if (limiteGrabacion.current) clearTimeout(limiteGrabacion.current); const b = new Blob(partes, { type: mr.mimeType || 'audio/webm' }); setVoz(b); setVozUrl(URL.createObjectURL(b)); setGrabando(false); stream.getTracks().forEach(t => t.stop()); };
   rec.current = mr; mr.start(); setGrabando(true); limiteGrabacion.current = setTimeout(() => { if (mr.state === 'recording') mr.stop(); }, MAX_AUDIO_SEGUNDOS * 1000);
  } catch { setError('No fue posible usar el micrófono. Revisa el permiso del navegador.'); }
 }
 const toggle = (id: string) => setPersonas(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
 async function submit(e: FormEvent) {
  e.preventDefault(); setError('');
  const base = { cuenta_id: inicial.cuentaId, personas, fecha, que_paso: quePaso, tipo: (tipo || null) as never, nota_origen_id: inicial.notaOrigenId ?? null, nota_voz_url: voz ? 'pendiente' : null, compromisos: comps.filter(c => c.descripcion.trim() || c.fecha_limite), respuesta: preg && resp.trim() ? { pregunta_id: preg, contenido: resp, persona_id: respPersona || null } : null, posturas: Object.entries(posturas).filter(([id, v]) => v && personas.includes(id)).map(([persona_id, postura]) => ({ persona_id, postura: postura as never })) };
  const parsed = interaccionSchema.safeParse(base); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
  for (const f of files) { const m = validarArchivo(f); if (m) { setError(m); return; } }
  setBusy(true);
  try {
   const ruta = voz ? await subirArchivo(org, inicial.cuentaId, voz, `nota-de-voz.${voz.type.includes('mp4') ? 'm4a' : voz.type.includes('wav') ? 'wav' : voz.type.includes('mpeg') ? 'mp3' : voz.type.includes('ogg') ? 'ogg' : 'webm'}`) : null;
   const { id } = await save({ data: { ...parsed.data, nota_voz_url: ruta } });
   for (const f of files) { const r = await subirArchivo(org, inicial.cuentaId, f, f.name); await add({ data: { entidad_tipo: 'interacciones', entidad_id: id, tipo: 'archivo', nombre: f.name, ruta_storage: r, enlace: null, fuente: null, tamano_bytes: f.size } }); }
   await Promise.all(['interacciones', 'razones', 'cuenta', 'cuentas', 'conocimiento', 'persona', 'contexto-interaccion'].map(k => client.invalidateQueries({ queryKey: [k] })));
   toast.success('Interacción registrada.'); onClose();
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); }
 }
 const usuarios = (cat?.usuarios ?? []).filter(u => u.activo);
 return <>
  <DialogHeader><DialogTitle>Registrar interacción</DialogTitle><DialogDescription>{ctx?.cuenta.nombre ?? 'Cuenta'}{inicial.notaTitulo ? ` · a partir de la nota "${inicial.notaTitulo}"` : ''}</DialogDescription></DialogHeader>
  {isLoading || !ctx ? <p className="field-help">Cargando…</p> : !ctx.puede ? <p className="form-error">Esta cuenta no está en tu cartera ni en una cobertura vigente.</p> :
  <form className="dialog-form" onSubmit={submit} noValidate>
   <fieldset><legend className="mini-label">Con quién *</legend><div className="chip-pick">{ctx.personas.map(p => <button type="button" key={p.id} aria-pressed={personas.includes(p.id)} className={personas.includes(p.id) ? 'on' : ''} onClick={() => toggle(p.id)}>{p.nombre}</button>)}{ctx.personas.length === 0 && <span className="field-help">Esta cuenta aún no tiene personas.</span>}</div></fieldset>
   <label><span className="mini-label">Fecha *</span><input type="date" value={fecha} max={hoyMx()} onChange={e => setFecha(e.target.value)} /></label>
   <label><span className="mini-label">Qué pasó *</span><textarea rows={4} value={quePaso} onChange={e => setQuePaso(e.target.value)} placeholder="Lo importante de la conversación, en tus palabras." autoFocus /></label>
   <div className="voice-row flex-wrap"><Button type="button" variant="outline" onClick={grabar} disabled={busy} className={grabando ? 'recording' : ''}>{grabando ? <><Square />Detener</> : <><Mic />{voz ? 'Grabar de nuevo' : 'O graba una nota de voz'}</>}</Button>{!grabando && <Button type="button" variant="outline" asChild><label className="cursor-pointer"><Upload/>Cargar audio<input type="file" aria-label="Cargar nota de voz" accept="audio/*" className="sr-only" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>20*1024*1024){setError('El audio no puede superar 20 MB.');return;}setVoz(file);setVozUrl(URL.createObjectURL(file));setError('');e.target.value='';}}/></label></Button>}{vozUrl && !grabando && <><audio controls src={vozUrl} className="h-8 min-w-0 max-w-full" /><Button type="button" variant="ghost" size="icon" aria-label="Quitar nota de voz" onClick={() => { setVoz(null); setVozUrl(''); }}><Trash2 /></Button></>}</div><p className="field-help">Grabación y transcripción: hasta 3 minutos.</p>{voz&&!grabando&&<TranscribirVoz key={vozUrl} audio={voz} cuentaId={inicial.cuentaId} onAplicar={texto=>setQuePaso(prev=>prev.trim()?`${prev.trim()}\n\n${texto}`:texto)}/>}
   <button type="button" className="more-toggle" aria-expanded={mas} onClick={() => setMas(!mas)}><ChevronDown size={14} className={mas ? 'rotate-180' : ''} />Más detalles (opcional)</button>
   {mas && <div className="grid gap-5">
    <label><span className="mini-label">Tipo</span><select value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Sin especificar</option>{tiposInteraccion.map(t => <option key={t} value={t}>{interaccionLabel[t]}</option>)}</select></label>
    <div><span className="mini-label">Compromisos</span>{comps.map((c, i) => <div key={i} className="commit-row"><label className="commit-desc"><span className="field-help">Qué se acordó</span><input aria-label="Descripción del compromiso" placeholder="Ej. Enviar propuesta" value={c.descripcion} onChange={e => setComps(s => s.map((x, j) => j === i ? { ...x, descripcion: e.target.value } : x))} /></label><label><span className="field-help">Responsable</span><select aria-label="Responsable" value={c.responsable_id} onChange={e => setComps(s => s.map((x, j) => j === i ? { ...x, responsable_id: e.target.value } : x))}>{usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></label><label><span className="field-help">Fecha límite</span><input type="date" aria-label="Fecha límite" min={hoyMx()} value={c.fecha_limite} onChange={e => setComps(s => s.map((x, j) => j === i ? { ...x, fecha_limite: e.target.value } : x))} /></label><Button type="button" variant="ghost" size="icon" className="self-end" aria-label="Quitar compromiso" onClick={() => setComps(s => s.filter((_, j) => j !== i))}><Trash2 /></Button></div>)}<Button type="button" variant="outline" size="sm" onClick={() => setComps(s => [...s, { descripcion: '', responsable_id: yo, fecha_limite: '' }])}><Plus />Agregar compromiso</Button></div>
    {ctx.preguntas.length > 0 && <div className="grid gap-2"><span className="mini-label">Respuesta al cuestionario de la cuenta</span><select aria-label="Pregunta" value={preg} onChange={e => setPreg(e.target.value)}><option value="">Elige una pregunta</option>{ctx.preguntas.map(q => <option key={q.id} value={q.id}>{q.texto}</option>)}</select>{preg && <><textarea rows={2} aria-label="Respuesta" value={resp} onChange={e => setResp(e.target.value)} placeholder="Respuesta" /><select aria-label="Respondió" value={respPersona} onChange={e => setRespPersona(e.target.value)}><option value="">A nivel cuenta</option>{ctx.personas.filter(p => personas.includes(p.id)).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></>}</div>}
    {personas.length > 0 && <div className="grid gap-2"><span className="mini-label">Cambio de postura</span>{ctx.personas.filter(p => personas.includes(p.id)).map(p => <div key={p.id} className="inline-row"><span className="min-w-0 flex-1 truncate text-xs">{p.nombre} <small className="text-muted-foreground">(hoy: {p.postura ? labels[p.postura] : 'sin definir'})</small></span><select aria-label={`Nueva postura de ${p.nombre}`} value={posturas[p.id] ?? ''} onChange={e => setPosturas(s => ({ ...s, [p.id]: e.target.value }))}><option value="">Sin cambio</option>{['promotor', 'neutral', 'detractor'].map(x => <option key={x} value={x}>{labels[x]}</option>)}</select></div>)}</div>}
    <div><span className="mini-label">Adjuntos</span><label className="upload-inline"><Upload size={14} />{files.length ? `${files.length} archivo(s)` : 'Elegir archivos (hasta 20 MB)'}<input type="file" multiple accept={ACEPTA} className="sr-only" onChange={e => setFiles(Array.from(e.target.files ?? []))} /></label></div>
   </div>}
   {error && <p role="alert" className="form-error">{error}</p>}
   <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={busy || grabando}>{busy ? 'Guardando…' : 'Guardar interacción'}</Button></div>
  </form>}
 </>;
}
