// Synthesised board sounds (Web Audio), ported from chess-openings/src/lib/sound.ts.
let ctx = null;
let noiseBuf = null;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const len = Math.floor(ctx.sampleRate * 0.08);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

function knock(t, { freq = 1900, q = 2.2, gain = 0.55, body = 180, bodyGain = 0.35, decay = 0.05 } = {}) {
  if (!ctx || !noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + decay);
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + 0.09);
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(body * 1.6, t);
  o.frequency.exponentialRampToValueAtTime(body, t + 0.03);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(bodyGain, t + 0.004);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(og).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.1);
}

function tone(t, f, dur, type = 'sine', gain = 0.18) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// Browsers keep the AudioContext suspended until a user gesture, so the opponent's
// opening move before the first click is silent. That's expected.
export function play(kind) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.005;
  switch (kind) {
    case 'move': knock(t); break;
    case 'capture':
      knock(t, { freq: 2600, gain: 0.7, body: 150, bodyGain: 0.45, decay: 0.06 });
      knock(t + 0.035, { freq: 1500, gain: 0.35, body: 130, bodyGain: 0.2 });
      break;
    case 'castle': knock(t); knock(t + 0.11, { freq: 1700 }); break;
    case 'check': knock(t, { freq: 2300, gain: 0.6 }); tone(t + 0.02, 1046, 0.18, 'triangle', 0.08); break;
    case 'promote': knock(t); tone(t + 0.02, 784, 0.12, 'triangle', 0.08); tone(t + 0.1, 1175, 0.16, 'triangle', 0.08); break;
    case 'wrong': tone(t, 196, 0.22, 'sawtooth', 0.05); tone(t, 185, 0.22, 'square', 0.03); break;
    case 'complete': [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.09, f, 0.3, 'triangle', 0.11)); break;
    default: break;
  }
}

/** choose a sound for a chess.js move */
export function soundForMove(m) {
  if (m.san.includes('#') || m.san.includes('+')) return 'check';
  if (m.flags.includes('p')) return 'promote';
  if (m.flags.includes('k') || m.flags.includes('q')) return 'castle';
  if (m.flags.includes('c') || m.flags.includes('e')) return 'capture';
  return 'move';
}
