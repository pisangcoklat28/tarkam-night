// audio.js — synthesised WebAudio sounds only (whistle, kick, pass,
// cheer, click). No audio files, no network. The context is created
// lazily on first use so a headless run without a gesture stays silent.
let ctx = null;

function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch {
    // Audio is decoration; never break the game.
  }
}

function noise(dur, vol, when = 0, lowpass = 1200) {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t0);
  } catch {
    // Audio is decoration; never break the game.
  }
}

export const audio = {
  whistle(long = false) {
    // Two-tone pea whistle: a short blast, or three blasts for full time.
    tone(2350, 0.18, 'square', 0.12);
    tone(2450, 0.18, 'square', 0.08, 0.02);
    if (long) {
      tone(2350, 0.18, 'square', 0.12, 0.25);
      tone(2350, 0.35, 'square', 0.12, 0.5);
    }
  },
  kick(hard = false) {
    tone(hard ? 160 : 120, 0.09, 'sine', hard ? 0.35 : 0.22, 0, 55);
    noise(0.06, hard ? 0.25 : 0.15, 0, 900);
  },
  pass() {
    tone(300, 0.07, 'sine', 0.14, 0, 180);
  },
  cheer() {
    noise(1.4, 0.3, 0, 1600);
    noise(1.0, 0.2, 0.15, 2400);
    tone(520, 0.5, 'sine', 0.05, 0, 780);
  },
  click() {
    tone(660, 0.05, 'square', 0.08);
  },
};
