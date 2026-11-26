import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { usoNotasQuery } from '@/lib/conocimiento.queries';
import { catalogosQuery } from '@/lib/cuentas.queries';
import { formatDate } from '@/lib/contacto';
import { tipoNotaLabel } from '@/lib/conocimiento';

export function UsoNotasPage() {
 const { data } = useSuspenseQuery(usoNotasQuery); const { data: cat } = useSuspenseQuery(catalogosQuery);
 const usuario = new Map(cat.usuarios.map(u => [u.id, u.nombre])); const nota = new Map(data.notas.map(n => [n.id, n])); const persona = new Map(data.personas.map(p => [p.id, p.nombre]));
 const pct = data.total ? Math.round((data.usadas / data.total) * 100) : 0;
 return <>
  <div className="page-heading"><div><div className="section-eyebrow"><Link to="/notas">Notas</Link></div><h1>Uso de notas</h1><p>Qué notas se usaron o descartaron, por quién y con qué persona.</p></div></div>
  <div className="stat-row"><div className="info"><span>Notas usadas</span><strong>{pct}%</strong><small>{data.usadas} de {data.total} notas activas se usaron al menos una vez</small></div><div className="info"><span>Usos registrados</span><strong>{data.usos.filter(u => u.accion === 'usada').length}</strong></div><div className="info"><span>Descartes</span><strong>{data.usos.filter(u => u.accion === 'descartada').length}</strong></div></div>
  {data.usos.length === 0 ? <div className="empty-state"><h2>Aún no hay usos</h2><p>Cuando un ejecutivo use o descarte una nota desde su Inicio, aparecerá aquí.</p></div> :
  <div className="table-wrap"><table className="user-table"><thead><tr><th>Fecha</th><th>Nota</th><th>Acción</th><th>Quién</th><th>Con quién</th></tr></thead><tbody>{data.usos.map(u => { const n = nota.get(u.nota_id); return <tr key={u.id}><td>{formatDate(u.fecha)}</td><td className="whitespace-normal"><strong className="font-medium">{n?.titulo ?? 'Nota archivada'}</strong>{n && <small className="block text-muted-foreground">{tipoNotaLabel[n.tipo]}</small>}</td><td><span className={`use-tag ${u.accion}`}>{u.accion === 'usada' ? 'Usada' : 'Descartada'}</span></td><td>{usuario.get(u.perfil_id) ?? '—'}</td><td>{u.persona_id ? persona.get(u.persona_id) ?? '—' : '—'}</td></tr>; })}</tbody></table></div>}
 </>;
}
