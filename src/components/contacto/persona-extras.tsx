import { useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { MessageSquarePlus, StickyNote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { identityQuery } from '@/lib/contacto.queries';
import { InteraccionDialog } from './interaccion-dialog';
import { NotaRapidaDialog } from './notas';
import { AdjuntosPanel } from './adjuntos-panel';

export function PersonaExtras({ personaId, cuentaId, nombre, puede }: { personaId: string; cuentaId: string; nombre: string; puede: boolean }) {
 const { data: identity } = useSuspenseQuery(identityQuery); const [inter, setInter] = useState(false); const [nota, setNota] = useState(false);
 const analista = identity.roles.includes('analista');
 return <>
  <section className="form-section"><div><h2>Conocimiento</h2><p>Registra lo que pasó con {nombre.split(' ')[0]} o guarda algo que vale la pena recordar.</p></div><div className="form-fields">
   <div className="flex gap-2 flex-wrap">{puede && <Button onClick={() => setInter(true)}><MessageSquarePlus />Registrar interacción</Button>}{(puede || analista) && <Button variant="outline" onClick={() => setNota(true)}><StickyNote />Nota rápida</Button>}</div>
  </div></section>
  <section className="form-section"><div><h2>Adjuntos</h2><p>Archivos, enlaces y notas de voz sobre esta persona.</p></div><div className="form-fields"><AdjuntosPanel tipo="personas" id={personaId} org={identity.profile.organizacion_id} carpeta={cuentaId} puedeAgregar={puede || analista} /></div></section>
  <InteraccionDialog inicial={inter ? { cuentaId, personaId } : null} onClose={() => setInter(false)} />
  <NotaRapidaDialog open={nota} onClose={() => setNota(false)} cuentaId={cuentaId} personaId={personaId} nombre={nombre} />
 </>;
}
