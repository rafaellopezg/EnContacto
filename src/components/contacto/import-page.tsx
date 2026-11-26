import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Download, FileUp, Check, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { previsualizarImportacion, confirmarImportacion } from '@/lib/cuentas.functions';
import { columnasCuentas, columnasPersonas, type TipoImport } from '@/lib/cuentas';
type Preview = { fila: number; datos: Record<string, string>; errores: string[]; duplicado: string | null; omitible: boolean; registro: boolean | null }[];
const ejemplo: Record<TipoImport, Record<string, string | number>> = {
 cuentas: { nombre: 'Industrias Ejemplo', id_erp: 'ERP-001', rfc: 'IEJ010101AB1', industria: 'Manufactura', giro: '', grupo: '', sitio_web: 'https://ejemplo.com', potencial: 'Ampliar a planta norte', rango_potencial: 'alto', zona: '', pais: 'México', estado: 'Nuevo León', municipio: 'Monterrey', valor_estimado_anual: 1500000, etapa: 'En desarrollo', correo_titular: 'titular@tuempresa.com', correo_respaldo: '', dias_sin_contacto: 30 },
 personas: { nombre_cuenta: 'Industrias Ejemplo', nombre: 'Ana Ejemplo', puesto: 'Directora de Compras', area: 'Compras', correo_laboral: 'ana@ejemplo.com', telefono_laboral: '81 0000 0000', rol_compra: 'decisor_economico', influencia: 'alta', postura: 'promotor', linkedin: '', institucion_estudios: '', dia_nacimiento: 15, mes_nacimiento: 6 },
};
export function ImportPage() {
 const client = useQueryClient(); const preview = useServerFn(previsualizarImportacion); const confirm = useServerFn(confirmarImportacion);
 const [tipo, setTipo] = useState<TipoImport>('cuentas'); const [filas, setFilas] = useState<Record<string, string | number | null>[]>([]); const [res, setRes] = useState<Preview | null>(null);
 const [omitir, setOmitir] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [resumen, setResumen] = useState<{ creadas: number; omitidas: number; conError: number; errores: { fila: number; mensaje: string }[] } | null>(null);
 const cols = tipo === 'cuentas' ? columnasCuentas : columnasPersonas;
 async function plantilla(formato: 'xlsx' | 'csv') { const XLSX = await import('xlsx'); const ws = XLSX.utils.json_to_sheet([ejemplo[tipo]], { header: [...cols] }); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, tipo); XLSX.writeFile(wb, `plantilla-${tipo}.${formato}`, { bookType: formato }); }
 async function subir(file: File) {
  setError(''); setRes(null); setResumen(null); setBusy(true);
  try { const XLSX = await import('xlsx'); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0] ?? '']; if (!ws) throw new Error('El archivo no tiene hojas.'); const rows = XLSX.utils.sheet_to_json<Record<string, string | number | null>>(ws, { defval: '', raw: false }).filter(r => Object.values(r).some(x => String(x ?? '').trim())); if (!rows.length) throw new Error('El archivo no tiene filas.'); if (rows.length > 2000) throw new Error('Sube como máximo 2,000 filas por archivo.'); setFilas(rows); setRes(await preview({ data: { tipo, filas: rows } })); }
  catch (e) { setError(e instanceof Error ? e.message : 'No se pudo leer el archivo.'); } finally { setBusy(false); }
 }
 async function guardar() { setBusy(true); setError(''); try { const r = await confirm({ data: { tipo, filas, omitirInvalidos: omitir } }); setResumen(r); setRes(null); await client.invalidateQueries({ queryKey: ['cuentas'] }); await client.invalidateQueries({ queryKey: ['cuenta'] }); toast.success(`${r.creadas} registros creados.`); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo importar.'); } finally { setBusy(false); } }
 const listas = res?.filter(f => f.registro && !f.duplicado && (f.errores.length === 0 || (f.omitible && omitir))).length ?? 0;
 const omitibles = res?.filter(f => f.omitible && f.errores.length && !f.duplicado).length ?? 0;
 return <><div className="page-heading"><div><div className="section-eyebrow">Cuentas</div><h1>Importación masiva</h1><p>Revisa la vista previa; nada se guarda hasta que confirmes.</p></div></div>
  <div className="tab-row" role="tablist" aria-label="Tipo de importación">{(['cuentas', 'personas'] as const).map(t => <button key={t} role="tab" aria-selected={tipo === t} className={tipo === t ? 'active' : ''} onClick={() => { setTipo(t); setRes(null); setResumen(null); setFilas([]); }}>{t === 'cuentas' ? 'Cuentas' : 'Personas'}</button>)}</div>
  <section className="form-section"><div><h2>1. Descarga la plantilla</h2><p>Columnas: {cols.join(', ')}.</p></div><div className="flex gap-2 flex-wrap items-start"><Button variant="outline" onClick={() => plantilla('xlsx')}><Download />Plantilla Excel</Button><Button variant="outline" onClick={() => plantilla('csv')}><Download />Plantilla CSV</Button></div></section>
  <section className="form-section"><div><h2>2. Sube tu archivo</h2><p>Excel (.xlsx) o CSV, hasta 2,000 filas.</p></div><div><label className="upload-box" htmlFor="import-file"><FileUp />{busy ? 'Procesando…' : 'Elegir archivo'}<input id="import-file" type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={e => { const file = e.target.files?.[0]; if (file) void subir(file); e.target.value = ''; }} /></label></div></section>
  {error && <p role="alert" className="form-error mb-6">{error}</p>}
  {res && <section className="mt-4"><div className="flex justify-between items-center flex-wrap gap-4 mb-4"><div className="user-count m-0">{res.length} filas · {listas} listas para guardar · {res.filter(f => f.duplicado).length} duplicadas · {res.filter(f => f.errores.length && !f.duplicado).length} con errores</div><div className="flex gap-3 items-center flex-wrap">{omitibles > 0 && <label className="check-line"><input type="checkbox" checked={omitir} onChange={e => setOmitir(e.target.checked)} />Guardar omitiendo RFC inválidos y giros que no pertenecen a su industria ({omitibles})</label>}<Button onClick={guardar} disabled={busy || listas === 0}><Check />Confirmar e importar {listas}</Button></div></div>
   <div className="table-wrap"><table className="user-table"><thead><tr><th>Fila</th><th>{tipo === 'cuentas' ? 'Cuenta' : 'Persona'}</th><th>{tipo === 'cuentas' ? 'RFC' : 'Correo laboral'}</th><th>Resultado</th></tr></thead><tbody>{res.map(f => <tr key={f.fila} className={f.duplicado ? 'row-dup' : f.errores.length ? 'row-error' : ''}><td>{f.fila}</td><td>{f.datos['nombre'] || '—'}</td><td>{(tipo === 'cuentas' ? f.datos['rfc'] : f.datos['correo_laboral']) || '—'}</td><td className="whitespace-normal">{f.duplicado ? <span className="tag-dup"><AlertTriangle size={12} />Duplicado: {f.duplicado}</span> : f.errores.length ? <span className="text-destructive">{f.errores.join(' · ')}</span> : <span className="text-muted-foreground">Lista</span>}</td></tr>)}</tbody></table></div></section>}
  {resumen && <section className="summary-box" aria-live="polite"><h2>Importación terminada</h2><p><strong>{resumen.creadas}</strong> creadas · <strong>{resumen.omitidas}</strong> omitidas por duplicado · <strong>{resumen.conError}</strong> con error</p>{resumen.errores.map(e => <p key={e.fila} className="field-help">Fila {e.fila}: {e.mensaje}</p>)}</section>}
 </>;
}
