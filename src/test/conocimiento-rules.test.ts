import { describe, it, expect } from 'vitest';
import { estadoCompromiso, diasParaFechaLimite, errorTransaccion, construirRazones, filtrarRazones, filtrarCompromisosPersona, filtrarInteraccionesPersona, filtrarPreguntasBitacora, filtrarPreguntasRelacion, separarActividad, respuestasAnteriores, estadoNotaSchema, proximoCumple, validacionNota, interaccionSchema, notaSchema, crearCompromisoSchema, cumplirCompromisoSchema, type RazonesInput, type Razon } from '@/lib/conocimiento';
import { ordenar } from '@/lib/pantallas';
const C1 = '10000000-0000-4000-8000-0000000000c1', C2 = '10000000-0000-4000-8000-0000000000c2', IND = '20000000-0000-4000-8000-000000000001', P1 = '30000000-0000-4000-8000-000000000001', N1 = '40000000-0000-4000-8000-000000000001', R = '50000000-0000-4000-8000-000000000001';
const persona = (o: Partial<RazonesInput['personas'][number]> = {}) => ({ id: P1, nombre: 'Ana Ruiz', cuenta_id: C1, estado: 'activa', fecha_ultimo_contacto: '2026-11-20', dia_nacimiento: null, mes_nacimiento: null, influencia: 'alta', actualizado_en: '2026-01-01T00:00:00Z', ...o });
const base = (o: Partial<RazonesInput> = {}): RazonesInput => ({ hoy: '2026-11-26', cuentas: [{ id: C1, nombre: 'Uno', industria_id: IND, dias_sin_contacto: 30 }, { id: C2, nombre: 'Dos', industria_id: IND, dias_sin_contacto: 30 }], personas: [persona()], notas: [], compromisos: [], notasAtendidas: [], vistas: [], ...o });

describe('Compromisos', () => {
 it('pasa a vencido solo al superar la fecha límite', () => { expect(estadoCompromiso('pendiente', '2026-11-26', '2026-11-26')).toBe('pendiente'); expect(estadoCompromiso('pendiente', '2026-11-25', '2026-11-26')).toBe('vencido'); expect(estadoCompromiso('cumplido', '2026-11-01', '2026-11-26')).toBe('cumplido'); });
 it('los días para la fecha límite son negativos cuando la fecha ya pasó', () => {
  expect(diasParaFechaLimite('2026-12-03', '2026-11-26')).toBe(7);
  expect(diasParaFechaLimite('2026-11-26', '2026-11-26')).toBe(0);
  expect(diasParaFechaLimite('2026-11-20', '2026-11-26')).toBe(-6);
 });
 it('ordena los días para la fecha límite numéricamente en ambos sentidos', () => {
  const cm = [{ id: 'vencido', f: '2026-11-20' }, { id: 'hoy', f: '2026-11-26' }, { id: 'lejos', f: '2026-12-03' }];
  const valor = (c: typeof cm[number]) => diasParaFechaLimite(c.f, '2026-11-26');
  expect(ordenar(cm, { col: 'dias', dir: 'asc' }, valor).map(c => c.id)).toEqual(['vencido', 'hoy', 'lejos']);
  expect(ordenar(cm, { col: 'dias', dir: 'desc' }, valor).map(c => c.id)).toEqual(['lejos', 'hoy', 'vencido']);
 });
 it('exige evidencia breve para cumplir y conserva su contenido', () => {
  expect(cumplirCompromisoSchema.parse({ id: C1, evidencia: '  Propuesta aceptada por correo.  ' }).evidencia).toBe('Propuesta aceptada por correo.');
  expect(cumplirCompromisoSchema.safeParse({ id: C1, evidencia: '    ' }).success).toBe(false);
  expect(cumplirCompromisoSchema.safeParse({ id: C1, evidencia: 'abcd' }).success).toBe(false);
  expect(cumplirCompromisoSchema.safeParse({ id: C1, evidencia: 'x'.repeat(2001) }).success).toBe(false);
 });
 it('la ficha de persona muestra solo sus compromisos y conserva el vínculo al registrarlos', () => {
  const compromisos = [{ id: 'persona', persona_id: P1 }, { id: 'otra', persona_id: 'otra-persona' }, { id: 'cuenta', persona_id: null }];
  expect(filtrarCompromisosPersona(compromisos, P1).map(c => c.id)).toEqual(['persona']);
  expect(filtrarCompromisosPersona(compromisos)).toEqual(compromisos);
  const datos = { cuenta_id: C1, persona_id: P1, descripcion: 'Enviar propuesta', responsable_id: R, fecha_limite: '2026-12-31' };
  expect(crearCompromisoSchema.parse(datos).persona_id).toBe(P1);
  expect(crearCompromisoSchema.parse({ ...datos, persona_id: undefined }).persona_id).toBeNull();
 });
 it('separa por completo las preguntas de cuenta y de persona', () => {
  const preguntas = [{ id: 'cuenta', origen: 'cuenta' }, { id: 'plantilla', origen: 'plantilla' }, { id: 'perfil', origen: 'persona' }];
  expect(filtrarPreguntasBitacora(preguntas).map(p => p.id)).toEqual(['cuenta', 'plantilla']);
  expect(filtrarPreguntasBitacora(preguntas, P1).map(p => p.id)).toEqual(['perfil']);
 });
 it('cada relación muestra solo su plantilla y conserva las preguntas propias', () => {
  const preguntas = [{ id: 'propia', origen: 'cuenta' }, { id: 'cliente', origen: 'plantilla' }, { id: 'proveedor', origen: 'proveedor' }, { id: 'perfil', origen: 'persona' }];
  const ids = (clave: string | null | undefined) => filtrarPreguntasRelacion(preguntas, clave).map(p => p.id);
  for (const clave of ['cliente', null, undefined]) expect(ids(clave)).toEqual(['propia', 'cliente', 'perfil']);
  expect(ids('proveedor')).toEqual(['propia', 'proveedor', 'perfil']);
  expect(ids('otros')).toEqual(['propia', 'perfil']);
 });
 it('al cambiar de relación, lo contestado en la otra plantilla queda como respuesta anterior', () => {
  const todas = [{ id: 'c', texto: 'Retener: ¿Qué?', origen: 'plantilla' }, { id: 'p', texto: 'Riesgo: ¿Qué?', origen: 'proveedor' }];
  const respuestas = [{ id: 'r', pregunta_id: 'c', persona_id: null }];
  expect(respuestasAnteriores(respuestas, filtrarPreguntasRelacion(todas, 'proveedor'), todas).map(r => r.id)).toEqual(['r']);
  expect(respuestasAnteriores(respuestas, filtrarPreguntasRelacion(todas, 'cliente'), todas)).toEqual([]);
 });
 it('separa la actividad del texto y respeta las preguntas sin actividad', () => {
  expect(separarActividad('Retener: ¿Qué compromiso tenemos pendiente?')).toEqual({ actividad: 'Retener', pregunta: '¿Qué compromiso tenemos pendiente?' });
  for (const actividad of ['Retener', 'Continuidad', 'Crecer', 'Recuperar', 'Dependencia', 'Desempeño', 'Riesgo', 'Negociación', 'Desarrollo', 'Poder', 'Resultados', 'Motivación', 'Relación', 'Trato', 'Trayectoria']) expect(separarActividad(`${actividad}: ¿Qué?`)).toEqual({ actividad, pregunta: '¿Qué?' });
  expect(separarActividad('Tema libre: ¿Cuál es?')).toEqual({ actividad: null, pregunta: 'Tema libre: ¿Cuál es?' });
 });
 it('conserva visibles las respuestas de preguntas archivadas sin mezclar cuenta y persona', () => {
  const todas = [{ id: 'vieja', texto: '¿Quién decide?', origen: 'plantilla' }, { id: 'nueva', texto: 'Continuidad: ¿Quién decide?', origen: 'plantilla' }, { id: 'perfil', texto: 'Idiomas', origen: 'persona' }];
  const respuestas = [{ id: 'a', pregunta_id: 'vieja', persona_id: null }, { id: 'b', pregunta_id: 'nueva', persona_id: null }, { id: 'c', pregunta_id: 'perfil', persona_id: P1 }, { id: 'd', pregunta_id: 'perfil', persona_id: 'otra' }];
  expect(respuestasAnteriores(respuestas, [{ id: 'nueva' }], todas)).toEqual([{ ...respuestas[0], texto: '¿Quién decide?' }]);
  expect(respuestasAnteriores(respuestas, [{ id: 'nueva' }], todas, P1).map(r => r.id)).toEqual(['c']);
 });
 it('la ficha de persona muestra solo las interacciones en las que participó', () => {
  const interacciones = [{ id: 'persona', personas: [P1, 'otra-persona'] }, { id: 'otra', personas: ['otra-persona'] }, { id: 'sin-personas', personas: [] }];
  expect(filtrarInteraccionesPersona(interacciones, P1).map(i => i.id)).toEqual(['persona']);
  expect(filtrarInteraccionesPersona(interacciones)).toEqual(interacciones);
 });
});
describe('Transacciones', () => {
 it('no permite marcar perdida o ganada sin razón', () => { expect(errorTransaccion('cotizada', 'perdida', null)).toMatch(/razón/); expect(errorTransaccion('cotizada', 'ganada', null)).toMatch(/razón/); expect(errorTransaccion('cotizada', 'perdida', R)).toBeNull(); });
 it('solo permite cotizada→ganada/perdida y ganada→entregada', () => { expect(errorTransaccion('ganada', 'entregada', R)).toBeNull(); expect(errorTransaccion('perdida', 'ganada', R)).not.toBeNull(); expect(errorTransaccion('cotizada', 'entregada', R)).not.toBeNull(); expect(errorTransaccion('entregada', 'cotizada', R)).not.toBeNull(); });
});
describe('Razones para contactar', () => {
 it('el estado de nota acepta solamente activa o inactiva', () => {
  expect(estadoNotaSchema.safeParse('activa').success).toBe(true);
  expect(estadoNotaSchema.safeParse('inactiva').success).toBe(true);
  expect(estadoNotaSchema.safeParse('cerrada').success).toBe(false);
 });
 it('filtra notas activas, inactivas o todas sin ocultar compromisos', () => {
  const nota: Razon = { clave: 'activa', tipo: 'nota', fecha: '2026-12-02', titulo: 'Nota', cuentaId: C1, cuentaNombre: 'Uno', personaId: null, personaNombre: null, nuevo: true, estadoNota: 'activa' };
  const razones: Razon[] = [nota, { ...nota, clave: 'inactiva', estadoNota: 'inactiva' }, { ...nota, clave: 'compromiso', tipo: 'compromiso' }];
  expect(filtrarRazones(razones, '', '', new Set(), 'activa').map(r => r.clave)).toEqual(['activa', 'compromiso']);
  expect(filtrarRazones(razones, '', '', new Set(), 'inactiva').map(r => r.clave)).toEqual(['inactiva', 'compromiso']);
  expect(filtrarRazones(razones, '', '', new Set(), '').map(r => r.clave)).toEqual(['activa', 'inactiva', 'compromiso']);
  expect(filtrarRazones(razones, C1, 'nota', new Set(), 'inactiva').map(r => r.clave)).toEqual(['inactiva']);
 });
 it('conserva el estado de la nota en cada razón vinculada a una cuenta', () => {
  const razones = construirRazones(base({ notas: [{ id: N1, titulo: 'Nota inactiva', tipo: 'criterio', estado: 'inactiva', creado_en: '2026-11-25T10:00:00Z', cuentas: [C1, C2], industrias: [], personas: [] }] }));
  expect(razones.filter(r => r.tipo === 'nota').map(r => r.estadoNota)).toEqual(['inactiva', 'inactiva']);
 });
 it('Nota nueva excluye notas vistas y otros tipos, y combina el filtro de cuenta', () => {
  const nota: Razon = { clave: 'nota:nueva:uno', tipo: 'nota', fecha: '2026-12-02', titulo: 'Nueva', cuentaId: C1, cuentaNombre: 'Uno', personaId: null, personaNombre: null, nuevo: true };
  const razones: Razon[] = [nota, { ...nota, clave: 'nota:vista:uno', nuevo: false }, { ...nota, clave: 'nota:nueva:dos', cuentaId: C2 }, { ...nota, clave: 'compromiso:uno', tipo: 'compromiso' }];
  expect(filtrarRazones(razones, '', 'nota', new Set()).map(r => r.clave)).toEqual(['nota:nueva:uno', 'nota:nueva:dos']);
  expect(filtrarRazones(razones, C1, 'nota', new Set()).map(r => r.clave)).toEqual(['nota:nueva:uno']);
  expect(filtrarRazones(razones, '', '', new Set())).toEqual(razones);
 });
 it('mantiene la nota nueva durante la visita aunque se marque como vista al cargar', () => {
  const nota: Razon = { clave: 'nota:nueva:uno', tipo: 'nota', fecha: '2026-12-02', titulo: 'Nueva', cuentaId: C1, cuentaNombre: 'Uno', personaId: null, personaNombre: null, nuevo: false };
  expect(filtrarRazones([nota], '', 'nota', new Set([nota.clave]))).toEqual([nota]);
  expect(filtrarRazones([nota], '', 'nota', new Set())).toEqual([]);
 });
 it('una nota ligada a una industria aparece en todas las cuentas de esa industria', () => { const r = construirRazones(base({ notas: [{ id: N1, titulo: 'Arancel', tipo: 'noticia_industria', creado_en: '2026-11-25T10:00:00Z', cuentas: [], personas: [], industrias: [IND] }] })).filter(x => x.tipo === 'nota'); expect(r.map(x => x.cuentaId).sort()).toEqual([C1, C2].sort()); });
 it('una nota ya usada o descartada deja de aparecer', () => { expect(construirRazones(base({ notasAtendidas: [N1], notas: [{ id: N1, titulo: 'X', tipo: 'criterio', creado_en: '2026-11-25T10:00:00Z', cuentas: [C1], personas: [], industrias: [] }] })).some(x => x.tipo === 'nota')).toBe(false); });
 it('persona sin contacto por más del umbral de su cuenta aparece; en el umbral no', () => { expect(construirRazones(base({ personas: [persona({ fecha_ultimo_contacto: '2026-10-26' })] })).some(x => x.tipo === 'sin_contacto')).toBe(true); expect(construirRazones(base({ personas: [persona({ fecha_ultimo_contacto: '2026-10-27' })] })).some(x => x.tipo === 'sin_contacto')).toBe(false); });
 it('compromisos de los próximos 7 días o vencidos', () => { const cm = (f: string) => ({ id: f, descripcion: 'Enviar', cuenta_id: C1, persona_id: null, fecha_limite: f, estado: 'pendiente' }); const r = construirRazones(base({ compromisos: [cm('2026-11-20'), cm('2026-12-03'), cm('2026-12-04')] })).filter(x => x.tipo === 'compromiso'); expect(r.map(x => x.fecha)).toEqual(['2026-11-20', '2026-12-03']); });
 it('cambio de puesto y cumpleaños en 7 días', () => { const r = construirRazones(base({ personas: [persona({ estado: 'cambio_puesto', actualizado_en: '2026-11-24T00:00:00Z', dia_nacimiento: 2, mes_nacimiento: 12 })] })); expect(r.some(x => x.tipo === 'cambio')).toBe(true); expect(r.some(x => x.tipo === 'cumpleanos')).toBe(true); });
 it('marca nuevo solo si no se ha visto', () => { const r = construirRazones(base({ personas: [persona({ fecha_ultimo_contacto: null })] })); expect(r[0]?.nuevo).toBe(true); expect(construirRazones(base({ personas: [persona({ fecha_ultimo_contacto: null })], vistas: [r[0]!.clave] }))[0]?.nuevo).toBe(false); });
});
describe('Cumpleaños y validación', () => {
 it('cumpleaños por día y mes sin año, cruzando fin de año', () => { expect(proximoCumple(2, 1, '2026-12-28')).toBe('2027-01-02'); expect(proximoCumple(10, 1, '2026-12-28')).toBeNull(); });
 it('notas validables se desactualizan pasados 90 días', () => { expect(validacionNota('como_compra', '2026-08-28', '2026-11-26')?.desactualizada).toBe(false); expect(validacionNota('como_compra', '2026-08-27', '2026-11-26')?.desactualizada).toBe(true); expect(validacionNota('riesgo', '2026-01-01', '2026-11-26')).toBeNull(); });
});
describe('Captura', () => {
 it('interacción exige persona, fecha no futura y qué pasó o nota de voz', () => { const ok = { cuenta_id: C1, personas: [P1], fecha: '2026-01-10', que_paso: 'Hablamos' }; expect(interaccionSchema.safeParse(ok).success).toBe(true); expect(interaccionSchema.safeParse({ ...ok, personas: [] }).success).toBe(false); expect(interaccionSchema.safeParse({ ...ok, que_paso: '' }).success).toBe(false); expect(interaccionSchema.safeParse({ ...ok, que_paso: '', nota_voz_url: 'org/c/voz.webm' }).success).toBe(true); expect(interaccionSchema.safeParse({ ...ok, fecha: '2999-01-01' }).success).toBe(false); });
 it('nota exige al menos un vínculo', () => { expect(notaSchema.safeParse({ tipo: 'criterio', titulo: 'Compra en Q4' }).success).toBe(false); expect(notaSchema.safeParse({ tipo: 'criterio', titulo: 'Compra en Q4', industrias: [IND] }).success).toBe(true); });
});
