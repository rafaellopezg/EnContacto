import { describe,it,expect } from 'vitest';
import { saludEsperada, nuevasParaResumen, sinContacto } from '@/lib/tablero';
import { visibleSections } from '@/lib/contacto';
import { correoResumen } from '@/lib/resumen';
import type { Razon } from '@/lib/conocimiento';
const sana={respaldo:true,diasSinInteraccion:0,umbral:30,riesgo:false,decisorSalioSinReemplazo:false,vencidos:false,conocimientoReciente:true,personasConRelacion:2};
describe('Salud y exposición por cuenta',()=>{
 it('cuentas nuevas son amarillas los primeros 30 días, incluso con riesgo',()=>{ for (const diasDesdeAlta of [0,1,29]) expect(saludEsperada({...sana,respaldo:false,riesgo:true,diasDesdeAlta})).toBe('amarillo'); expect(saludEsperada({...sana,respaldo:false,diasDesdeAlta:30})).toBe('rojo'); expect(saludEsperada({...sana,diasDesdeAlta:30})).toBe('verde'); });
 it('sin respaldo es rojo',()=>expect(saludEsperada({...sana,respaldo:false})).toBe('rojo'));
 it('más del doble del umbral es rojo, el doble exacto no',()=>{expect(saludEsperada({...sana,diasSinInteraccion:61})).toBe('rojo');expect(saludEsperada({...sana,diasSinInteraccion:60})).toBe('amarillo')});
 it('riesgo abierto es rojo',()=>expect(saludEsperada({...sana,riesgo:true})).toBe('rojo'));
 it('decisor salido sin reemplazo es rojo',()=>expect(saludEsperada({...sana,decisorSalioSinReemplazo:true})).toBe('rojo'));
 it('más del umbral es amarillo',()=>{expect(saludEsperada({...sana,diasSinInteraccion:31})).toBe('amarillo');expect(saludEsperada({...sana,diasSinInteraccion:30})).toBe('verde')});
 it('compromisos vencidos son amarillo',()=>expect(saludEsperada({...sana,vencidos:true})).toBe('amarillo'));
 it('sin conocimiento validado reciente es amarillo',()=>expect(saludEsperada({...sana,conocimientoReciente:false})).toBe('amarillo'));
 it('menos de dos personas con relación es amarillo',()=>{expect(saludEsperada({...sana,personasConRelacion:1})).toBe('amarillo');expect(saludEsperada(sana)).toBe('verde')});
 it('sin interacción registrada es rojo',()=>expect(saludEsperada({...sana,diasSinInteraccion:null})).toBe('rojo'));
 it('solo director y administrador ven tablero',()=>{expect(visibleSections(['director']).tablero).toBe(true);expect(visibleSections(['administrador']).tablero).toBe(true);expect(visibleSections(['analista']).tablero).toBe(false);expect(visibleSections(['ejecutivo']).tablero).toBe(false)});
 it('contacto exacto en el umbral no es exposición',()=>{expect(sinContacto('2026-10-27','2026-11-26',30)).toBe(false);expect(sinContacto('2026-10-26','2026-11-26',30)).toBe(true)});
});
describe('Selección para resumen diario',()=>{
 it('los enlaces del resumen abren cuentas en el dominio principal en-contacto.com',()=>{
  const razon: Razon = {clave:'sin-contacto',tipo:'sin_contacto',fecha:'2026-12-22',titulo:'Contactar a la cuenta',cuentaId:'30000000-0000-0000-0000-000000000003',cuentaNombre:'Cuenta de prueba',personaId:null,personaNombre:null,nuevo:true};
  const html = correoResumen('Rafael',[razon,{...razon,clave:'otra',cuentaId:'30000000-0000-0000-0000-000000000004'}]);
  const enlaces = [...html.matchAll(/href="([^"]+)"/g)].map(match=>match[1]);
  expect(enlaces).toEqual(['https://en-contacto.com/cuentas/30000000-0000-0000-0000-000000000003','https://en-contacto.com/cuentas/30000000-0000-0000-0000-000000000004']);
 });
 it('solo incluye claves que no se han enviado',()=>expect(nuevasParaResumen([{clave:'nueva'},{clave:'enviada'}],['enviada'],true)).toEqual([{clave:'nueva'}]));
 it('sin razones no envía',()=>expect(nuevasParaResumen([],[],true)).toEqual([]));
 it('preferencia desactivada excluye todas',()=>expect(nuevasParaResumen([{clave:'nueva'}],[],false)).toEqual([]));
});
