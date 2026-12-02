import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
export const Route = createFileRoute('/api/public/jobs/resumen-diario')({
 server: { handlers: { POST: async ({ request }) => {
  const authFailure = await authenticateCronRequest(request); if (authFailure) return authFailure;
  const body = z.object({ kind: z.literal('daily') }).safeParse(await request.json().catch(()=>null));
  if (!body.success) return Response.json({error:'Solicitud inválida'},{status:400});
  const apiKey = process.env['RESEND_API_KEY']; const from = process.env['RESEND_FROM'];
  if (!apiKey || !from) return Response.json({error:'Falta configurar Resend o el remitente.'},{status:503});
  const { supabaseAdmin: sb } = await import('@/integrations/supabase/client.server');
  const { cargarRazones } = await import('@/lib/razones.server');
  const { nuevasParaResumen } = await import('@/lib/tablero');
  const { enviarResumen } = await import('@/lib/resend.server');
  const { hoyMx } = await import('@/lib/cuentas');
  const hoy = hoyMx();
  const { data: organizaciones, error: organizationError } = await sb.from('organizaciones').select('id').eq('estado','activa').eq('archivado',false).or(`fecha_fin_prueba.is.null,fecha_fin_prueba.gte.${hoy}`);
  if (organizationError) return Response.json({error:'No se pudieron comprobar las organizaciones activas.'},{status:500});
  const organizacionesActivas = organizaciones.map(o => o.id);
  if (!organizacionesActivas.length) return Response.json({enviados:0});
  const { data: roles, error: roleError } = await sb.from('usuario_roles').select('perfil_id').eq('rol','ejecutivo').eq('archivado',false);
  if (roleError) return Response.json({error:'No se pudieron cargar los destinatarios.'},{status:500});
  const ids = [...new Set(roles.map(r=>r.perfil_id))];
  if (!ids.length) return Response.json({enviados:0});
  const { data: perfiles, error: profileError } = await sb.from('profiles').select('id,nombre,correo,organizacion_id').in('id',ids).in('organizacion_id',organizacionesActivas).eq('activo',true).eq('archivado',false).eq('recibe_resumen_diario',true);
  if (profileError) return Response.json({error:'No se pudieron cargar los destinatarios.'},{status:500});
  const resultados = await Promise.all(perfiles.map(async p => {
   try {
    const { data: logs, error: logError } = await sb.from('envios_resumen').select('claves,fecha').eq('perfil_id',p.id).eq('organizacion_id',p.organizacion_id);
    if (logError) throw new Error('No se pudo leer el historial del resumen.');
    if (logs.some(l=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City'}).format(new Date(l.fecha))===hoy)) return { enviado:false };
    const { razones } = await cargarRazones(sb,p.id);
    const nuevas = nuevasParaResumen(razones,logs.flatMap(l=>l.claves),true);
    if (!nuevas.length) return {enviado:false};
    await enviarResumen({ correo: p.correo, nombre: p.nombre, razones: nuevas, origen: new URL(request.url).origin, idempotencia: `contacto-resumen-${p.id}-${hoy}` });
    const { error: saveError } = await sb.from('envios_resumen').insert({organizacion_id:p.organizacion_id,perfil_id:p.id,razones:nuevas.length,claves:nuevas.map(r=>r.clave)});
    if (saveError) throw new Error('Correo aceptado, pero no se pudo registrar el envío.');
    return {enviado:true};
   } catch(e) { return {enviado:false,error:e instanceof Error?e.message:'No se pudo enviar.'}; }
  }));
  const errores=resultados.flatMap(r=>'error' in r&&r.error?[r.error]:[]);
  return Response.json({enviados:resultados.filter(r=>r.enviado).length,errores},{status:errores.length?502:200});
 } } },
});
