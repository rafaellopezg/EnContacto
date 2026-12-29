import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { initials } from '@/lib/contacto';
import { labels } from '@/lib/cuentas';
import { ordenar, type Orden } from '@/lib/pantallas';
import { Th } from './orden';

export type PersonaTabla = { id: string; nombre: string; area: string | null; puesto: string | null; rol_compra: string | null; influencia: string | null; postura: string | null; estado: string; foto_url: string | null };
type RelacionTabla = { id: string; persona_id: string; nombre: string | null; perfil_id: string | null; fuerza: number | null };

export function PersonasTabla({ personas, relaciones, usuarios, titulo, vacio }: { personas: PersonaTabla[]; relaciones: RelacionTabla[]; usuarios: { id: string; nombre: string }[]; titulo: string; vacio: string }) {
 const [ordenPersonas, setOrdenPersonas] = useState<Orden>(null);
 const user = new Map(usuarios.map(u => [u.id, u.nombre]));
 const personasOrdenadas = ordenar(personas, ordenPersonas, (p, col) => {
  if (col === 'conoce') return relaciones.filter(r => r.persona_id === p.id).map(r => r.nombre ?? (r.perfil_id ? user.get(r.perfil_id) : undefined) ?? '—').join(' · ') || 'Nadie todavía';
  if (col === 'nombre' || col === 'puesto' || col === 'area') return p[col] || '—';
  if (col === 'rol_compra' || col === 'influencia' || col === 'postura' || col === 'estado') return labels[p[col] ?? ''] ?? p[col] ?? '—';
  return null;
 });
 return (
   <div className="table-wrap"><table className="user-table" aria-label={titulo}><thead><tr>{[['nombre', 'Nombre'], ['area', 'Área'], ['puesto', 'Puesto'], ['rol_compra', 'Rol en la relación'], ['influencia', 'Influencia'], ['postura', 'Postura'], ['conoce', 'Quién la conoce'], ['estado', 'Estado']].map(([col, label]) => <Th key={col} col={col!} label={label!} orden={ordenPersonas} setOrden={setOrdenPersonas} />)}</tr></thead><tbody>{personasOrdenadas.map(p => <tr key={p.id}>
    <td><Link to="/personas/$personaId" params={{ personaId: p.id }} className="table-link inline-flex items-center gap-3">{p.foto_url ? <img src={p.foto_url} alt="" className="avatar object-cover shrink-0" loading="lazy" /> : <span className="avatar shrink-0">{initials(p.nombre)}</span>}{p.nombre}</Link></td>
    <td>{p.area || '—'}</td><td>{p.puesto || '—'}</td><td>{p.rol_compra ? labels[p.rol_compra] : '—'}</td><td>{p.influencia ? labels[p.influencia] : '—'}</td><td><span className={`posture ${p.postura ?? ''}`}>{p.postura ? labels[p.postura] : '—'}</span></td>
    <td className="whitespace-normal"><div className="flex flex-col gap-1">{relaciones.filter(r => r.persona_id === p.id).length ? relaciones.filter(r => r.persona_id === p.id).map(r => <span key={r.id}>{r.nombre ?? (r.perfil_id ? user.get(r.perfil_id) : undefined) ?? '—'} <small className="text-muted-foreground">· fuerza {r.fuerza} de 5</small></span>) : <span className="text-muted-foreground">Nadie todavía</span>}</div></td>
    <td>{labels[p.estado] ?? p.estado}</td>
   </tr>)}{personas.length === 0 && <tr><td colSpan={8} className="text-center text-muted-foreground">{vacio}</td></tr>}</tbody></table></div>
 );
}
