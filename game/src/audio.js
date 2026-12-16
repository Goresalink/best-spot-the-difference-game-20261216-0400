// Karang Biru — tiny WebAudio synth: bubble pops, sonar pings, a soft marimba-ish
// arpeggio for level clears. No audio files, everything is oscillators + noise.
let ctx = null;
let master = null;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.18, vol = 0.3, slide = 0, delay = 0 } = {}) {
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur = 0.12, vol = 0.12, freq = 900) {
  const ac = ensure(); if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.9;
  const gain = ac.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start();
}

export const sfx = {
  unlock() { ensure(); },
  // rising bubble pop; pitch climbs with the combo
  found(combo = 1) {
    const base = 520 + Math.min(combo, 8) * 70;
    tone(base, { type: 'sine', dur: 0.16, vol: 0.32, slide: base * 0.9 });
    tone(base * 2, { type: 'triangle', dur: 0.22, vol: 0.16, delay: 0.05 });
    noiseBurst(0.07, 0.05, 2400);
  },
  wrong() {
    tone(190, { type: 'square', dur: 0.16, vol: 0.10, slide: -70 });
    tone(140, { type: 'square', dur: 0.2, vol: 0.09, slide: -50, delay: 0.09 });
  },
  hint() { // sonar ping, twice
    tone(1180, { dur: 0.34, vol: 0.16 });
    tone(1180, { dur: 0.34, vol: 0.11, delay: 0.28 });
  },
  click() { tone(760, { type: 'triangle', dur: 0.07, vol: 0.14, slide: 220 }); },
  levelClear() {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.34, vol: 0.24, delay: i * 0.11 }));
    noiseBurst(0.3, 0.05, 3200);
  },
  win() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.4, vol: 0.25, delay: i * 0.13 }));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) =>
      tone(f, { type: 'sine', dur: 0.36, vol: 0.2, delay: i * 0.16 }));
  },
};
