import { useEffect, useRef, useState } from 'react';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Cake, CalendarClock, Clock, MessageSquarePlus, StickyNote, UserRoundCog, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { razonesQuery } from '@/lib/conocimiento.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { usarNota, marcarVistas } from '@/lib/conocimiento.functions';
import { filtrarRazones, razonLabel, tipoNotaLabel, type Razon } from '@/lib/conocimiento';
import { formatDate, roleLabels } from '@/lib/contacto';
import { InteraccionDialog, type InteraccionInicial } from './interaccion-dialog';

const iconos = { nota: StickyNote, compromiso: CalendarClock, sin_contacto: Clock, cambio: UserRoundCog, cumpleanos: Cake } as const;

export function RazonesPage() {
 const { data: identity } = useSuspenseQuery(identityQuery); const { data } = useSuspenseQuery(razonesQuery);
 const client = useQueryClient(); const usar = useServerFn(usarNota); const vistas = useServerFn(marcarVistas);
 const [cuenta, setCuenta] = useState(''); const [tipo, setTipo] = useState(''); const [inter, setInter] = useState<InteraccionInicial | null>(null);
 const [estadoNota, setEstadoNota] = useState('activa');
 const nuevasAlCargar = useRef(new Set(data.razones.filter(r => r.nuevo).map(r => r.clave)));
 useEffect(() => { const claves = data.razones.filter(r => r.nuevo).map(r => r.clave); claves.forEach(c => nuevasAlCargar.current.add(c)); if (claves.length) void vistas({ data: { claves } }); }, [data.razones, vistas]);
 const firstName = identity.profile.nombre.split(' ')[0];
 const lista = filtrarRazones(data.razones, cuenta, tipo, nuevasAlCargar.current, estadoNota);
 async function accionNota(r: Razon, accion: 'usada' | 'descartada') {
  try { await usar({ data: { nota_id: r.notaId!, accion, persona_id: accion === 'usada' ? r.personaId : null } }); await client.invalidateQueries({ queryKey: ['razones'] });
   if (accion === 'usada') setInter({ cuentaId: r.cuentaId, personaId: r.personaId, notaOrigenId: r.notaId ?? null, notaTitulo: r.titulo }); else toast.success('Nota descartada.');
  } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo registrar.'); }
 }
 return <>
  <div className="page-heading"><div><div className="section-eyebrow">{identity.organization} · {identity.roles.map(r => roleLabels[r]).join(' / ')}</div><h1>Hola, {firstName}</h1><p>Razones para contactar hoy a tus cuentas.</p></div></div>
  {data.cuentas.length === 0 ? <div className="empty-state"><h2>No tienes cuentas en tu cartera</h2><p>Cuando seas titular, respaldo o cubras a alguien, aquí verás razones para contactar a tus clientes.</p></div> : <>
   <div className="filter-grid mb-5"><select className="filter-select" aria-label="Filtrar por cuenta" value={cuenta} onChange={e => setCuenta(e.target.value)}><option value="">Todas mis cuentas</option>{data.cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select><select className="filter-select" aria-label="Filtrar por tipo de razón" value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todas las razones</option>{Object.entries(razonLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><select className="filter-select" aria-label="Filtrar por estado de nota" value={estadoNota} onChange={e => setEstadoNota(e.target.value)}><option value="activa">Notas activas</option><option value="inactiva">Notas inactivas</option><option value="">Todas las notas</option></select></div>
   {lista.length === 0 ? <div className="empty-state"><h2>Todo al día</h2><p>No hay razones pendientes con estos filtros.</p></div> :
   <div className="reason-list">{lista.map(r => { const I = iconos[r.tipo]; const nuevo = nuevasAlCargar.current.has(r.clave); return <article key={r.clave} className="reason-card">
    <div className="reason-icon"><I size={17} strokeWidth={1.6} /></div>
    <div className="min-w-0">
     <div className="reason-top"><span>{razonLabel[r.tipo]}{r.tipo === 'nota' && r.detalle ? ` · ${tipoNotaLabel[r.detalle] ?? ''}` : r.detalle ? ` · ${r.detalle}` : ''}</span>{nuevo && <b className="new-tag">nuevo</b>}<small>{formatDate(`${r.fecha}T12:00:00`)}</small></div>
     <h3>{r.titulo}</h3>{r.tipo === 'nota' && <small className="text-muted-foreground">{r.estadoNota === 'inactiva' ? 'Inactiva' : 'Activa'}</small>}
     <p><Link to="/cuentas/$cuentaId" params={{ cuentaId: r.cuentaId }} className="table-link">{r.cuentaNombre}</Link>{r.personaNombre && <> · Sugerida: {r.personaId ? <Link to="/personas/$personaId" params={{ personaId: r.personaId }} className="table-link">{r.personaNombre}</Link> : r.personaNombre}</>}</p>
    </div>
    <div className="reason-actions">{r.tipo === 'nota' ? <><Button size="sm" onClick={() => accionNota(r, 'usada')}><MessageSquarePlus />La usaré{r.personaNombre ? ` con ${r.personaNombre.split(' ')[0]}` : ''}</Button><Button size="sm" variant="ghost" onClick={() => accionNota(r, 'descartada')}><X />Descartar</Button></> : <Button size="sm" variant="outline" onClick={() => setInter({ cuentaId: r.cuentaId, personaId: r.personaId })}><MessageSquarePlus />Registrar interacción</Button>}</div>
   </article>; })}</div>}
  </>}
  <InteraccionDialog inicial={inter} onClose={() => setInter(null)} />
 </>;
}
