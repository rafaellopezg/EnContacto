import { useEffect, useRef } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { registrarApertura } from '@/lib/administracion.functions';

// Each mounted detail gets its own event; StrictMode retries use the same ID.
export function useApertura(tipo: 'cuentas' | 'personas' | 'notas', id: string, disponible = true) {
 const registrar = useServerFn(registrarApertura);
 const evento = useRef<{ id: string; evento: string } | null>(null);
 useEffect(() => {
  if (!disponible) return;
  if (evento.current?.id !== id) evento.current = { id, evento: crypto.randomUUID() };
  const actual = evento.current;
  if (!actual) return;
  void registrar({ data: { tipo, id, evento: actual.evento } }).catch(() => toast.error('No se pudo registrar la apertura de la ficha.'));
 }, [tipo, id, disponible, registrar]);
}