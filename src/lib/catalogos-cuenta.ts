type Registro = { id: string; archivado: boolean; clave?: string | null };

/** Un valor archivado se conserva solo en la cuenta que ya lo usa. */
export function opcionesCatalogo<T extends Registro>(registros: T[], seleccionado: string | null | undefined): T[] {
 return registros.filter(r => !r.archivado || r.id === seleccionado);
}

export function relacionPredeterminada(registros: Registro[]): string {
 return registros.find(r => r.clave === 'cliente' && !r.archivado)?.id ?? '';
}