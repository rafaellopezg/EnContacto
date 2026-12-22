import { useState, type FormEvent, type ReactNode } from 'react';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useNavigate, Link } from '@tanstack/react-router';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { identityQuery } from '@/lib/contacto.queries';
import { saveCuenta, crearGrupo } from '@/lib/cuentas.functions';
import { cuentaSchema, labels, rangos } from '@/lib/cuentas';
import { opcionesCatalogo, relacionPredeterminada } from '@/lib/catalogos-cuenta';

type Cuenta = Record<string, any>;
export function Section({ title, help, children }: { title: string; help: string; children: ReactNode }) { return <section className="form-section"><div><h2>{title}</h2><p>{help}</p></div><div className="form-fields">{children}</div></section>; }
export function Field({ id, label, children, help, required }: { id: string; label: string; children: ReactNode; help?: string | undefined; required?: boolean }) { return <div><label htmlFor={id}>{label}{required && <span className="text-muted-foreground"> *</span>}</label>{children}{help && <p className="field-help">{help}</p>}</div>; }

export function CuentaForm({ cuenta }: { cuenta?: Cuenta }) {
 const { data: cat } = useSuspenseQuery(catalogosQuery); const { data: me } = useSuspenseQuery(identityQuery);
 const client = useQueryClient(); const navigate = useNavigate(); const save = useServerFn(saveCuenta); const addGrupo = useServerFn(crearGrupo);
 const gestor = me.roles.includes('administrador') || me.roles.includes('director');
 const lockOwners = Boolean(cuenta) && !gestor;
 const [v, setV] = useState<Record<string, string>>(() => {
  const s = (k: string, d = '') => cuenta?.[k] == null ? d : String(cuenta[k]);
  return { nombre: s('nombre'), grupo_id: s('grupo_id'), id_erp: s('id_erp'), rfc: s('rfc'), sitio_web: s('sitio_web'), industria_id: s('industria_id'), giro: s('giro'), giro_id: '', zona_id: s('zona_id'), pais: s('pais', 'México'), estado: s('estado'), municipio: s('municipio'), calle_numero: s('calle_numero'), colonia: s('colonia'), codigo_postal: s('codigo_postal'), titular_id: s('titular_id'), respaldo_id: s('respaldo_id'), etapa_relacion: s('etapa_relacion'), etapa_relacion_id: s('etapa_relacion_id'), relacion_id: s('relacion_id', relacionPredeterminada(cat.relaciones)), valor_estimado_anual: s('valor_estimado_anual'), potencial: s('potencial'), potencial_rango: s('potencial_rango', 'medio'), dias_sin_contacto: s('dias_sin_contacto', '30') };
 });
 const [grupos, setGrupos] = useState(cat.grupos); const [nuevoGrupo, setNuevoGrupo] = useState<string | null>(null);
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 const set = (k: string) => (e: { target: { value: string } }) => setV(p => ({ ...p, [k]: e.target.value, ...(k === 'pais' ? { estado: '' } : {}) }));
 const activos = cat.usuarios.filter(u => u.activo);
 const esMexico = v['pais']?.trim().toLowerCase() === 'méxico' || v['pais']?.trim().toLowerCase() === 'mexico';
 async function agregarGrupo() { const n = (nuevoGrupo ?? '').trim(); if (n.length < 2) return; try { const g = await addGrupo({ data: { nombre: n } }); setGrupos([...grupos, g].sort((a, b) => a.nombre.localeCompare(b.nombre))); setV(p => ({ ...p, grupo_id: g.id })); setNuevoGrupo(null); await client.invalidateQueries({ queryKey: ['catalogos'] }); toast.success('Grupo agregado.'); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo crear el grupo.'); } }
 async function submit(e: FormEvent) {
  e.preventDefault(); setError('');
  const parsed = cuentaSchema.safeParse({ ...v, ...(cuenta ? { id: cuenta['id'] } : {}), valor_estimado_anual: v['valor_estimado_anual'] ? Number(v['valor_estimado_anual']) : null, dias_sin_contacto: Number(v['dias_sin_contacto'] || 30) });
  if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
  setBusy(true);
  try { const r = await save({ data: { ...v, ...(cuenta ? { id: cuenta['id'] } : {}), valor_estimado_anual: v['valor_estimado_anual'] ? Number(v['valor_estimado_anual']) : null, dias_sin_contacto: Number(v['dias_sin_contacto'] || 30) } as never }); await Promise.all([client.invalidateQueries({ queryKey: ['cuentas'] }), client.invalidateQueries({ queryKey: ['cuenta', r.id] })]); toast.success(cuenta ? 'Cuenta actualizada.' : 'Cuenta creada.'); await navigate({ to: '/cuentas/$cuentaId', params: { cuentaId: r.id } }); }
  catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); }
 }
 return <form onSubmit={submit} noValidate>
  <div className="page-heading"><div><div className="section-eyebrow">{cuenta ? 'Editar cuenta' : 'Nueva cuenta'}</div><h1>{cuenta ? cuenta['nombre'] : 'Alta de cuenta'}</h1><p>Los campos con * son obligatorios.</p></div><div className="flex gap-2"><Button variant="outline" type="button" asChild>{cuenta ? <Link to="/cuentas/$cuentaId" params={{ cuentaId: cuenta['id'] }}>Cancelar</Link> : <Link to="/cuentas">Cancelar</Link>}</Button><Button disabled={busy}><Check />{busy ? 'Guardando…' : 'Guardar cuenta'}</Button></div></div>
  {error && <p role="alert" className="form-error mb-6">{error}</p>}
  <Section title="Identificación" help="Cómo reconocemos a esta empresa.">
   <Field id="c-nombre" label="Nombre" required help="Único en tu organización."><input id="c-nombre" value={v['nombre']} onChange={set('nombre')} maxLength={160} required /></Field>
   <Field id="c-grupo" label="Grupo empresarial">{nuevoGrupo === null ? <div className="inline-row"><select id="c-grupo" value={v['grupo_id']} onChange={set('grupo_id')}><option value="">Sin grupo</option>{grupos.map(g => <option key={g.id} value={g.id}>{g.nombre}</option>)}</select><Button type="button" variant="outline" onClick={() => setNuevoGrupo('')}><Plus />Nuevo</Button></div> : <div className="inline-row"><input id="c-grupo" aria-label="Nombre del nuevo grupo" placeholder="Nombre del grupo" value={nuevoGrupo} onChange={e => setNuevoGrupo(e.target.value)} maxLength={120} autoFocus /><Button type="button" variant="outline" onClick={agregarGrupo}>Agregar</Button><Button type="button" variant="ghost" onClick={() => setNuevoGrupo(null)}>Cancelar</Button></div>}</Field>
   <Field id="c-erp" label="ID del ERP" help="Opcional y único."><input id="c-erp" value={v['id_erp']} onChange={set('id_erp')} maxLength={60} /></Field>
   <Field id="c-rfc" label="RFC" help="Opcional. 12 caracteres (persona moral) o 13 (persona física)."><input id="c-rfc" value={v['rfc']} onChange={e => setV(p => ({ ...p, rfc: e.target.value.toUpperCase() }))} maxLength={13} className="uppercase" /></Field>
   <Field id="c-web" label="Sitio web"><input id="c-web" type="url" placeholder="https://empresa.com" value={v['sitio_web']} onChange={set('sitio_web')} maxLength={500} /></Field>
  </Section>
  <Section title="Clasificación" help="Para encontrarla y compararla con otras cuentas.">
   <Field id="c-industria" label="Industria" required><select id="c-industria" value={v['industria_id']} onChange={set('industria_id')} required><option value="">Selecciona una industria</option>{cat.industrias.map(i => <option key={i.id} value={i.id}>{i.nombre}</option>)}</select></Field>
   <Field id="c-giro" label="Giro"><input id="c-giro" value={v['giro']} onChange={set('giro')} maxLength={500} /></Field>
   <Field id="c-zona" label="Zona"><select id="c-zona" value={v['zona_id']} onChange={set('zona_id')}><option value="">Sin zona</option>{cat.zonas.map(z => <option key={z.id} value={z.id}>{z.nombre}</option>)}</select></Field>
  </Section>
  <Section title="Ubicación" help="Dónde opera principalmente.">
   <Field id="c-pais" label="País"><input id="c-pais" value={v['pais']} onChange={set('pais')} maxLength={80} /></Field>
   <Field id="c-estado" label="Estado">{esMexico ? <select id="c-estado" value={v['estado']} onChange={set('estado')}><option value="">Selecciona un estado</option>{cat.estados.map(e => <option key={e} value={e}>{e}</option>)}</select> : <input id="c-estado" value={v['estado']} onChange={set('estado')} maxLength={80} />}</Field>
   <Field id="c-municipio" label="Municipio"><input id="c-municipio" value={v['municipio']} onChange={set('municipio')} maxLength={120} /></Field>
   <Field id="c-calle-numero" label="Calle y número"><input id="c-calle-numero" value={v['calle_numero']} onChange={set('calle_numero')} maxLength={200} autoComplete="street-address" /></Field>
   <Field id="c-colonia" label="Colonia"><input id="c-colonia" value={v['colonia']} onChange={set('colonia')} maxLength={120} /></Field>
   <Field id="c-codigo-postal" label="Código postal"><input id="c-codigo-postal" value={v['codigo_postal']} onChange={set('codigo_postal')} maxLength={10} inputMode="numeric" autoComplete="postal-code" /></Field>
  </Section>
  <Section title="Relación" help={lockOwners ? 'Solo un director o administrador cambia titular y respaldo.' : cuenta ? 'Quién atiende la cuenta y cómo va la relación.' : 'Propón titular y respaldo; un director puede ajustarlos después.'}>
   <Field id="c-titular" label="Titular" required><select id="c-titular" value={v['titular_id']} onChange={set('titular_id')} disabled={lockOwners} required><option value="">Selecciona al titular</option>{activos.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></Field>
   <Field id="c-respaldo" label="Respaldo" help="Debe ser distinto del titular."><select id="c-respaldo" value={v['respaldo_id']} onChange={set('respaldo_id')} disabled={lockOwners}><option value="">Sin respaldo</option>{activos.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></Field>
   <Field id="c-relacion" label="Relación" required><select id="c-relacion" value={v['relacion_id']} onChange={set('relacion_id')} required><option value="">Selecciona una relación</option>{opcionesCatalogo(cat.relaciones, v['relacion_id']).map(r => <option key={r.id} value={r.id}>{r.nombre}{r.archivado ? ' (Archivado)' : ''}</option>)}</select></Field>
   <Field id="c-etapa" label="Etapa de la relación"><select id="c-etapa" value={v['etapa_relacion_id']} onChange={set('etapa_relacion_id')}><option value="">Sin etapa</option>{opcionesCatalogo(cat.etapas, v['etapa_relacion_id']).map(e => <option key={e.id} value={e.id}>{e.nombre}{e.archivado ? ' (Archivado)' : ''}</option>)}</select></Field>
   <Field id="c-valor" label="Valor estimado anual (MXN)"><input id="c-valor" type="number" min={0} step="1000" value={v['valor_estimado_anual']} onChange={set('valor_estimado_anual')} /></Field>
   <Field id="c-potencial" label="Potencial"><textarea id="c-potencial" rows={4} value={v['potencial']} onChange={set('potencial')} maxLength={4000} /></Field>
   <Field id="c-rango" label="Rango de potencial"><select id="c-rango" value={v['potencial_rango']} onChange={set('potencial_rango')}>{rangos.map(r => <option key={r} value={r}>{labels[r]}</option>)}</select></Field>
   <Field id="c-dias" label="Días sin contacto" help="Después de estos días sin contacto la cuenta pide atención."><input id="c-dias" type="number" min={1} max={3650} value={v['dias_sin_contacto']} onChange={set('dias_sin_contacto')} /></Field>
  </Section>
 </form>;
}
