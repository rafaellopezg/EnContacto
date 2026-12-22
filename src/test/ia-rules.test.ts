import { describe, expect, it } from 'vitest';
import { configuracionIaSchema, estadoCuota, impedimentoIa, validarWav, MAX_AUDIO_SEGUNDOS, puedeConfigurarIa } from '@/lib/ia';
const config = { organizacion_id: '10000000-0000-0000-0000-000000000001', activa: false, preparar_visita: false, transcribir_voz: false, cuota_mensual: 50 };
function wav(seconds: number) {
 const b = new Uint8Array(44 + seconds * 32000), v = new DataView(b.buffer);
 const t = (o: number, s: string) => { for (let i=0;i<s.length;i++) b[o+i]=s.charCodeAt(i); };
 t(0,'RIFF');v.setUint32(4,b.length-8,true);t(8,'WAVE');t(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);t(36,'data');v.setUint32(40,b.length-44,true);return b;
}
describe('Controles de IA por empresa', () => {
 it('el administrador puede configurar IA solo de su propia empresa', () => {
  const propia = '10000000-0000-0000-0000-000000000001';
  const otra = '10000000-0000-0000-0000-000000000002';
  expect(puedeConfigurarIa(false, ['administrador'], propia, propia)).toBe(true);
  expect(puedeConfigurarIa(false, ['administrador'], propia, otra)).toBe(false);
  expect(puedeConfigurarIa(false, ['director', 'analista', 'ejecutivo'], propia, propia)).toBe(false);
 });
 it('el superadministrador puede configurar IA y cuota de cualquier tenant', () => {
  expect(puedeConfigurarIa(true, [], '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002')).toBe(true);
 });
 it('permite la cuota inicial de 50 como parámetro por empresa', () => { expect(configuracionIaSchema.parse(config).cuota_mensual).toBe(50); expect(configuracionIaSchema.parse({...config,cuota_mensual:100}).cuota_mensual).toBe(100); expect(configuracionIaSchema.safeParse({...config,cuota_mensual:-1}).success).toBe(false); });
 it('IA desactivada impide una solicitud aunque haya cuota', () => { expect(impedimentoIa({...config,consumidas:0,pausa:null},'preparar_visita')).not.toBe(''); expect(impedimentoIa({...config,activa:true,preparar_visita:true,consumidas:0,pausa:null},'preparar_visita')).toBe(''); });
 it('alerta al 80 % de 50: 39 no, 40 sí', () => { expect(estadoCuota(39,50).alerta).toBe(false); expect(estadoCuota(40,50).alerta).toBe(true); });
 it('bloquea al 100 % de 50 sin disponibles negativos', () => { expect(estadoCuota(49,50)).toMatchObject({agotada:false,disponibles:1}); expect(estadoCuota(50,50)).toMatchObject({agotada:true,disponibles:0}); expect(estadoCuota(51,50).disponibles).toBe(0); });
 it('cada función requiere autorización independiente', () => { expect(impedimentoIa({...config,activa:true,preparar_visita:true,consumidas:0,pausa:null},'transcribir_voz')).not.toBe(''); });
 it('una pausa impide llamadas con cuota y función autorizadas', () => { expect(impedimentoIa({...config,activa:true,preparar_visita:true,consumidas:0,pausa:'payment_required'},'preparar_visita')).not.toBe(''); });
 it('valida duración real de WAV hasta 180 segundos', () => { expect(MAX_AUDIO_SEGUNDOS).toBe(180); expect(validarWav(wav(180))).toBe(180); expect(()=>validarWav(wav(181))).toThrow(); });
 it('rechaza un encabezado de audio manipulado', () => { const b=wav(1); b[41]=0; expect(()=>validarWav(b)).toThrow(); });
});