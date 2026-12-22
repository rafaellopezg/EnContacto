import { useState, type FormEvent } from 'react';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { editarInteraccion, editarCompromiso, crearCompromiso, cumplirCompromiso } from '@/lib/conocimiento.functions';
import { editarInteraccionSchema, editarCompromisoSchema, crearCompromisoSchema, cumplirCompromisoSchema, interaccionLabel, tiposInteraccion } from '@/lib/conocimiento';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { hoyMx } from '@/lib/cuentas';

export type InterEdit = { id: string; folio: number; fecha: string; tipo: string; que_paso: string | null };
export type CompEdit = { id: string; folio: number; descripcion: string; responsable_id: string; fecha_limite: string };
const diaMx = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date(iso));
const claves = ['interacciones', 'compromisos', 'conocimiento', 'razones', 'cuenta', 'cuentas', 'persona'];

function useGuardar<T>(fn: (a: { data: T }) => Promise<unknown>, ok: string, onClose: () => void) {
 const client = useQueryClient(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
 async function run(data: T) { setBusy(true); setError(''); try { await fn({ data }); await Promise.all(claves.map(k => client.invalidateQueries({ queryKey: [k] }))); toast.success(ok); onClose(); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); } }
 return { error, setError, busy, run };
}

export function EditarInteraccion({ i, onClose }: { i: InterEdit | null; onClose: () => void }) {
 return <Dialog open={Boolean(i)} onOpenChange={o => { if (!o) onClose(); }}><DialogContent>{i && <FormInter key={i.id} i={i} onClose={onClose} />}</DialogContent></Dialog>;
}
function FormInter({ i, onClose }: { i: InterEdit; onClose: () => void }) {
 const [fecha, setFecha] = useState(diaMx(i.fecha)); const [tipo, setTipo] = useState(i.tipo); const [quePaso, setQuePaso] = useState(i.que_paso ?? '');
 const g = useGuardar(useServerFn(editarInteraccion), 'Interacción actualizada.', onClose);
 function submit(e: FormEvent) { e.preventDefault(); const p = editarInteraccionSchema.safeParse({ id: i.id, fecha, tipo, que_paso: quePaso }); if (!p.success) { g.setError(p.error.issues[0]?.message ?? 'Revisa los datos.'); return; } void g.run(p.data); }
 return <>
  <DialogHeader><DialogTitle>Editar interacción <span className="folio">I-{i.folio}</span></DialogTitle><DialogDescription>Corrige la fecha, el tipo o lo que pasó.</DialogDescription></DialogHeader>
  <form className="dialog-form" onSubmit={submit} noValidate>
   <label><span className="mini-label">Fecha *</span><input type="date" value={fecha} max={hoyMx()} onChange={e => setFecha(e.target.value)} /></label>
   <label><span className="mini-label">Tipo</span><select value={tipo} onChange={e => setTipo(e.target.value)}>{tiposInteraccion.map(t => <option key={t} value={t}>{interaccionLabel[t]}</option>)}</select></label>
   <label><span className="mini-label">Qué pasó</span><textarea rows={5} value={quePaso} onChange={e => setQuePaso(e.target.value)} /></label>
   {g.error && <p className="form-error">{g.error}</p>}
   <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={g.busy}>{g.busy ? 'Guardando…' : 'Guardar cambios'}</Button></div>
  </form>
 </>;
}

export function EditarCompromiso({ c, onClose }: { c: CompEdit | null; onClose: () => void }) {
 return <Dialog open={Boolean(c)} onOpenChange={o => { if (!o) onClose(); }}><DialogContent>{c && <FormComp key={c.id} c={c} onClose={onClose} />}</DialogContent></Dialog>;
}
function FormComp({ c, onClose }: { c: CompEdit; onClose: () => void }) {
 const { data: cat } = useSuspenseQuery(catalogosQuery); const usuarios = cat.usuarios.filter(u => u.activo || u.id === c.responsable_id);
 const [descripcion, setDescripcion] = useState(c.descripcion); const [resp, setResp] = useState(c.responsable_id); const [fecha, setFecha] = useState(c.fecha_limite);
 const g = useGuardar(useServerFn(editarCompromiso), 'Compromiso actualizado.', onClose);
 function submit(e: FormEvent) { e.preventDefault(); const p = editarCompromisoSchema.safeParse({ id: c.id, descripcion, responsable_id: resp, fecha_limite: fecha }); if (!p.success) { g.setError(p.error.issues[0]?.message ?? 'Revisa los datos.'); return; } void g.run(p.data); }
 return <>
  <DialogHeader><DialogTitle>Editar compromiso <span className="folio">C-{c.folio}</span></DialogTitle><DialogDescription>Cambia qué se acordó, el responsable o la fecha límite.</DialogDescription></DialogHeader>
  <form className="dialog-form" onSubmit={submit} noValidate>
   <label><span className="mini-label">Qué se acordó *</span><input value={descripcion} onChange={e => setDescripcion(e.target.value)} /></label>
   <label><span className="mini-label">Responsable *</span><select value={resp} onChange={e => setResp(e.target.value)}>{usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></label>
   <label><span className="mini-label">Fecha límite *</span><input type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></label>
   {g.error && <p className="form-error">{g.error}</p>}
   <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={g.busy}>{g.busy ? 'Guardando…' : 'Guardar cambios'}</Button></div>
  </form>
 </>;
}

export function CumplirCompromiso({ c, onClose }: { c: Pick<CompEdit, 'id' | 'folio'> | null; onClose: () => void }) {
 return <Dialog open={Boolean(c)} onOpenChange={o => { if (!o) onClose(); }}><DialogContent>{c && <FormCumplir key={c.id} c={c} onClose={onClose} />}</DialogContent></Dialog>;
}
function FormCumplir({ c, onClose }: { c: Pick<CompEdit, 'id' | 'folio'>; onClose: () => void }) {
 const [evidencia, setEvidencia] = useState('');
 const g = useGuardar(useServerFn(cumplirCompromiso), 'Compromiso cumplido con evidencia.', onClose);
 function submit(e: FormEvent) {
  e.preventDefault();
  const p = cumplirCompromisoSchema.safeParse({ id: c.id, evidencia });
  if (!p.success) { g.setError(p.error.issues[0]?.message ?? 'Describe la evidencia.'); return; }
  void g.run(p.data);
 }
 return <>
  <DialogHeader><DialogTitle>Cumplir compromiso <span className="folio">C-{c.folio}</span></DialogTitle><DialogDescription>Registra qué ocurrió para darlo por cumplido. La evidencia quedará guardada y no podrá modificarse.</DialogDescription></DialogHeader>
  <form className="dialog-form" onSubmit={submit} noValidate>
   <label htmlFor="evidencia-cumplimiento"><span className="mini-label">Evidencia del cumplimiento *</span><textarea id="evidencia-cumplimiento" rows={5} maxLength={2000} value={evidencia} onChange={e => setEvidencia(e.target.value)} placeholder="Ej. Propuesta enviada y aceptada por correo el 22/12/2026." /></label>
   <p className="field-help">Describe el entregable, acuerdo o comprobante, entre 5 y 2000 caracteres.</p>
   {g.error && <p role="alert" className="form-error">{g.error}</p>}
   <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={g.busy || evidencia.trim().length < 5}>{g.busy ? 'Guardando…' : 'Confirmar cumplimiento'}</Button></div>
  </form>
 </>;
}

export function RegistrarCompromiso({ open, cuentaId, cuentas, personaId, onClose }: { open: boolean; cuentaId?: string; cuentas?: { id: string; nombre: string }[]; personaId?: string; onClose: () => void }) {
 return <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}><DialogContent>{open && <FormNuevo cuentaId={cuentaId} cuentas={cuentas} personaId={personaId} onClose={onClose} />}</DialogContent></Dialog>;
}
function FormNuevo({ cuentaId, cuentas, personaId, onClose }: { cuentaId?: string | undefined; cuentas?: { id: string; nombre: string }[] | undefined; personaId?: string | undefined; onClose: () => void }) {
 const { data: cat } = useSuspenseQuery(catalogosQuery); const usuarios = cat.usuarios.filter(u => u.activo);
 const [cuenta, setCuenta] = useState(cuentaId ?? ''); const [descripcion, setDescripcion] = useState(''); const [resp, setResp] = useState(usuarios[0]?.id ?? ''); const [fecha, setFecha] = useState('');
 const g = useGuardar(useServerFn(crearCompromiso), 'Compromiso registrado.', onClose);
 function submit(e: FormEvent) { e.preventDefault(); const p = crearCompromisoSchema.safeParse({ cuenta_id: cuenta, descripcion, responsable_id: resp, fecha_limite: fecha, persona_id: personaId ?? null }); if (!p.success) { g.setError(p.error.issues[0]?.message ?? 'Revisa los datos.'); return; } if (p.data.fecha_limite < hoyMx()) { g.setError('La fecha límite no puede ser pasada.'); return; } void g.run(p.data); }
 return <>
  <DialogHeader><DialogTitle>Registrar compromiso</DialogTitle><DialogDescription>{personaId ? 'Un acuerdo vinculado a esta persona, con responsable y fecha límite.' : 'Un acuerdo con el cliente, con responsable y fecha límite.'}</DialogDescription></DialogHeader>
  <form className="dialog-form" onSubmit={submit} noValidate>
   {!cuentaId && <label><span className="mini-label">Cuenta *</span><select value={cuenta} onChange={e => setCuenta(e.target.value)}><option value="">Elige una cuenta</option>{(cuentas ?? []).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>}
   <label><span className="mini-label">Qué se acordó *</span><input value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Ej. Enviar propuesta" /></label>
   <label><span className="mini-label">Responsable *</span><select value={resp} onChange={e => setResp(e.target.value)}>{usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></label>
   <label><span className="mini-label">Fecha límite *</span><input type="date" min={hoyMx()} value={fecha} onChange={e => setFecha(e.target.value)} /></label>
   {g.error && <p role="alert" className="form-error">{g.error}</p>}
   <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={g.busy}>{g.busy ? 'Guardando…' : 'Registrar compromiso'}</Button></div>
  </form>
 </>;
}
