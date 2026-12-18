// Synthesised sound: no audio files, just WebAudio oscillators shaped into
// card slaps, chime arpeggios and a low victory swell. Created lazily on the
// first user gesture so browsers never block it.

let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, delay = 0, slideTo = null) {
  const ac = ensure();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain = 0.08, delay = 0) {
  const ac = ensure();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1600;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  unlock() { const ac = ensure(); if (ac && ac.state === 'suspended') ac.resume(); },
  toggleMute() { muted = !muted; return muted; },
  isMuted() { return muted; },
  draw() { noise(0.09, 0.05); },
  play() { noise(0.12, 0.1); tone(392, 0.16, 'triangle', 0.1); tone(587, 0.2, 'triangle', 0.08, 0.05); },
  lantern() { tone(880, 0.5, 'sine', 0.1); tone(1318, 0.6, 'sine', 0.06, 0.08); },
  resonance() { [659, 880, 1174].forEach((f, i) => tone(f, 0.35, 'sine', 0.09, i * 0.07)); },
  attack() { tone(220, 0.18, 'sawtooth', 0.06, 0, 90); noise(0.1, 0.07, 0.02); },
  hurt() { tone(160, 0.2, 'square', 0.05, 0, 80); },
  heal() { tone(523, 0.3, 'sine', 0.07); tone(784, 0.4, 'sine', 0.07, 0.1); },
  death() { tone(440, 0.4, 'triangle', 0.08, 0, 110); noise(0.25, 0.05); },
  turn() { tone(494, 0.18, 'triangle', 0.07); },
  victory() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.7, 'triangle', 0.11, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.8, 'sine', 0.1, i * 0.18)); },
};
