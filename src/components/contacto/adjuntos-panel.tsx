import { useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { FileText, Link2, Mic, Paperclip, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { adjuntosQuery } from '@/lib/conocimiento.queries';
import { addAdjunto } from '@/lib/conocimiento.functions';
import { formatDate } from '@/lib/contacto';

export const MAX_BYTES = 20 * 1024 * 1024;
export const ACEPTA = '.pdf,.png,.jpg,.jpeg,.gif,.webp,.ppt,.pptx,.key,.xls,.xlsx,.csv,.numbers,application/pdf,image/*';
const permitido = (f: File) => /\.(pdf|png|jpe?g|gif|webp|pptx?|key|xlsx?|csv|numbers)$/i.test(f.name);
type Entidad = 'cuentas' | 'personas' | 'notas' | 'interacciones';

/** Sube un archivo al almacenamiento privado; la segunda carpeta es la cuenta para respetar los permisos de cartera. */
export async function subirArchivo(org: string, carpeta: string, file: Blob, nombre: string) {
 const ruta = `${org}/${carpeta}/${crypto.randomUUID()}-${nombre.replace(/[^\w.-]+/g, '_').slice(-80)}`;
 const { error } = await supabase.storage.from('adjuntos').upload(ruta, file, { contentType: file.type || undefined });
 if (error) throw new Error('No se pudo subir el archivo. Revisa que la cuenta esté en tu cartera.');
 return ruta;
}
export function validarArchivo(f: File) { if (f.size > MAX_BYTES) return `${f.name} supera 20 MB.`; if (!permitido(f)) return `${f.name}: solo PDF, imágenes, presentaciones u hojas de cálculo.`; return null; }

export function AdjuntosPanel({ tipo, id, org, carpeta, puedeAgregar }: { tipo: Entidad; id: string; org: string; carpeta: string; puedeAgregar: boolean }) {
 const { data = [], isLoading } = useQuery(adjuntosQuery(tipo, id)); const client = useQueryClient(); const add = useServerFn(addAdjunto);
 const input = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false); const [enlace, setEnlace] = useState({ nombre: '', enlace: '', fuente: '' }); const [error, setError] = useState('');
 const refrescar = () => client.invalidateQueries({ queryKey: ['adjuntos', tipo, id] });
 async function archivos(files: FileList | null) {
  if (!files?.length) return; setError(''); setBusy(true);
  try { for (const f of Array.from(files)) { const e = validarArchivo(f); if (e) { setError(e); continue; } const ruta = await subirArchivo(org, carpeta, f, f.name); await add({ data: { entidad_tipo: tipo, entidad_id: id, tipo: 'archivo', nombre: f.name, ruta_storage: ruta, enlace: null, fuente: null, tamano_bytes: f.size } }); } await refrescar(); toast.success('Adjuntos guardados.'); }
  catch (e) { setError(e instanceof Error ? e.message : 'No se pudo subir.'); } finally { setBusy(false); if (input.current) input.current.value = ''; }
 }
 async function guardarEnlace(e: FormEvent) { e.preventDefault(); setError(''); try { await add({ data: { entidad_tipo: tipo, entidad_id: id, tipo: 'enlace', nombre: enlace.nombre, enlace: enlace.enlace, fuente: enlace.fuente || null, ruta_storage: null, tamano_bytes: null } }); setEnlace({ nombre: '', enlace: '', fuente: '' }); await refrescar(); toast.success('Enlace guardado.'); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } }
 async function abrirArchivo(ruta: string, nombre: string) {
  setError('');
  const ventana = window.open('', '_blank');
  if (ventana) ventana.opener = null;
  try {
   const { data: archivo, error: fallo } = await supabase.storage.from('adjuntos').download(ruta);
   if (fallo || !archivo) throw new Error('No tienes acceso a este archivo o ya no está disponible.');
   const url = URL.createObjectURL(archivo);
   if (ventana) ventana.location.href = url;
   else { const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); }
   setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) { ventana?.close(); setError(e instanceof Error ? e.message : 'No se pudo abrir el archivo.'); }
 }
 const Icon = { archivo: FileText, enlace: Link2, voz: Mic } as const;
 return <div className="grid gap-5">
  {puedeAgregar && <div className="attach-tools">
   <div><input ref={input} type="file" multiple accept={ACEPTA} className="sr-only" id={`file-${id}`} onChange={e => archivos(e.target.files)} /><Button variant="outline" disabled={busy} onClick={() => input.current?.click()}><Upload />{busy ? 'Subiendo…' : 'Subir archivos'}</Button><p className="field-help">PDF, imágenes, presentaciones u hojas de cálculo, hasta 20 MB.</p></div>
   <form className="link-form" onSubmit={guardarEnlace}><input aria-label="Título del enlace" placeholder="Título" value={enlace.nombre} onChange={e => setEnlace(s => ({ ...s, nombre: e.target.value }))} /><input aria-label="Dirección del enlace" placeholder="https://" value={enlace.enlace} onChange={e => setEnlace(s => ({ ...s, enlace: e.target.value }))} /><input aria-label="Fuente" placeholder="Fuente (opcional)" value={enlace.fuente} onChange={e => setEnlace(s => ({ ...s, fuente: e.target.value }))} /><Button type="submit" variant="outline" disabled={!enlace.nombre || !enlace.enlace}><Link2 />Agregar enlace</Button></form>
  </div>}
  {error && <p role="alert" className="form-error">{error}</p>}
  {isLoading ? <p className="field-help">Cargando…</p> : data.length === 0 ? <div className="empty-state small"><Paperclip size={22} strokeWidth={1.3} /><p>Sin adjuntos todavía.</p></div> :
   <ul className="attach-list">{data.map(a => { const I = Icon[a.tipo as keyof typeof Icon] ?? FileText; return <li key={a.id}><I size={16} className="shrink-0 text-muted-foreground" /><div className="min-w-0">{a.ruta_storage ? <button type="button" className="table-link truncate block text-left" onClick={() => abrirArchivo(a.ruta_storage!, a.nombre)}>{a.nombre}</button> : a.tipo === 'voz' && a.url ? <audio controls src={a.url} className="h-8" /> : a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer" className="table-link truncate block">{a.nombre}</a> : <strong>{a.nombre}</strong>}<small>{[a.fuente, a.tamano_bytes ? `${(a.tamano_bytes / 1048576).toFixed(1)} MB` : null, formatDate(a.creado_en)].filter(Boolean).join(' · ')}</small></div></li>; })}</ul>}
 </div>;
}
