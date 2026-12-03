import { useState } from 'react';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Download, RefreshCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { aperturasExportQuery, aperturasQuery } from '@/lib/administracion.queries';
import type { listarAperturas } from '@/lib/administracion.functions';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { formatDate } from '@/lib/contacto';
import { aperturasFiltros, csvAperturas, tipoFichaLabel, type AperturaFiltro } from '@/lib/administracion';
import { deliverFile } from '@/lib/download';
import { Th } from './orden';

const hora = (d: string) => new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(d));
const tipo = (t: string) => (t === 'cuentas' ? tipoFichaLabel.cuentas : t === 'personas' ? tipoFichaLabel.personas : tipoFichaLabel.notas);

export function AperturasPage() {
 const [f, setF] = useState<AperturaFiltro>(aperturasFiltros); const { data, refetch } = useSuspenseQuery(aperturasQuery(f));
 const { data: cat } = useSuspenseQuery(catalogosQuery);
 const [pedir, setPedir] = useState(false); const exportOpts = aperturasExportQuery(f); const exp = useQuery({ ...exportOpts, enabled: pedir });
 const client = useQueryClient();
 const set = (cambios: Partial<AperturaFiltro>) => setF({ ...f, ...cambios, pagina: 0 });
 const op = { orden: f.orden, setOrden: (o: AperturaFiltro['orden']) => set({ orden: o }) };
 // Espera el resultado que la propia consulta ya está pidiendo: lanzar una segunda petición
// del mismo filtro deja la primera sin resolver y el clic no descarga nada.
 async function esperarExportacion() {
  for (let i = 0; i < 100; i++) {
   const d = client.getQueryData<Awaited<ReturnType<typeof listarAperturas>>>(exportOpts.queryKey);
   if (d) return d;
   await new Promise(r => setTimeout(r, 200));
  }
  return null;
 }
 async function exportar() {
  setPedir(true);
  const res = exp.data ?? await esperarExportacion();
  if (!res) { toast.error('No se pudo preparar la exportación.'); return; }
  const filas = res.rows.map(r => ({ fecha: `${formatDate(r.fecha)} · ${hora(r.fecha)}`, usuario: r.profiles?.nombre ?? 'Usuario', tipo: tipo(r.entidad_tipo), nombre: r.nombre_ficha }));
  await deliverFile(new Blob([csvAperturas(filas)], { type: 'text/csv;charset=utf-8' }), `aperturas-${new Date().toISOString().slice(0, 10)}.csv`);
 }
 return <>
 <div className="page-heading"><div><div className="section-eyebrow">Administración</div><h1>Registro de aperturas</h1></div><div className="flex gap-2 flex-wrap"><Button variant="outline" onClick={() => void refetch()}><RefreshCw />Actualizar</Button><Button variant="outline" onClick={() => void exportar()} onMouseEnter={() => setPedir(true)} onFocus={() => setPedir(true)}><Download />Exportar CSV</Button></div></div>
 <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar ficha" placeholder="Buscar ficha por nombre" value={f.buscar} onChange={e => set({ buscar: e.target.value })} /></div></div>
 <div className="filter-grid"><label><span className="mini-label">Usuario</span><select aria-label="Usuario" className="filter-select w-full" value={f.usuario} onChange={e => set({ usuario: e.target.value })}><option value="">Todos</option>{cat.usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></label><label><span className="mini-label">Tipo de ficha</span><select aria-label="Tipo de ficha" className="filter-select w-full" value={f.tipo} onChange={e => set({ tipo: e.target.value === 'cuentas' ? 'cuentas' : e.target.value === 'personas' ? 'personas' : e.target.value === 'notas' ? 'notas' : '' })}><option value="">Todas</option><option value="cuentas">Cuentas</option><option value="personas">Personas</option><option value="notas">Notas</option></select></label><label><span className="mini-label">Desde</span><input aria-label="Desde" type="date" value={f.desde} onChange={e => set({ desde: e.target.value })} /></label><label><span className="mini-label">Hasta</span><input aria-label="Hasta" type="date" value={f.hasta} onChange={e => set({ hasta: e.target.value })} /></label></div>
 <div className="user-count">{data.total} aperturas</div><div className="table-wrap"><table className="user-table"><thead><tr><Th col="fecha" label="Fecha y hora" {...op} /><Th col="usuario" label="Usuario" {...op} /><Th col="tipo" label="Ficha" {...op} /><Th col="nombre" label="Nombre" {...op} /></tr></thead><tbody>{data.rows.map(r => <tr key={r.id}><td>{formatDate(r.fecha)} · {hora(r.fecha)}</td><td>{r.profiles?.nombre ?? 'Usuario'}</td><td>{tipo(r.entidad_tipo)}</td><td className="whitespace-normal">{r.nombre_ficha}</td></tr>)}{!data.rows.length && <tr><td colSpan={4} className="text-center text-muted-foreground">No hay aperturas con estos filtros.</td></tr>}</tbody></table></div>
 {exp.data && exp.data.total > exp.data.rows.length && <p className="field-help">El archivo CSV incluye las primeras {exp.data.rows.length} de {exp.data.total} aperturas con estos filtros.</p>}
 <div className="flex justify-end items-center gap-3 mt-5"><Button variant="outline" size="icon" aria-label="Página anterior" disabled={f.pagina === 0} onClick={() => setF({ ...f, pagina: f.pagina - 1 })}><ChevronLeft /></Button><span className="text-sm">Página {f.pagina + 1} de {Math.max(1, Math.ceil(data.total / 50))}</span><Button variant="outline" size="icon" aria-label="Página siguiente" disabled={(f.pagina + 1) * 50 >= data.total} onClick={() => setF({ ...f, pagina: f.pagina + 1 })}><ChevronRight /></Button></div>
 </>;
}
