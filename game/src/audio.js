// Tiny WebAudio bleeps, generated in code — no audio files, nothing to download.
// Sounds only ever play after a user gesture, so the game is silent until first input.

let ctx = null;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0) {
  const ac = ensure(); if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t); osc.stop(t + dur);
}

export const sfx = {
  move: () => tone(320, 0.07, 'triangle', 0.05),
  hit: () => { tone(180, 0.12, 'square', 0.07); tone(90, 0.16, 'sawtooth', 0.05, 0.02); },
  miss: () => tone(520, 0.09, 'sine', 0.04),
  heal: () => { tone(660, 0.1, 'sine', 0.06); tone(880, 0.14, 'sine', 0.06, 0.08); },
  fall: () => tone(140, 0.3, 'sawtooth', 0.07),
  turn: () => tone(440, 0.08, 'triangle', 0.05),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.07, i * 0.11)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.2, 'triangle', 0.07, i * 0.13)),
};
