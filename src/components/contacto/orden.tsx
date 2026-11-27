import { useMatches } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { pantallas, siguienteOrden, type Orden } from '@/lib/pantallas';
export function Th({ col, label, orden, setOrden }: { col: string; label: string; orden: Orden; setOrden: (o: Orden) => void }) {
 const activo = orden?.col === col; const Icon = !activo ? ArrowUpDown : orden.dir === 'asc' ? ArrowUp : ArrowDown;
 return <th aria-sort={activo ? (orden.dir === 'asc' ? 'ascending' : 'descending') : 'none'}><button type="button" className="inline-flex items-center gap-1 font-[inherit]" onClick={() => setOrden(siguienteOrden(orden, col))}>{label}<Icon size={12} className={activo ? '' : 'opacity-40'} /></button></th>;
}
export function NumeroPantalla({ className = '' }: { className?: string }) {
 const matches = useMatches(); const id = pantallas[matches[matches.length - 1]?.routeId ?? ''];
 return id ? <span className={`text-xs text-muted-foreground tabular-nums ${className}`} title="Número de pantalla">{id}</span> : null;
}
