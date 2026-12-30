import { z } from 'zod';
import type { Orden } from './pantallas';

export const catalogosAdmin = ['industrias', 'giros', 'grupos', 'zonas', 'estados_mx', 'lineas_producto', 'razones', 'preguntas', 'preguntas_proveedor', 'preguntas_persona', 'relaciones_cuenta', 'etapas_relacion'] as const;
export const catalogosGenerales = ['industrias', 'giros', 'zonas', 'estados_mx', 'lineas_producto', 'razones', 'preguntas', 'preguntas_proveedor', 'preguntas_persona', 'relaciones_cuenta', 'etapas_relacion'] as const;
export const catalogoLabels: Record<typeof catalogosAdmin[number], string> = { industrias: 'Industrias', giros: 'Giros', grupos: 'Grupos empresariales', zonas: 'Zonas', estados_mx: 'Estados', lineas_producto: 'Líneas de producto', razones: 'Razones de compra / no compra', preguntas: 'Cuestionario de cuentas', preguntas_proveedor: 'Cuestionario de proveedores', preguntas_persona: 'Cuestionario de personas', relaciones_cuenta: 'Relaciones', etapas_relacion: 'Etapas de la relación' };
export const catalogoSchema = z.object({ catalogo: z.enum(catalogosAdmin), id: z.guid().nullable(), nombre: z.string().trim().min(2).max(500), archivado: z.boolean(), industria_id: z.guid().nullable(), aplica_a: z.enum(['compra', 'no_compra']).nullable(), orden: z.number().int().min(0) }).refine(d => d.catalogo !== 'giros' || Boolean(d.industria_id), 'Selecciona una industria').refine(d => d.catalogo !== 'razones' || Boolean(d.aplica_a), 'Selecciona a qué aplica la razón');
export type CatalogoInput = z.infer<typeof catalogoSchema>;

// ============= Registro de aperturas (P-64) =============
export const aperturasOrdenCols = ['fecha', 'usuario', 'tipo', 'nombre'] as const;
export type AperturaOrdenCol = typeof aperturasOrdenCols[number];
export type AperturaOrden = { col: AperturaOrdenCol; dir: 'asc' | 'desc' };
export type AperturaTipo = '' | 'cuentas' | 'personas' | 'notas';
export type AperturaFiltro = { pagina: number; usuario: string; tipo: AperturaTipo; desde: string; hasta: string; buscar: string; orden: Orden | null; exportar?: boolean };
export const aperturasFiltros: AperturaFiltro = { pagina: 0, usuario: '', tipo: '', desde: '', hasta: '', buscar: '', orden: null };
export const aperturaFiltroSchema = z.object({ pagina: z.number().int().min(0), usuario: z.string(), tipo: z.enum(['', 'cuentas', 'personas', 'notas']), desde: z.string(), hasta: z.string(), buscar: z.string(), exportar: z.boolean().default(false), orden: z.object({ col: z.enum(aperturasOrdenCols), dir: z.enum(['asc', 'desc']) }).nullable().default(null) });
export const tipoFichaLabel: Record<'cuentas' | 'personas' | 'notas', string> = { cuentas: 'Cuenta', personas: 'Persona', notas: 'Nota' };

export type AperturaCsv = { fecha: string; usuario: string; tipo: string; nombre: string };
const APERTURAS_CABECERA = ['Fecha y hora', 'Usuario', 'Tipo de ficha', 'Nombre de la ficha'];
const celda = (v: string) => {
 const texto = v ?? '';
 const seguro = /^[\s\u0000-\u001f]*[=+@-]/.test(texto) || /^[\t\r\n]/.test(texto) ? `'${texto}` : texto;
 return `"${seguro.replace(/"/g, '""')}"`;
};

// CSV con BOM (Excel lee los acentos) y saltos de línea CRLF.
export function csvAperturas(filas: AperturaCsv[]): string {
  const lineas = [APERTURAS_CABECERA.map(celda).join(','), ...filas.map(f => [f.fecha, f.usuario, f.tipo, f.nombre].map(celda).join(','))];
  return `\uFEFF${lineas.join('\r\n')}\r\n`;
}
