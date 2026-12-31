import { Suspense, useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { preparacionesQuery, preparacionQuery } from '@/lib/ia.queries';
import { fechaPreparacion } from '@/lib/preparaciones';

export function PreparacionesTab({ cuentaId }: { cuentaId: string }) {
 const [pagina, setPagina] = useState(0);
 const [id, setId] = useState<string | null>(null);
 const { data } = useSuspenseQuery(preparacionesQuery(cuentaId, pagina));
 return <section aria-label="Historial de preparaciones de visita">
  <p className="text-sm text-muted-foreground mb-4">Preparaciones guardadas, de más reciente a más antigua. Fecha y hora de Ciudad de México. Consultarlas no consume IA.</p>
  <div className="table-wrap"><table className="user-table"><thead><tr><th>Fecha</th><th>Hora</th><th>Guardada por</th><th>Contenido</th></tr></thead><tbody>
   {data.map(r => { const fecha = fechaPreparacion(r.guardado_en); return <tr key={r.id}><td>{fecha.fecha}</td><td>{fecha.hora}</td><td>{r.usuario_nombre}</td><td><Button variant="outline" onClick={() => setId(r.id)} aria-label={`Ver preparación del ${fecha.fecha} a las ${fecha.hora}`}>Ver preparación</Button></td></tr>; })}
   {!data.length && <tr><td colSpan={4} className="text-center text-muted-foreground">No hay preparaciones guardadas.</td></tr>}
  </tbody></table></div>
  <div className="flex items-center justify-end gap-3 mt-4"><Button variant="outline" disabled={!pagina} onClick={() => setPagina(p => p - 1)}>Anterior</Button><span>Página {pagina + 1}</span><Button variant="outline" disabled={data.length < 20} onClick={() => setPagina(p => p + 1)}>Siguiente</Button></div>
  <Dialog open={Boolean(id)} onOpenChange={o => { if (!o) setId(null); }}><DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Preparación de visita guardada</DialogTitle><DialogDescription>Documento de consulta. Revisa los hechos antes de usarlo.</DialogDescription></DialogHeader>{id && <Suspense fallback={<p>Cargando preparación…</p>}><PreparacionContenido cuentaId={cuentaId} id={id}/></Suspense>}<div className="flex justify-end"><Button variant="outline" onClick={() => setId(null)}>Cerrar</Button></div></DialogContent></Dialog>
 </section>;
}
function PreparacionContenido({ cuentaId, id }: { cuentaId: string; id: string }) {
 const { data } = useSuspenseQuery(preparacionQuery(cuentaId, id));
 if (!data) return <p role="alert">La preparación no está disponible o no tienes permiso para verla.</p>;
 const fecha = fechaPreparacion(data.guardado_en);
 return <><p className="text-sm text-muted-foreground">{fecha.fecha} · {fecha.hora} · {data.usuario_nombre}</p><div aria-label="Contenido de preparación guardada" className="text-sm leading-relaxed break-words [&_h2]:font-semibold [&_h2]:mt-5 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"><ReactMarkdown skipHtml allowedElements={['h2','h3','p','strong','em','ul','ol','li','br']} unwrapDisallowed>{data.contenido}</ReactMarkdown></div></>;
}