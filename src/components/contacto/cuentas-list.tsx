import { useMemo, useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { Plus, Search, Upload, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cuentasQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { formatDate } from '@/lib/contacto';
import { labels, rangos, salud, diasDesdeContacto, hoyMx } from '@/lib/cuentas';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';

const routeApi = getRouteApi('/_authenticated/cuentas/');

export function HealthDot({ value, motivo }: { value: string; motivo?: string | null }) {
 const text = `${labels[value] ?? value}${motivo ? `: ${motivo}` : ''}`;
 return <span className="status-text" title={text}><span className={`health-dot ${value}`} aria-hidden="true" /><span className="sr-only">{text}</span><span aria-hidden="true">{labels[value]}</span></span>;
}

export function CuentasList() {
 const { data: cuentas } = useSuspenseQuery(cuentasQuery); const { data: cat } = useSuspenseQuery(catalogosQuery); const { data: me } = useSuspenseQuery(identityQuery);
 const { grupo: grupoId, relacion: relacionId } = routeApi.useSearch();
 const navigate = routeApi.useNavigate();
 const soloEjecutivo = me.roles.every(r => r === 'ejecutivo');
 const [vista, setVista] = useState<'mis' | 'todas'>(soloEjecutivo ? 'mis' : 'todas');
 const [orden, setOrden] = useState<Orden>(null);
 const [q, setQ] = useState(''); const [show, setShow] = useState(Boolean(grupoId || relacionId));
 const [f, setF] = useState({ industria: '', giro: '', zona: '', estado: '', rango: '', salud: '', titular: '', sinRespaldo: false });
 const nombre = useMemo(() => new Map(cat.usuarios.map(u => [u.id, u.nombre])), [cat.usuarios]);
 const industria = useMemo(() => new Map(cat.industrias.map(i => [i.id, i.nombre])), [cat.industrias]);
 const grupos = useMemo(() => new Map(cat.grupos.map(g => [g.id, g.nombre])), [cat.grupos]);
 const relaciones = useMemo(() => new Map(cat.relaciones.map(r => [r.id, r.nombre])), [cat.relaciones]);
 const term = q.trim().toLowerCase();
 const filtradas = cuentas.filter(c => (vista === 'todas' || c.mia) && (!term || c.nombre.toLowerCase().includes(term) || (c.rfc ?? '').toLowerCase().includes(term) || (c.id_erp ?? '').toLowerCase().includes(term))
  && (!grupoId || c.grupo_id === grupoId) && (!relacionId || c.relacion_id === relacionId) && (!f.industria || c.industria_id === f.industria) && (!f.giro || c.giro === f.giro) && (!f.zona || c.zona_id === f.zona) && (!f.estado || c.estado === f.estado) && (!f.rango || c.potencial_rango === f.rango) && (!f.salud || c.estado_salud === f.salud) && (!f.titular || c.titular_id === f.titular) && (!f.sinRespaldo || !c.respaldo_id));
  const hoy = hoyMx();
  const rows = ordenar(filtradas, orden, (c, col) => col === 'grupo' ? grupos.get(c.grupo_id ?? '') : col === 'relacion' ? relaciones.get(c.relacion_id ?? '') : col === 'industria' ? industria.get(c.industria_id ?? '') : col === 'salud' ? ({ rojo: 0, amarillo: 1, verde: 2 } as Record<string, number>)[c.estado_salud] : col === 'titular' ? nombre.get(c.titular_id) : col === 'respaldo' ? (c.respaldo_id ? nombre.get(c.respaldo_id) : null) : col === 'contacto' ? c.fecha_ultimo_contacto : col === 'diasContacto' ? diasDesdeContacto(c.fecha_ultimo_contacto, hoy) : c.nombre);
 const op = { orden, setOrden };
 const activos = Object.values(f).filter(Boolean).length + (grupoId ? 1 : 0) + (relacionId ? 1 : 0);
 const set = (k: keyof typeof f, v: string | boolean) => setF({ ...f, [k]: v, ...(k === 'industria' ? { giro: '' } : {}) });
 function cambiarGrupo(valor: string) { void navigate({ to: '.', search: prev => ({ ...prev, grupo: valor }), replace: true }); }
 function cambiarRelacion(valor: string) { void navigate({ to: '.', search: prev => ({ ...prev, relacion: valor }), replace: true }); }
 function limpiarFiltros() {
  setF({ industria: '', giro: '', zona: '', estado: '', rango: '', salud: '', titular: '', sinRespaldo: false });
  void navigate({ to: '.', search: prev => ({ ...prev, grupo: '', relacion: '' }), replace: true });
 }
 const puedeCrear = me.roles.some(r => r !== 'ejecutivo'); const puedeImportar = me.roles.some(r => r === 'administrador' || r === 'analista');
 return <>
  <div className="page-heading"><div><div className="section-eyebrow">Cuentas clave</div><h1>Cuentas</h1><p>Las empresas que atendemos y las personas que las forman.</p></div><div className="flex gap-2 flex-wrap">{puedeImportar && <Button variant="outline" asChild><Link to="/importar"><Upload />Importar</Link></Button>}{puedeCrear && <Button asChild><Link to="/cuentas/nueva"><Plus />Nueva cuenta</Link></Button>}</div></div>
  <div className="tab-row" role="tablist" aria-label="Vista de cuentas"><button role="tab" aria-selected={vista === 'mis'} className={vista === 'mis' ? 'active' : ''} onClick={() => setVista('mis')}>Mis cuentas <span>{cuentas.filter(c => c.mia).length}</span></button><button role="tab" aria-selected={vista === 'todas'} className={vista === 'todas' ? 'active' : ''} onClick={() => setVista('todas')}>Todas las cuentas <span>{cuentas.length}</span></button></div>
  <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar cuentas" placeholder="Buscar por nombre, RFC o ID del ERP" value={q} onChange={e => setQ(e.target.value)} /></div><Button variant="outline" onClick={() => setShow(!show)} aria-expanded={show}><SlidersHorizontal />Filtros{activos ? ` (${activos})` : ''}</Button></div>
  {show && <div className="filter-grid">
   <Sel label="Grupo" value={grupoId} onChange={cambiarGrupo} options={cat.grupos.map(g => [g.id, g.nombre])} />
   <Sel label="Relación" value={relacionId} onChange={cambiarRelacion} options={cat.relaciones.map(r => [r.id, r.nombre])} />
   <Sel label="Industria" value={f.industria} onChange={v => set('industria', v)} options={cat.industrias.map(g => [g.id, g.nombre])} />
   <Sel label="Giro" value={f.giro} onChange={v => set('giro', v)} options={[...new Set(cuentas.filter(c => !f.industria || c.industria_id === f.industria).map(c => c.giro).filter((g): g is string => Boolean(g)))].sort((a, b) => a.localeCompare(b)).map(g => [g, g])} />
   <Sel label="Zona" value={f.zona} onChange={v => set('zona', v)} options={cat.zonas.map(g => [g.id, g.nombre])} />
   <Sel label="Estado" value={f.estado} onChange={v => set('estado', v)} options={cat.estados.map(e => [e, e])} />
   <Sel label="Rango de potencial" value={f.rango} onChange={v => set('rango', v)} options={rangos.map(r => [r, labels[r] ?? r])} />
   <Sel label="Salud" value={f.salud} onChange={v => set('salud', v)} options={salud.map(r => [r, labels[r] ?? r])} />
   <Sel label="Titular" value={f.titular} onChange={v => set('titular', v)} options={cat.usuarios.map(u => [u.id, u.nombre])} />
   <label className="check-line"><input type="checkbox" checked={f.sinRespaldo} onChange={e => set('sinRespaldo', e.target.checked)} />Sin respaldo</label>
    {activos > 0 && <Button variant="ghost" onClick={limpiarFiltros}><X />Limpiar filtros</Button>}
  </div>}
  <div className="user-count">{rows.length} {rows.length === 1 ? 'cuenta' : 'cuentas'}</div>
   <div className="table-wrap"><table className="user-table"><thead><tr><Th col="nombre" label="Cuenta" {...op} /><Th col="grupo" label="Grupo" {...op} /><Th col="relacion" label="Relación" {...op} /><Th col="industria" label="Industria" {...op} /><Th col="salud" label="Salud" {...op} /><Th col="titular" label="Titular" {...op} /><Th col="respaldo" label="Respaldo" {...op} /><Th col="contacto" label="Último contacto" {...op} /><Th col="diasContacto" label="Días desde último contacto" {...op} /></tr></thead><tbody>
    {rows.map(c => <tr key={c.id}><td><Link to="/cuentas/$cuentaId" params={{ cuentaId: c.id }} className="table-link">{c.nombre}</Link>{!c.mia && soloEjecutivo && <small className="block text-muted-foreground">Solo lectura</small>}</td><td>{grupos.get(c.grupo_id ?? '') ?? '—'}</td><td>{relaciones.get(c.relacion_id ?? '') ?? '—'}</td><td>{industria.get(c.industria_id ?? '') ?? '—'}</td><td><HealthDot value={c.estado_salud} motivo={c.motivo_salud} /></td><td>{nombre.get(c.titular_id) ?? '—'}</td><td>{c.respaldo_id ? nombre.get(c.respaldo_id) : <span className="text-muted-foreground">Sin respaldo</span>}</td><td className="text-muted-foreground">{c.fecha_ultimo_contacto ? formatDate(`${c.fecha_ultimo_contacto}T12:00:00`) : 'Sin registro'}</td><td className="text-muted-foreground tabular-nums">{diasDesdeContacto(c.fecha_ultimo_contacto, hoy) ?? 'Sin registro'}</td></tr>)}
    {rows.length === 0 && <tr><td colSpan={9} className="text-center text-muted-foreground">{vista === 'mis' ? 'No tienes cuentas asignadas con estos criterios.' : 'No se encontraron cuentas.'}</td></tr>}
  </tbody></table></div>
 </>;
}
function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: (readonly [string, string] | string[])[] }) {
 return <div><label className="mini-label">{label}</label><select className="filter-select w-full" aria-label={label} value={value} onChange={e => onChange(e.target.value)}><option value="">Todos</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
}
