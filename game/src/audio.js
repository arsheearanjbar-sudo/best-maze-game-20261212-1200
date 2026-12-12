// audio.js — every sound is synthesized with WebAudio: footsteps, pickups,
// the gate creak, warden hits and a low lantern-room drone. No audio files.

let ctx = null;
let master = null;
let muted = false;
let droneNodes = null;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

// Browsers only allow audio after a gesture, so the context is born lazily.
export function wakeAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startDrone();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(gain || 0.18, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq || 900;
  const env = ctx.createGain();
  env.gain.value = gain || 0.2;
  src.connect(filter).connect(env).connect(master);
  src.start();
}

function startDrone() {
  if (!ctx || droneNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const low = ctx.createOscillator();
  low.type = "triangle";
  low.frequency.value = 55;
  const fifth = ctx.createOscillator();
  fifth.type = "sine";
  fifth.frequency.value = 82.4;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.014;
  lfo.connect(lfoGain).connect(gain.gain);
  low.connect(gain);
  fifth.connect(gain);
  gain.connect(master);
  low.start();
  fifth.start();
  lfo.start();
  droneNodes = { low, fifth, lfo, gain };
}

export const sfx = {
  step() { noiseBurst(0.05, 0.05, 500); },
  bump() { tone(90, 0.09, "square", 0.05, 60); },
  flask() { tone(660, 0.14, "sine", 0.16); tone(990, 0.2, "sine", 0.14, null, 0.07); },
  key() { tone(1320, 0.1, "triangle", 0.16); tone(1760, 0.18, "triangle", 0.14, null, 0.08); },
  gate() { tone(140, 0.55, "sawtooth", 0.1, 70); noiseBurst(0.4, 0.08, 400); },
  locked() { tone(220, 0.12, "square", 0.08); tone(196, 0.16, "square", 0.08, null, 0.1); },
  treasure() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, "triangle", 0.15, null, i * 0.08)); },
  trap() { noiseBurst(0.18, 0.22, 2400); tone(180, 0.25, "sawtooth", 0.14, 70); },
  hit() { tone(120, 0.35, "sawtooth", 0.22, 45); noiseBurst(0.25, 0.18, 700); },
  chalk() { noiseBurst(0.07, 0.07, 3200); },
  compass() { tone(523, 0.3, "sine", 0.12, 784); },
  clear() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, "triangle", 0.16, null, i * 0.13)); },
  over() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, "sine", 0.16, null, i * 0.22)); },
  drip() { tone(1400, 0.16, "sine", 0.035, 700); },
};
