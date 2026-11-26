import { useState, type FormEvent } from 'react';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link, useNavigate } from '@tanstack/react-router';
import { Check, ExternalLink, ShieldAlert, Plus, Archive } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { personaQuery, catalogosQuery } from '@/lib/cuentas.queries';
import { savePersona, saveRelacion } from '@/lib/cuentas.functions';
import { personaSchema, labels, rolesCompra, influencias, posturas, estadosPersona, meses } from '@/lib/cuentas';
import { initials } from '@/lib/contacto';
import { Section, Field } from './cuenta-form';
import { PersonaExtras } from './persona-extras';

const campos = ['cuenta_id', 'nombre', 'puesto', 'area', 'reporta_a_id', 'correo_laboral', 'telefono_laboral', 'linkedin_url', 'foto_url', 'institucion_estudios', 'dia_nacimiento', 'mes_nacimiento', 'rol_compra', 'influencia', 'postura', 'resultado_que_busca', 'ganancia_profesional', 'preferencias_trato', 'estado', 'fecha_ultimo_contacto'] as const;

export function PersonaForm({ id, cuentaId }: { id?: string; cuentaId?: string }) {
 const { data } = useSuspenseQuery(personaQuery(id, cuentaId)); const { data: cat } = useSuspenseQuery(catalogosQuery);
 const client = useQueryClient(); const navigate = useNavigate(); const save = useServerFn(savePersona);
 const p = data?.persona;
 const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(campos.map(k => [k, p?.[k] == null ? (k === 'cuenta_id' ? cuentaId ?? '' : k === 'estado' ? 'activa' : '') : String(p[k])])));
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 if (!data) return null;
 const ro = !data.permisos.editar;
 const set = (k: string) => (e: { target: { value: string } }) => setV(s => ({ ...s, [k]: e.target.value }));
 const payload = () => { const n = (k: string) => v[k] ? Number(v[k]) : null; const o: Record<string, unknown> = { ...v, dia_nacimiento: n('dia_nacimiento'), mes_nacimiento: n('mes_nacimiento'), rol_compra: v['rol_compra'] || null, influencia: v['influencia'] || null, postura: v['postura'] || null, fecha_ultimo_contacto: v['fecha_ultimo_contacto'] || null }; if (id) o['id'] = id; return o; };
 async function submit(e: FormEvent) {
  e.preventDefault(); setError('');
  const parsed = personaSchema.safeParse(payload()); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
  setBusy(true); try { const r = await save({ data: payload() as never }); await Promise.all([client.invalidateQueries({ queryKey: ['cuenta', v['cuenta_id']] }), client.invalidateQueries({ queryKey: ['persona'] })]); toast.success(id ? 'Persona actualizada.' : 'Persona agregada.'); if (!id) await navigate({ to: '/personas/$personaId', params: { personaId: r.id } }); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); }
 }
 const cuentaNombre = data.cuentas.find(c => c.id === v['cuenta_id'])?.nombre;
 const dias = v['mes_nacimiento'] ? new Date(2024, Number(v['mes_nacimiento']), 0).getDate() : 31;
 return <>
  <form onSubmit={submit} noValidate>
   <div className="page-heading"><div className="flex gap-5 items-center">{v['foto_url'] && /^https?:\/\//.test(v['foto_url']) ? <img src={v['foto_url']} alt={`Foto de ${v['nombre']}`} className="person-photo" /> : <div className="person-photo">{v['nombre'] ? initials(v['nombre']) : '?'}</div>}<div><div className="section-eyebrow">{cuentaNombre ? <Link to="/cuentas/$cuentaId" params={{ cuentaId: v['cuenta_id'] ?? '' }}>{cuentaNombre}</Link> : 'Persona'}</div><h1>{id ? p?.['nombre'] : 'Nueva persona'}</h1><p>{id ? p?.['puesto'] : 'Los campos con * son obligatorios.'}</p></div></div>{!ro && <Button disabled={busy}><Check />{busy ? 'Guardando…' : 'Guardar persona'}</Button>}</div>
   <div className="privacy-notice" role="note"><ShieldAlert size={16} />Uso exclusivo comercial. Solo foto profesional o pública. No captures año de nacimiento, familia, domicilio ni datos sensibles (LFPDPPP).</div>
   {ro && <div className="read-only-note">Estás viendo esta persona en modo lectura.</div>}
   {error && <p role="alert" className="form-error mb-6">{error}</p>}
   <fieldset disabled={ro} className="contents">
   <Section title="Datos laborales" help="Quién es dentro de su empresa.">
    <Field id="p-nombre" label="Nombre" required><input id="p-nombre" value={v['nombre']} onChange={set('nombre')} maxLength={160} /></Field>
    <Field id="p-cuenta" label="Cuenta" required><select id="p-cuenta" value={v['cuenta_id']} onChange={set('cuenta_id')} disabled={Boolean(id) || ro}><option value="">Selecciona la cuenta</option>{data.cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Field>
    <Field id="p-puesto" label="Puesto" required><input id="p-puesto" value={v['puesto']} onChange={set('puesto')} maxLength={160} /></Field>
    <Field id="p-area" label="Área"><input id="p-area" value={v['area']} onChange={set('area')} maxLength={120} /></Field>
    <Field id="p-reporta" label="Reporta a"><select id="p-reporta" value={v['reporta_a_id']} onChange={set('reporta_a_id')}><option value="">Nadie registrado</option>{data.companeros.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Field>
    <Field id="p-correo" label="Correo laboral" help="Único en tu organización."><input id="p-correo" type="email" value={v['correo_laboral']} onChange={set('correo_laboral')} maxLength={254} /></Field>
    <Field id="p-tel" label="Teléfono laboral"><input id="p-tel" type="tel" value={v['telefono_laboral']} onChange={set('telefono_laboral')} maxLength={40} /></Field>
    <Field id="p-linkedin" label="LinkedIn">{ro && v['linkedin_url'] ? <a className="table-link inline-flex gap-1 items-center" href={v['linkedin_url']} target="_blank" rel="noopener noreferrer">Ver perfil<ExternalLink size={12} /></a> : <div className="inline-row"><input id="p-linkedin" type="url" placeholder="https://www.linkedin.com/in/…" value={v['linkedin_url']} onChange={set('linkedin_url')} maxLength={500} />{v['linkedin_url'] && <Button variant="outline" asChild><a href={v['linkedin_url']} target="_blank" rel="noopener noreferrer" aria-label="Abrir LinkedIn en pestaña nueva"><ExternalLink /></a></Button>}</div>}</Field>
    <Field id="p-foto" label="Foto (enlace)" help="Solo foto profesional o pública."><input id="p-foto" type="url" value={v['foto_url']} onChange={set('foto_url')} maxLength={500} /></Field>
    <Field id="p-estudios" label="Institución de estudios"><input id="p-estudios" value={v['institucion_estudios']} onChange={set('institucion_estudios')} maxLength={160} /></Field>
    <div><label htmlFor="p-dia">Cumpleaños</label><div className="inline-row"><select id="p-dia" aria-label="Día de cumpleaños" value={v['dia_nacimiento']} onChange={set('dia_nacimiento')}><option value="">Día</option>{Array.from({ length: dias }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select><select aria-label="Mes de cumpleaños" value={v['mes_nacimiento']} onChange={set('mes_nacimiento')}><option value="">Mes</option>{meses.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div><p className="field-help">Sin año.</p></div>
   </Section>
   <Section title="Su papel en la compra" help="Cómo influye y qué espera de nosotros.">
    <Field id="p-rol" label="Rol en la compra"><select id="p-rol" value={v['rol_compra']} onChange={set('rol_compra')}><option value="">Sin definir</option>{rolesCompra.map(r => <option key={r} value={r}>{labels[r]}</option>)}</select></Field>
    <Field id="p-inf" label="Influencia"><select id="p-inf" value={v['influencia']} onChange={set('influencia')}><option value="">Sin definir</option>{influencias.map(r => <option key={r} value={r}>{labels[r]}</option>)}</select></Field>
    <Field id="p-pos" label="Postura"><select id="p-pos" value={v['postura']} onChange={set('postura')}><option value="">Sin definir</option>{posturas.map(r => <option key={r} value={r}>{labels[r]}</option>)}</select></Field>
    <Field id="p-res" label="Resultado que busca"><textarea id="p-res" rows={3} value={v['resultado_que_busca']} onChange={set('resultado_que_busca')} maxLength={2000} /></Field>
    <Field id="p-gan" label="Ganancia profesional"><textarea id="p-gan" rows={3} value={v['ganancia_profesional']} onChange={set('ganancia_profesional')} maxLength={2000} /></Field>
    <Field id="p-pref" label="Preferencias de trato"><textarea id="p-pref" rows={3} value={v['preferencias_trato']} onChange={set('preferencias_trato')} maxLength={2000} /></Field>
    <Field id="p-estado" label="Estado"><select id="p-estado" value={v['estado']} onChange={set('estado')}>{estadosPersona.map(r => <option key={r} value={r}>{labels[r]}</option>)}</select></Field>
    <Field id="p-ultimo" label="Último contacto"><input id="p-ultimo" type="date" value={v['fecha_ultimo_contacto']} onChange={set('fecha_ultimo_contacto')} /></Field>
   </Section>
   </fieldset>
  </form>
  {id && <QuienLaConoce personaId={id} cuentaId={v['cuenta_id'] ?? ''} relaciones={data.relaciones} puede={data.permisos.relacionar} usuarios={cat.usuarios.filter(u => u.activo)} todos={cat.usuarios} />}
  {id && <PersonaExtras personaId={id} cuentaId={v['cuenta_id'] ?? ''} nombre={String(p?.['nombre'] ?? '')} puede={data.permisos.relacionar} />}
 </>;
}
function QuienLaConoce({ personaId, cuentaId, relaciones, puede, usuarios, todos }: { personaId: string; cuentaId: string; relaciones: { id: string; perfil_id: string; fuerza: number | null }[]; puede: boolean; usuarios: { id: string; nombre: string }[]; todos: { id: string; nombre: string }[] }) {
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
