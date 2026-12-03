import { useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { aperturasQuery, aperturasFiltros } from '@/lib/administracion.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { formatDate } from '@/lib/contacto';

export function AperturasPage() {
 const [f, setF] = useState(aperturasFiltros); const { data, refetch } = useSuspenseQuery(aperturasQuery(f));
 const { data: cat } = useSuspenseQuery(catalogosQuery);
 const set = (cambios: Partial<typeof f>) => setF({ ...f, ...cambios, pagina: 0 });
 return <>
 <div className="page-heading"><div><div className="section-eyebrow">Administración</div><h1>Registro de aperturas</h1></div><Button variant="outline" onClick={() => void refetch()}><RefreshCw />Actualizar</Button></div>
 <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar ficha" placeholder="Buscar ficha por nombre" value={f.buscar} onChange={e => set({ buscar: e.target.value })} /></div></div>
 <div className="filter-grid"><label><span className="mini-label">Usuario</span><select aria-label="Usuario" className="filter-select w-full" value={f.usuario} onChange={e => set({ usuario: e.target.value })}><option value="">Todos</option>{cat.usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></label><label><span className="mini-label">Tipo de ficha</span><select aria-label="Tipo de ficha" className="filter-select w-full" value={f.tipo} onChange={e => set({ tipo: e.target.value === 'cuentas' ? 'cuentas' : e.target.value === 'personas' ? 'personas' : e.target.value === 'notas' ? 'notas' : '' })}><option value="">Todas</option><option value="cuentas">Cuentas</option><option value="personas">Personas</option><option value="notas">Notas</option></select></label><label><span className="mini-label">Desde</span><input aria-label="Desde" type="date" value={f.desde} onChange={e => set({ desde: e.target.value })} /></label><label><span className="mini-label">Hasta</span><input aria-label="Hasta" type="date" value={f.hasta} onChange={e => set({ hasta: e.target.value })} /></label></div>
 <div className="user-count">{data.total} aperturas</div><div className="table-wrap"><table className="user-table"><thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Ficha</th><th>Nombre</th></tr></thead><tbody>{data.rows.map(r => <tr key={r.id}><td>{formatDate(r.fecha)} · {new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(r.fecha))}</td><td>{r.profiles?.nombre ?? 'Usuario'}</td><td>{r.entidad_tipo === 'cuentas' ? 'Cuenta' : r.entidad_tipo === 'personas' ? 'Persona' : 'Nota'}</td><td className="whitespace-normal">{r.nombre_ficha}</td></tr>)}{!data.rows.length && <tr><td colSpan={4} className="text-center text-muted-foreground">No hay aperturas con estos filtros.</td></tr>}</tbody></table></div>
 <div className="flex justify-end items-center gap-3 mt-5"><Button variant="outline" size="icon" aria-label="Página anterior" disabled={f.pagina === 0} onClick={() => setF({ ...f, pagina: f.pagina - 1 })}><ChevronLeft /></Button><span className="text-sm">Página {f.pagina + 1} de {Math.max(1, Math.ceil(data.total / 50))}</span><Button variant="outline" size="icon" aria-label="Página siguiente" disabled={(f.pagina + 1) * 50 >= data.total} onClick={() => setF({ ...f, pagina: f.pagina + 1 })}><ChevronRight /></Button></div>
 </>;
}