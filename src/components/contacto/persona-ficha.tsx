import { useState } from 'react';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Archive, ExternalLink, Eye, MessageSquarePlus, Pencil, Plus, ShieldAlert, StickyNote } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { personaQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { saveRelacion } from '@/lib/cuentas.functions';
import { useApertura } from './use-apertura';
import { identityQuery } from '@/lib/contacto.queries';
import { InteraccionDialog } from './interaccion-dialog';
import { NotaRapidaDialog } from './notas';
import { AdjuntosPanel } from './adjuntos-panel';
import { BitacoraTab, CompromisosTab, InteraccionesTab, NotasTab } from './cuenta-conocimiento';
import { diasDesdeContacto, hoyMx, labels, meses } from '@/lib/cuentas';
import { formatDate, initials } from '@/lib/contacto';

const tabs = ['Resumen', 'Quién la conoce', 'Interacciones', 'Compromisos', 'Notas', 'Bitácora', 'Adjuntos'] as const;
const fecha = (d: string | null | undefined) => (d ? formatDate(`${d}T12:00:00`) : 'Sin registro');

export function PersonaFicha({ id }: { id: string }) {
 const { data } = useSuspenseQuery(personaQuery(id));
 const { data: cat } = useSuspenseQuery(catalogosQuery);
 const { data: identity } = useSuspenseQuery(identityQuery);
 const [tab, setTab] = useState<typeof tabs[number]>('Resumen');
 const [inter, setInter] = useState(false);
 const [nota, setNota] = useState(false);
 useApertura('personas', id, Boolean(data?.persona));
 if (!data?.persona) return null;
 const p = data.persona;
 const cuentaId = String(p['cuenta_id'] ?? '');
 const cuentaNombre = data.cuentas.find(c => c.id === cuentaId)?.nombre;
 const puede = data.permisos.relacionar;
 const analista = identity.roles.includes('analista');
 const companero = (v: string | null) => data.companeros.find(c => c.id === v)?.nombre ?? '—';
 const dias = diasDesdeContacto(p['fecha_ultimo_contacto'] ?? null, hoyMx());
 const cumple = p['dia_nacimiento'] && p['mes_nacimiento'] ? `${p['dia_nacimiento']} de ${meses[Number(p['mes_nacimiento']) - 1] ?? ''}` : 'Sin registro';
 return <>
  <div className="page-heading">
   <div className="flex gap-5 items-center">
    {p['foto_url'] && /^https?:\/\//.test(String(p['foto_url'])) ? <img src={String(p['foto_url'])} alt={`Foto de ${p['nombre']}`} className="person-photo" /> : <div className="person-photo">{p['nombre'] ? initials(String(p['nombre'])) : '?'}</div>}
    <div>
     <div className="section-eyebrow">{cuentaId ? <Link to="/cuentas/$cuentaId" params={{ cuentaId }}>{cuentaNombre ?? 'Cuenta'}</Link> : 'Persona'} · {p['puesto'] ? String(p['puesto']) : 'Sin puesto'}</div>
     <h1>{p['nombre']}</h1>
     <p>{p['estado'] ? labels[String(p['estado'])] ?? String(p['estado']) : '—'} · Último contacto {fecha(p['fecha_ultimo_contacto'] ?? null)}{dias != null && ` · ${dias} ${dias === 1 ? 'día' : 'días'} sin contacto`}</p>
    </div>
   </div>
   <div className="flex gap-2 flex-wrap">
    {puede && <Button onClick={() => setInter(true)}><MessageSquarePlus />Registrar interacción</Button>}
    {(puede || analista) && <Button variant="outline" onClick={() => setNota(true)}><StickyNote />Nota rápida</Button>}
    {data.permisos.editar && <Button variant="outline" asChild><Link to="/personas/$personaId/editar" params={{ personaId: id }}><Pencil />Editar persona</Link></Button>}
   </div>
  </div>
  {!data.permisos.editar && <div className="read-only-note"><Eye size={14} />Estás viendo esta persona en modo lectura.</div>}
  <div className="privacy-notice" role="note"><ShieldAlert size={16} />Uso exclusivo comercial. Solo foto profesional o pública. No captures año de nacimiento, familia, domicilio ni datos sensibles (LFPDPPP).</div>
  <div className="tab-row" role="tablist" aria-label="Secciones de la persona">{tabs.map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}{t === 'Quién la conoce' && <span>{data.relaciones.length}</span>}</button>)}</div>
  {tab === 'Resumen' && <div className="detail-grid">
   <Info label="Cuenta" value={cuentaNombre ?? '—'} /><Info label="Puesto" value={String(p['puesto'] ?? '—')} /><Info label="Área" value={String(p['area'] ?? '—')} />
   <Info label="Reporta a" value={p['reporta_a_id'] ? companero(String(p['reporta_a_id'])) : 'Nadie registrado'} /><Info label="Correo laboral" value={String(p['correo_laboral'] ?? '—')} /><Info label="Teléfono laboral" value={String(p['telefono_laboral'] ?? '—')} />
   <div className="info"><span>LinkedIn</span>{p['linkedin_url'] ? <a className="table-link inline-flex gap-1 items-center" href={String(p['linkedin_url'])} target="_blank" rel="noopener noreferrer">Ver perfil<ExternalLink size={12} /></a> : <strong>—</strong>}</div>
   <Info label="Institución de estudios" value={String(p['institucion_estudios'] ?? '—')} /><Info label="Cumpleaños" value={cumple} />
   <Info label="Rol en la compra" value={p['rol_compra'] ? labels[String(p['rol_compra'])] ?? String(p['rol_compra']) : 'Sin definir'} /><Info label="Influencia" value={p['influencia'] ? labels[String(p['influencia'])] ?? String(p['influencia']) : 'Sin definir'} />
   <div className="info"><span>Postura</span><strong>{p['postura'] ? <span className={`posture ${p['postura']}`}>{labels[String(p['postura'])] ?? String(p['postura'])}</span> : 'Sin definir'}</strong></div>
   <div className="info col-span-full"><span>Resultado que busca</span><strong className="whitespace-pre-line font-normal">{String(p['resultado_que_busca'] ?? '') || '—'}</strong></div>
   <div className="info col-span-full"><span>Ganancia profesional</span><strong className="whitespace-pre-line font-normal">{String(p['ganancia_profesional'] ?? '') || '—'}</strong></div>
   <div className="info col-span-full"><span>Preferencias de trato</span><strong className="whitespace-pre-line font-normal">{String(p['preferencias_trato'] ?? '') || '—'}</strong></div>
  </div>}
  {tab === 'Quién la conoce' && <Relaciones personaId={id} cuentaId={cuentaId} relaciones={data.relaciones} puede={puede} usuarios={cat.usuarios.filter(u => u.activo)} todos={cat.usuarios} />}
  {tab === 'Interacciones' && <InteraccionesTab cuentaId={cuentaId} personaId={id} personas={[{ id, nombre: String(p['nombre'] ?? '') }]} />}
  {tab === 'Compromisos' && <CompromisosTab cuentaId={cuentaId} personaId={id} />}
  {tab === 'Notas' && <NotasTab cuentaId={cuentaId} personaId={id} nombre={String(p['nombre'] ?? '')} />}
  {tab === 'Bitácora' && <BitacoraTab cuentaId={cuentaId} personaId={id} personas={[{ id, nombre: String(p['nombre'] ?? '') }]} />}
  {tab === 'Adjuntos' && <div className="form-fields"><AdjuntosPanel tipo="personas" id={id} org={identity.profile.organizacion_id} carpeta={cuentaId} puedeAgregar={puede || analista} /></div>}
  <InteraccionDialog inicial={inter ? { cuentaId, personaId: id } : null} onClose={() => setInter(false)} />
  <NotaRapidaDialog open={nota} onClose={() => setNota(false)} cuentaId={cuentaId} personaId={id} nombre={String(p['nombre'] ?? '')} />
 </>;
}

function Info({ label, value }: { label: string; value: string }) { return <div className="info"><span>{label}</span><strong>{value}</strong></div>; }

function Relaciones({ personaId, cuentaId, relaciones, puede, usuarios, todos }: { personaId: string; cuentaId: string; relaciones: { id: string; perfil_id: string; fuerza: number | null }[]; puede: boolean; usuarios: { id: string; nombre: string }[]; todos: { id: string; nombre: string }[] }) {
 const client = useQueryClient(); const run = useServerFn(saveRelacion); const [perfil, setPerfil] = useState(''); const [fuerza, setFuerza] = useState('3'); const [error, setError] = useState('');
 async function go(data: { id?: string; perfil_id: string; fuerza: number; archivar?: boolean }) { setError(''); try { await run({ data: { persona_id: personaId, archivar: false, ...data } }); await Promise.all([client.invalidateQueries({ queryKey: ['persona', personaId] }), client.invalidateQueries({ queryKey: ['cuenta', cuentaId] })]); toast.success('Relación guardada.'); setPerfil(''); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } }
 const nombre = (id: string) => todos.find(u => u.id === id)?.nombre ?? '—';
 return <section className="form-section"><div><h2>Quién la conoce</h2><p>Personas de nuestro equipo con relación directa. Fuerza de 1 (apenas) a 5 (confianza total).</p></div><div className="form-fields">
  {relaciones.length === 0 && <p className="field-help">Nadie de tu equipo la conoce todavía.</p>}
  {relaciones.map(r => <div key={r.id} className="relation-row"><div className="avatar">{initials(nombre(r.perfil_id))}</div><strong className="min-w-0 truncate">{nombre(r.perfil_id)}</strong><select aria-label={`Fuerza de ${nombre(r.perfil_id)}`} value={r.fuerza ?? 3} disabled={!puede} onChange={e => go({ id: r.id, perfil_id: r.perfil_id, fuerza: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select>{puede && <Button variant="ghost" size="icon" aria-label={`Quitar a ${nombre(r.perfil_id)}`} title="Archivar relación" onClick={() => go({ id: r.id, perfil_id: r.perfil_id, fuerza: r.fuerza ?? 3, archivar: true })}><Archive size={15} /></Button>}</div>)}
  {puede && <div className="relation-row add"><select aria-label="Persona del equipo" value={perfil} onChange={e => setPerfil(e.target.value)}><option value="">Agrega a alguien del equipo</option>{usuarios.filter(u => !relaciones.some(r => r.perfil_id === u.id)).map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select><select aria-label="Fuerza de la relación" value={fuerza} onChange={e => setFuerza(e.target.value)}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select><Button type="button" variant="outline" disabled={!perfil} onClick={() => go({ perfil_id: perfil, fuerza: Number(fuerza) })}><Plus />Agregar</Button></div>}
  {error && <p role="alert" className="form-error">{error}</p>}
 </div></section>;
}
