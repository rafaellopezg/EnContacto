import { diasEntre } from './conocimiento';
export type SaludInput = { respaldo: boolean; diasSinInteraccion: number | null; umbral: number; riesgo: boolean; decisorSalioSinReemplazo: boolean; vencidos: boolean; conocimientoReciente: boolean; personasConRelacion: number; diasDesdeAlta?: number };
export function saludEsperada(i: SaludInput) {
  if (i.diasDesdeAlta != null && i.diasDesdeAlta >= 0 && i.diasDesdeAlta < 30) return 'amarillo';
 const rojo = !i.respaldo || i.diasSinInteraccion === null || i.diasSinInteraccion > 2 * i.umbral || i.riesgo || i.decisorSalioSinReemplazo;
 const amarillo = (i.diasSinInteraccion !== null && i.diasSinInteraccion > i.umbral) || i.vencidos || !i.conocimientoReciente || i.personasConRelacion < 2;
 return rojo ? 'rojo' : amarillo ? 'amarillo' : 'verde';
}
export function nuevasParaResumen<T extends { clave: string }>(razones: T[], clavesEnviadas: readonly string[], habilitado: boolean) {
 const previas = new Set(clavesEnviadas); return habilitado ? razones.filter(r => !previas.has(r.clave)) : [];
}
export function sinContacto(fecha: string | null, hoy: string, umbral: number) { return !fecha || diasEntre(fecha, hoy) > umbral; }
export const saludLabel: Record<string, string> = { verde: 'Verde', amarillo: 'Amarillo', rojo: 'Rojo' };
