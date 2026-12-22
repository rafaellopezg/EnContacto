import { useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Building2, ExternalLink, Mail, Pencil, Plus, Search, ShieldCheck, SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { identityQuery } from '@/lib/contacto.queries';
import { formatDate } from '@/lib/contacto';
import { hoyMx } from '@/lib/cuentas';
import { tenantsQuery } from '@/lib/tenants.queries';
import { actualizarTenant, crearTenant, limpiarTenant, reenviarInvitacionTenant } from '@/lib/tenants.functions';
import { actualizarTenantSchema, crearTenantSchema, estadoTenant, limpiarTenantSchema, urlAccesoTenant } from '@/lib/tenants';
import { estadoCuota } from '@/lib/ia';

type TenantRow = {
 id: string; nombre: string; sector: string | null; subdominio: string | null; estado: string; fecha_fin_prueba: string | null; creado_en: string;
 usuarios: number; cuentas: number; invitaciones_pendientes: number;
 responsable_nombre: string | null; responsable_correo: string | null; invitacion_id: string | null; invitacion_estado: string | null;
 ia_activa: boolean; cuota_mensual: number; consumidas: number;
};

function fechaEn30Dias() {
 const date = new Date(); date.setDate(date.getDate() + 30); return hoyMx(date);
}
function fechaLegible(value: string | null) {
 return value ? formatDate(`${value}T12:00:00Z`) : 'Sin vencimiento';
}

export function TenantsPage() {
 const { data } = useSuspenseQuery(tenantsQuery);
 const { data: identity } = useSuspenseQuery(identityQuery);
 const queryClient = useQueryClient();
 const crear = useServerFn(crearTenant);
 const actualizar = useServerFn(actualizarTenant);
 const reenviar = useServerFn(reenviarInvitacionTenant);
 const ejecutarLimpieza = useServerFn(limpiarTenant);
 const [search, setSearch] = useState('');
 const [filter, setFilter] = useState('todos');
 const [createOpen, setCreateOpen] = useState(false);
 const [editing, setEditing] = useState<TenantRow | null>(null);
 const [nombre, setNombre] = useState('');
 const [sector, setSector] = useState('');
 const [subdominio, setSubdominio] = useState('');
 const [fechaFin, setFechaFin] = useState(fechaEn30Dias);
 const [responsableNombre, setResponsableNombre] = useState('');
 const [responsableCorreo, setResponsableCorreo] = useState('');
 const [activo, setActivo] = useState(true);
 const [error, setError] = useState('');
 const [busy, setBusy] = useState(false);
 const [resendingId, setResendingId] = useState('');
 const [cleanupOpen, setCleanupOpen] = useState(false);
 const [confirmacion, setConfirmacion] = useState('');
 const limpieza = useMutation({
  mutationFn: (input: { id: string; confirmacion: string }) => ejecutarLimpieza({ data: input }),
  onSuccess: async () => {
   await queryClient.invalidateQueries();
   setCleanupOpen(false); setEditing(null); setConfirmacion('');
   toast.success('Tenant limpiado. Se conservaron su consumo de IA y los superadministradores globales.');
  },
  onError: async () => { await queryClient.invalidateQueries(); },
 });
 const hoy = hoyMx();
 const rows = data as TenantRow[];
 const filtered = rows.filter(tenant => {
  const matchesSearch = `${tenant.nombre} ${tenant.sector ?? ''} ${tenant.subdominio ?? ''} ${tenant.responsable_nombre ?? ''} ${tenant.responsable_correo ?? ''}`.toLowerCase().includes(search.toLowerCase());
  const estado = estadoTenant(tenant.estado, tenant.fecha_fin_prueba, hoy);
  return matchesSearch && (filter === 'todos' || filter === estado);
 });

 function openCreate() {
  setNombre(''); setSector(''); setSubdominio(''); setFechaFin(fechaEn30Dias()); setResponsableNombre(''); setResponsableCorreo(''); setError(''); setCreateOpen(true);
 }
 function openEdit(tenant: TenantRow) {
  setEditing(tenant); setNombre(tenant.nombre); setSector(tenant.sector ?? ''); setSubdominio(tenant.subdominio ?? ''); setFechaFin(tenant.fecha_fin_prueba ?? ''); setActivo(tenant.estado === 'activa'); setResponsableNombre(tenant.responsable_nombre ?? ''); setResponsableCorreo(tenant.responsable_correo ?? ''); setError('');
 }
 async function refresh() { await Promise.all(['tenants', 'identity', 'users'].map(key => queryClient.invalidateQueries({ queryKey: [key] }))); }
 async function submitCreate(event: FormEvent) {
  event.preventDefault(); setError('');
  const parsed = crearTenantSchema.safeParse({ nombre, sector, subdominio, fechaFinPrueba: fechaFin, responsableNombre, responsableCorreo, origen: window.location.origin });
  if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
  setBusy(true);
  try {
   const result = await crear({ data: parsed.data }); await refresh(); setCreateOpen(false);
   if (result.invitacionEnviada) toast.success('Tenant creado e invitación enviada.');
   else toast.warning('El tenant quedó creado, pero la invitación no se pudo enviar. Puedes reintentarla desde la lista.');
  } catch (cause) {
   await refresh(); setError(cause instanceof Error ? cause.message : 'No se pudo crear el tenant.');
  } finally { setBusy(false); }
 }
 async function submitEdit(event: FormEvent) {
  event.preventDefault(); if (!editing) return; setError('');
  const parsed = actualizarTenantSchema.safeParse({ id: editing.id, nombre, sector, subdominio, fechaFinPrueba: fechaFin || null, estado: activo ? 'activa' : 'inactiva', responsableNombre, responsableCorreo, responsableCorreoAnterior: editing.responsable_correo ?? '' });
  if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
  setBusy(true);
  try {
   await actualizar({ data: parsed.data }); await refresh(); setEditing(null); toast.success(activo ? 'Tenant actualizado y acceso activo.' : 'Tenant suspendido; sus datos se conservan.');
  } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el tenant.'); }
  finally { setBusy(false); }
 }
 async function resend(tenant: TenantRow) {
  setResendingId(tenant.id);
  try { await reenviar({ data: { id: tenant.id, origen: window.location.origin } }); await refresh(); toast.success(`Invitación reenviada a ${tenant.responsable_correo}.`); }
  catch (cause) { await refresh(); toast.error(cause instanceof Error ? cause.message : 'No se pudo reenviar.'); }
  finally { setResendingId(''); }
 }
 function abrirLimpieza() {
  setConfirmacion(''); limpieza.reset(); setCleanupOpen(true);
 }
 function submitLimpieza(event: FormEvent) {
  event.preventDefault(); if (!editing) return;
  const parsed = limpiarTenantSchema.safeParse({ id: editing.id, confirmacion });
  if (!parsed.success) return;
  limpieza.mutate(parsed.data);
 }

 return <>
  <div className="page-heading"><div><div className="section-eyebrow">Plataforma</div><h1>Tenants</h1><p>Crea un espacio aislado para cada cliente y controla el tiempo de su prueba.</p></div><div className="flex gap-2 flex-wrap"><Button variant="outline" asChild><Link to="/control-ia"><ShieldCheck/>Control de IA</Link></Button><Button onClick={openCreate}><Plus />Nuevo tenant</Button></div></div>
  <div className="read-only-note"><ShieldCheck size={16} />Cada responsable administrará solo su organización. Suspender o vencer una prueba cierra el acceso sin borrar información.</div>
  <div className="user-toolbar"><div className="search-box"><Search /><input aria-label="Buscar tenants" placeholder="Buscar organización, subdominio o responsable" value={search} onChange={event => setSearch(event.target.value)} /></div><div className="flex items-center gap-2"><SlidersHorizontal size={15} className="text-muted-foreground" /><select className="filter-select" aria-label="Filtrar tenants por estado" value={filter} onChange={event => setFilter(event.target.value)}><option value="todos">Todos los estados</option><option value="activa">Activas</option><option value="vencida">Vencidas</option><option value="inactiva">Suspendidas</option></select></div></div>
  <div className="user-count">{rows.length} organizaciones <span className="mx-2">·</span> {rows.filter(tenant => estadoTenant(tenant.estado, tenant.fecha_fin_prueba, hoy) === 'activa').length} activas <span className="mx-2">·</span> {rows.reduce((sum, tenant) => sum + tenant.invitaciones_pendientes, 0)} invitaciones pendientes</div>
  <div className="table-wrap"><table className="user-table min-w-[1250px] [&_td]:whitespace-normal [&_td]:break-words [&_td]:max-w-60"><thead><tr><th>Organización</th><th>Acceso</th><th>Responsable</th><th>Usuarios</th><th>Cuentas</th><th>Fin de prueba</th><th>Estado</th><th>IA</th><th>Cuota mensual</th><th>Consumidas este mes</th><th>Disponibles</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>
   {filtered.map(tenant => {
    const estado = estadoTenant(tenant.estado, tenant.fecha_fin_prueba, hoy);
    const own = tenant.id === identity.profile.organizacion_id;
    const acceso = urlAccesoTenant(tenant.subdominio);
    return <tr key={tenant.id}><td><div className="user-cell"><div className="avatar"><Building2 size={15} /></div><div><strong>{tenant.nombre}{own && <span className="text-muted-foreground font-normal ml-2">(tu organización)</span>}</strong><small>{tenant.sector || 'Sector no indicado'}</small></div></div></td><td>{acceso ? <a href={acceso} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all text-primary underline-offset-4 hover:underline" aria-label={`Abrir acceso de ${tenant.nombre}`}>{tenant.subdominio}.en-contacto.com<ExternalLink size={13} className="shrink-0" /></a> : <span className="text-muted-foreground">Sin asignar</span>}</td><td><div className="user-cell"><div><strong>{tenant.responsable_nombre || 'Sin responsable'}</strong><small className="break-all">{tenant.responsable_correo || '—'}</small></div></div></td><td>{tenant.usuarios}</td><td>{tenant.cuentas}</td><td>{fechaLegible(tenant.fecha_fin_prueba)}</td><td><span className={`commit-state ${estado === 'activa' ? 'cumplido' : estado === 'vencida' ? 'vencido' : ''}`}>{estado === 'activa' ? 'Activa' : estado === 'vencida' ? 'Vencida' : 'Suspendida'}</span>{tenant.invitacion_estado === 'pendiente' && <small className="block mt-2 text-muted-foreground">Invitación pendiente</small>}{tenant.invitacion_estado === 'fallida' && <small className="block mt-2 text-muted-foreground">Invitación fallida</small>}</td><td>{tenant.ia_activa ? 'Activada' : 'Desactivada'}</td><td>{tenant.cuota_mensual}</td><td>{tenant.consumidas}{estadoCuota(tenant.consumidas, tenant.cuota_mensual).agotada ? <small className="block commit-state vencido">Cuota agotada</small> : estadoCuota(tenant.consumidas, tenant.cuota_mensual).alerta ? <small className="block commit-state vencido">Alerta · 80 %</small> : null}</td><td>{estadoCuota(tenant.consumidas, tenant.cuota_mensual).disponibles}</td><td><div className="flex gap-1">{tenant.invitacion_id && ['pendiente', 'fallida'].includes(tenant.invitacion_estado ?? '') && <Button variant="ghost" size="icon" aria-label={`Reenviar invitación a ${tenant.nombre}`} title="Reenviar invitación" disabled={resendingId === tenant.id || estado !== 'activa'} onClick={() => resend(tenant)}><Mail size={15} /></Button>}<Button variant="ghost" size="icon" aria-label={`Editar ${tenant.nombre}`} title="Editar tenant" onClick={() => openEdit(tenant)}><Pencil size={15} /></Button></div></td></tr>;
   })}
   {filtered.length === 0 && <tr><td colSpan={12} className="text-center text-muted-foreground">No se encontraron tenants.</td></tr>}
  </tbody></table></div>
  <div className="table-note"><ExternalLink size={14} />Para que una dirección abra en internet, conéctala después en Más → Dominios. Asignarla aquí no la activa automáticamente.</div>
  <div className="table-note"><ShieldCheck size={14} />Este acceso global está separado de los roles de administrador, director, analista y ejecutivo.</div>

  <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogContent className="max-h-[90svh] overflow-y-auto"><DialogHeader><DialogTitle>Nuevo tenant</DialogTitle><DialogDescription>Crearemos un espacio independiente y enviaremos una invitación a su primer administrador.</DialogDescription></DialogHeader><form className="dialog-form" onSubmit={submitCreate}><div className="form-grid-2"><div><label htmlFor="tenant-name">Nombre de la organización</label><input id="tenant-name" value={nombre} onChange={event => setNombre(event.target.value)} placeholder="Empresa del cliente" required maxLength={120} /></div><div><label htmlFor="tenant-sector">Sector</label><input id="tenant-sector" value={sector} onChange={event => setSector(event.target.value)} placeholder="Ej. Servicios industriales" maxLength={120} /></div></div><div><label htmlFor="tenant-end">Fin de la prueba</label><input id="tenant-end" type="date" value={fechaFin} min={hoy} onChange={event => setFechaFin(event.target.value)} required /><p className="field-help">El acceso estará disponible hasta esta fecha, inclusive; se cerrará al día siguiente.</p></div><div><label htmlFor="tenant-subdomain">Subdominio de acceso (opcional)</label><div className="flex items-center gap-2"><input id="tenant-subdomain" value={subdominio} onChange={event => setSubdominio(event.target.value)} placeholder="anaryon" autoCapitalize="none" autoComplete="off" maxLength={63} className="min-w-0 flex-1" /><span className="shrink-0 text-sm text-muted-foreground">.en-contacto.com</span></div><p className="field-help">Escribe solo la primera parte, por ejemplo anaryon. Después conecta la dirección en Más → Dominios.</p></div><div className="border-t pt-5"><div><label htmlFor="tenant-owner-name">Nombre del responsable</label><input id="tenant-owner-name" value={responsableNombre} onChange={event => setResponsableNombre(event.target.value)} placeholder="Nombre y apellidos" required maxLength={120} /></div><div className="mt-4"><label htmlFor="tenant-owner-email">Correo del responsable</label><input id="tenant-owner-email" type="email" value={responsableCorreo} onChange={event => setResponsableCorreo(event.target.value)} placeholder="nombre@empresa.com" required maxLength={254} /><p className="field-help">Recibirá una invitación para definir su contraseña; tendrá el rol de administrador.</p></div></div>{error && <p role="alert" className="form-error">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button><Button disabled={busy}><Mail />{busy ? 'Creando…' : 'Crear e invitar'}</Button></div></form></DialogContent></Dialog>

  <Dialog open={Boolean(editing)} onOpenChange={open => { if (!open) setEditing(null); }}><DialogContent className="max-h-[90svh] overflow-y-auto"><DialogHeader><DialogTitle>Editar tenant</DialogTitle><DialogDescription>{editing?.nombre} · los cambios no afectan a las demás organizaciones.</DialogDescription></DialogHeader><form className="dialog-form" onSubmit={submitEdit}><div><label htmlFor="edit-tenant-name">Nombre de la organización</label><input id="edit-tenant-name" value={nombre} onChange={event => setNombre(event.target.value)} required maxLength={120} /></div><div><label htmlFor="edit-tenant-sector">Sector</label><input id="edit-tenant-sector" value={sector} onChange={event => setSector(event.target.value)} maxLength={120} /></div><div><label htmlFor="edit-tenant-subdomain">Subdominio de acceso</label><div className="flex items-center gap-2"><input id="edit-tenant-subdomain" value={subdominio} onChange={event => setSubdominio(event.target.value)} placeholder="anaryon" autoCapitalize="none" autoComplete="off" maxLength={63} className="min-w-0 flex-1" /><span className="shrink-0 text-sm text-muted-foreground">.en-contacto.com</span></div><p className="field-help">Déjalo vacío para quitarlo. Al cambiarlo, conecta la nueva dirección en Más → Dominios.</p></div><div><label htmlFor="edit-tenant-end">Fin de la prueba</label><input id="edit-tenant-end" type="date" value={fechaFin} min={activo ? hoy : undefined} onChange={event => setFechaFin(event.target.value)} /><p className="field-help">Déjala vacía para que no tenga vencimiento.</p></div><div className="border-t pt-5"><div><label htmlFor="edit-owner-name">Nombre del administrador</label><input id="edit-owner-name" value={responsableNombre} onChange={event => setResponsableNombre(event.target.value)} required maxLength={120} /></div><div className="mt-4"><label htmlFor="edit-owner-email">Correo del administrador</label><input id="edit-owner-email" type="email" value={responsableCorreo} onChange={event => setResponsableCorreo(event.target.value)} required maxLength={254} /><p className="field-help">Este será su correo de acceso. Se conservan su contraseña, permisos y datos. Si su invitación sigue pendiente, reenvíala después de guardar.</p></div></div><div className="flex items-center justify-between border-t pt-5"><div><label htmlFor="tenant-active" className="mb-1">Acceso activo</label><p className="field-help">Al suspenderlo, sus usuarios no podrán entrar y los datos se conservarán.</p></div><Switch id="tenant-active" checked={activo} onCheckedChange={setActivo} disabled={editing?.id === identity.profile.organizacion_id} /></div><div className="border-t pt-5"><h2 className="font-semibold text-destructive">Zona de peligro</h2><p className="field-help mt-1">Elimina definitivamente los datos, usuarios y archivos de este tenant. Conserva la empresa, su configuración y consumo de IA y a los superadministradores globales.</p><Button type="button" variant="destructive" className="mt-3" onClick={abrirLimpieza}><Trash2 />Limpiar bases de datos</Button></div>{error && <p role="alert" className="form-error">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancelar</Button><Button disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</Button></div></form></DialogContent></Dialog>

  <Dialog open={cleanupOpen} onOpenChange={open => { if (!limpieza.isPending) { setCleanupOpen(open); if (!open) limpieza.reset(); } }}><DialogContent><DialogHeader><DialogTitle>Limpiar {editing?.nombre}</DialogTitle><DialogDescription>Esta acción es permanente y no se puede deshacer. Revisa cuidadosamente la empresa seleccionada.</DialogDescription></DialogHeader><div className="read-only-note"><Trash2 size={16} />Se eliminarán cuentas, personas, notas, interacciones, compromisos, catálogos, archivos y usuarios. Se conservarán el tenant, su configuración y consumo de IA y los superadministradores globales. Si el responsable no es global, quedará una invitación nueva y pendiente, sin enviarla automáticamente.</div><form className="dialog-form" onSubmit={submitLimpieza}><div><label htmlFor="cleanup-confirmation">Escribe LIMPIAR en mayúsculas para continuar</label><input id="cleanup-confirmation" value={confirmacion} onChange={event => setConfirmacion(event.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="LIMPIAR" disabled={limpieza.isPending} /><p className="field-help">Debe coincidir exactamente; cualquier otro texto mantiene bloqueada la acción.</p></div>{limpieza.error && <p role="alert" className="form-error">{limpieza.error instanceof Error ? limpieza.error.message : 'No se pudo completar la limpieza.'}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={limpieza.isPending} onClick={() => setCleanupOpen(false)}>Cancelar</Button><Button type="submit" variant="destructive" disabled={limpieza.isPending || confirmacion !== 'LIMPIAR'}><Trash2 />{limpieza.isPending ? 'Limpiando…' : 'Eliminar definitivamente'}</Button></div></form></DialogContent></Dialog>
 </>;
}
