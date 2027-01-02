import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UsersRound, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { z } from 'zod';

export function PasswordField({ id, label, value, onChange, autoComplete = 'current-password' }: { id: string; label: string; value: string; onChange: (value: string) => void; autoComplete?: string }) {
 const [visible, setVisible] = useState(false);
 return <div><label htmlFor={id}>{label}</label><div className="password-wrap"><input id={id} type={visible ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} required minLength={8} maxLength={128} placeholder="Escribe tu contraseña" /><Button className="eye" variant="ghost" size="icon" type="button" title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</Button></div></div>;
}
export function AuthFrame({ children, nota = 'Un espacio seguro para tus relaciones' }: { children: ReactNode; nota?: string | null }) {
 return <div className="auth-page"><header className="auth-top"><Link to="/" className="wordmark">En Contexto</Link>{nota && <div className="auth-top-note"><ShieldCheck size={15} /> {nota}</div>}</header><main className="auth-center"><div className="auth-panel">{children}</div></main><div className="auth-slogan">Conoce tus cuentas clave</div><footer className="auth-footer"><span>© {new Date().getFullYear()} En Contexto</span><Link to="/privacidad">Aviso de privacidad</Link></footer></div>;
}
export function AuthPage() {
 const navigate = useNavigate();
 const [mode, setMode] = useState<'login' | 'forgot' | 'sent'>('login');
 const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
 useEffect(() => { void supabase.auth.getUser().then(async ({ data }) => {
  if (!data.user) return;
  const { data: profile } = await supabase.from('profiles').select('activo,password_definida').eq('id', data.user.id).maybeSingle();
  if (profile?.activo) void navigate({ to: profile.password_definida ? '/inicio' : '/invitacion', replace: true });
 }); }, [navigate]);
 async function submit(e: FormEvent) {
  e.preventDefault(); setError('');
  if (!z.email().safeParse(email).success) { setError('Escribe un correo válido.'); return; }
  setBusy(true);
  try {
   if (mode === 'forgot') {
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    if (resetError) throw new Error('No pudimos enviar el correo. Inténtalo nuevamente.');
    setMode('sent');
   } else {
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError || !data.user) throw new Error('Correo o contraseña incorrectos. Revisa tus datos.');
    const { data: profile } = await supabase.from('profiles').select('activo,password_definida').eq('id', data.user.id).maybeSingle();
    if (!profile?.activo) { await supabase.auth.signOut(); throw new Error('Tu acceso está inactivo. Contacta a tu administrador.'); }
    await navigate({ to: profile.password_definida ? '/inicio' : '/invitacion', replace: true });
   }
  } catch (err) { setError(err instanceof Error ? err.message : 'No fue posible continuar.'); } finally { setBusy(false); }
 }
 return <AuthFrame nota={null}><div className="auth-symbol">{mode === 'login' ? <UsersRound size={24} strokeWidth={1.5} /> : <Mail size={23} strokeWidth={1.5} />}</div><h1>{mode === 'login' ? 'Qué gusto verte de nuevo' : mode === 'forgot' ? 'Recupera tu acceso' : 'Revisa tu correo'}</h1><p className="subtitle">{mode === 'login' ? 'Ingresa con tu correo y contraseña.' : mode === 'forgot' ? 'Te enviaremos un enlace para definir una nueva contraseña.' : `Si ${email} tiene acceso a En Contexto, recibirá un enlace para restablecer su contraseña.`}</p>{mode !== 'sent' && <form onSubmit={submit}><div><label htmlFor="email">Correo electrónico</label><input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="nombre@empresa.com" required maxLength={254} /></div>{mode === 'login' && <><PasswordField id="password" label="Contraseña" value={password} onChange={setPassword} /><div className="flex justify-end -mt-2"><Button type="button" variant="ghost" className="h-auto p-0 text-xs text-muted-foreground" onClick={() => { setMode('forgot'); setError(''); }}>¿Olvidaste tu contraseña?</Button></div></>}{error && <p className="form-error" role="alert">{error}</p>}<Button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Un momento…' : mode === 'login' ? 'Iniciar sesión' : 'Enviar enlace'}<ArrowRight size={17} /></Button></form>}{mode !== 'login' && <Button className="mt-6 px-0 text-xs text-muted-foreground" variant="ghost" onClick={() => { setMode('login'); setError(''); }}><ArrowLeft /> Volver a iniciar sesión</Button>}<div className="auth-divider" /><div className="invitation-note"><LockKeyhole size={15} className="shrink-0 mt-1" /><span>El acceso es por invitación.<br />Si aún no tienes acceso, contacta al administrador de tu organización.</span></div></AuthFrame>;
}
export function SetPasswordPage({ invitation = false }: { invitation?: boolean }) {
 const navigate = useNavigate(); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [valid, setValid] = useState<boolean | null>(null);
 useEffect(() => {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const isRecovery = hash.get('type') === 'recovery' || sessionStorage.getItem('contacto-recovery') === 'true';
  const isInvite = hash.get('type') === 'invite';
  void supabase.auth.getUser().then(async ({ data }) => {
   if (!data.user) { setValid(false); return; }
   const { data: profile } = await supabase.from('profiles').select('password_definida,activo').eq('id', data.user.id).maybeSingle();
   setValid(Boolean(profile?.activo && (invitation ? (isInvite || !profile.password_definida) : isRecovery)));
  });
 }, [invitation]);
 async function submit(e: FormEvent) {
  e.preventDefault(); setError('');
  if (password.length < 8) { setError('Usa al menos 8 caracteres.'); return; }
  if (password !== confirm) { setError('Las contraseñas no coinciden.'); return; }
  setBusy(true);
  const { error: updateError } = await supabase.auth.updateUser({ password });
  if (updateError) { setError('No se pudo guardar la contraseña. Usa una contraseña más segura o solicita un nuevo enlace.'); setBusy(false); return; }
  const { error: confirmationError } = await supabase.rpc('confirmar_password');
  if (confirmationError) { setError('No se pudo confirmar el acceso. Contacta a tu administrador.'); setBusy(false); return; }
  sessionStorage.removeItem('contacto-recovery');
  await navigate({ to: '/inicio', replace: true });
 }
 return <AuthFrame><div className="auth-symbol"><LockKeyhole size={24} /></div><h1>{invitation ? 'Bienvenido a En Contexto' : 'Una nueva contraseña'}</h1><p className="subtitle">{invitation ? 'Define tu contraseña para entrar al espacio de tu organización.' : 'Elige una contraseña segura para recuperar tu acceso.'}</p>{valid === null ? <p className="text-muted-foreground">Validando tu enlace…</p> : !valid ? <><p className="form-error">Este enlace no es válido o ya venció. {invitation ? 'Solicita una nueva invitación a tu administrador.' : 'Solicita otro correo de recuperación.'}</p><Button asChild variant="outline" className="mt-5"><Link to="/auth">Volver al inicio de sesión</Link></Button></> : <form onSubmit={submit}><PasswordField id="new-password" label="Nueva contraseña" value={password} onChange={setPassword} autoComplete="new-password" /><PasswordField id="confirm-password" label="Confirmar contraseña" value={confirm} onChange={setConfirm} autoComplete="new-password" /><p className="field-help">Al menos 8 caracteres.</p>{error && <p className="form-error" role="alert">{error}</p>}<Button className="auth-submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar y entrar'}<ArrowRight /></Button></form>}</AuthFrame>;
}
