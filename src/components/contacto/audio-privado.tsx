import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** Descarga el audio con la sesión y permisos vigentes; nunca expone un enlace reutilizable. */
export function AudioPrivado({ ruta }: { ruta: string }) {
 const [url, setUrl] = useState<string | null>(null);
 const [error, setError] = useState('');
 useEffect(() => {
  let activo = true;
  let local: string | null = null;
  setUrl(null);
  setError('');
  void supabase.storage.from('adjuntos').download(ruta).then(({ data, error: fallo }) => {
   if (!activo) return;
   if (fallo || !data) { setError('No tienes acceso a este audio o ya no está disponible.'); return; }
   local = URL.createObjectURL(data);
   setUrl(local);
  });
  return () => { activo = false; if (local) URL.revokeObjectURL(local); };
 }, [ruta]);
 if (error) return <p role="alert" className="form-error">{error}</p>;
 if (!url) return <p className="field-help">Cargando audio…</p>;
 return <audio controls src={url} className="h-8 mt-2" />;
}
