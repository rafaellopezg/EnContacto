import { MAX_AUDIO_SEGUNDOS } from './ia';

export async function convertirAudio(blob: Blob): Promise<Blob> {
 const context = new AudioContext();
 try {
  const audio = await context.decodeAudioData(await blob.arrayBuffer());
  if (audio.duration > MAX_AUDIO_SEGUNDOS) throw new Error('El audio excede los 3 minutos.');
  const offline = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
  const source = offline.createBufferSource(); source.buffer = audio; source.connect(offline.destination); source.start();
  const result = await offline.startRendering();
  const samples = result.getChannelData(0);
  const buffer = new ArrayBuffer(44 + samples.length * 2); const v = new DataView(buffer);
  const text = (offset: number, value: string) => { for (let i = 0; i < value.length; i++) v.setUint8(offset + i, value.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, buffer.byteLength - 8, true); text(8, 'WAVE'); text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) { const s = Math.max(-1, Math.min(1, samples[i] ?? 0)); v.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true); }
  return new Blob([buffer], { type: 'audio/wav' });
 } finally { await context.close(); }
}