/** Tiny synthesized sound effects: no audio files, works offline. */
let ctx: AudioContext | null = null;
let enabled = true;

export const setSoundEnabled = (on: boolean) => {
  enabled = on;
};

function ac(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, at = 0) {
  const a = ac();
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur);
}

function click(at: number, vol: number) {
  const a = ac();
  const len = Math.floor(a.sampleRate * 0.025);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = a.createBufferSource();
  const gain = a.createGain();
  gain.gain.value = vol;
  src.buffer = buf;
  src.connect(gain).connect(a.destination);
  src.start(a.currentTime + at);
}

export type Sfx = 'roll' | 'move' | 'hit' | 'win' | 'lose' | 'coin';

export function sfx(name: Sfx) {
  if (!enabled) return;
  try {
    switch (name) {
      case 'roll':
        for (let i = 0; i < 5; i++) click(i * 0.055 + Math.random() * 0.02, 0.5);
        break;
      case 'move':
        click(0, 0.35);
        tone(180, 0.06, 'sine', 0.2);
        break;
      case 'hit':
        tone(110, 0.18, 'triangle', 0.35);
        click(0, 0.6);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, i * 0.1));
        break;
      case 'lose':
        [392, 330, 262].forEach((f, i) => tone(f, 0.28, 'sine', 0.15, i * 0.14));
        break;
      case 'coin':
        tone(988, 0.08, 'square', 0.06);
        tone(1319, 0.2, 'square', 0.06, 0.08);
        break;
    }
  } catch {
    /* audio unavailable */
  }
}
