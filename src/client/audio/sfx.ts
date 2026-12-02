/**
 * Sonidos sintetizados con Web Audio (no hay archivos de sonido en el proyecto todavía). Solo efectos de
 * ambiente; si el navegador no permite audio, no pasa nada. Primer uso: el rugido del Draco Infernal (Nido).
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function noiseBuffer(a: AudioContext, seconds: number): AudioBuffer {
  const b = a.createBuffer(1, Math.round(a.sampleRate * seconds), a.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  // Ruido "marrón" (grave, áspero): mejor base para un rugido que el ruido blanco.
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  return b;
}

/** Rugido ancestral: tono grave que sube y cae, con garganta áspera (ruido filtrado) y vibrato. ~2 s. */
export function dragonRoar(volume = 0.5): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.02;
  const out = a.createGain();
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(volume, t + 0.25);
  out.gain.setValueAtTime(volume, t + 1.1);
  out.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
  const comp = a.createDynamicsCompressor();
  out.connect(comp).connect(a.destination);

  // Cuerdas vocales: dos dientes de sierra desafinados.
  for (const detune of [0, 7]) {
    const o = a.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(55, t);
    o.frequency.linearRampToValueAtTime(95, t + 0.45);
    o.frequency.linearRampToValueAtTime(70, t + 1.2);
    o.frequency.linearRampToValueAtTime(42, t + 2.1);
    o.detune.value = detune * 10;
    const vib = a.createOscillator();
    vib.frequency.value = 9;
    const vibGain = a.createGain();
    vibGain.gain.value = 6;
    vib.connect(vibGain).connect(o.frequency);
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(1300, t + 0.45);
    f.frequency.linearRampToValueAtTime(380, t + 2.1);
    const g = a.createGain();
    g.gain.value = 0.35;
    o.connect(f).connect(g).connect(out);
    o.start(t);
    vib.start(t);
    o.stop(t + 2.2);
    vib.stop(t + 2.2);
  }
  // Garganta: ruido grave con resonancia.
  const n = a.createBufferSource();
  n.buffer = noiseBuffer(a, 2.2);
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(300, t);
  bp.frequency.linearRampToValueAtTime(700, t + 0.5);
  bp.frequency.linearRampToValueAtTime(250, t + 2.1);
  const ng = a.createGain();
  ng.gain.value = 0.9;
  n.connect(bp).connect(ng).connect(out);
  n.start(t);
}

/** Llamarada: soplo de fuego (ruido que se abre y se cierra) con crepitar. ~1,6 s. */
export function fireBreath(volume = 0.4): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.01;
  const n = a.createBufferSource();
  n.buffer = noiseBuffer(a, 1.8);
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(400, t);
  f.frequency.linearRampToValueAtTime(3200, t + 0.25);
  f.frequency.linearRampToValueAtTime(900, t + 1.6);
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.7);
  n.connect(f).connect(g).connect(a.destination);
  n.start(t);
}
