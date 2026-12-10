// NOVA FLIPPER — sound, synthesized live with WebAudio.
// No audio files: every blip is an oscillator shaped by an envelope, made
// when the game starts (on the first user gesture, as browsers require).
// In a headless run there is no AudioContext, so every call guards for it.

let ctx = null;
let master = null;

/** Create the audio context on the first gesture. Safe to call any time. */
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return false;
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

/**
 * One shaped tone: an oscillator that slides from `fromHz` to `toHz` over
 * `seconds`, fading out. `type` is the oscillator's wave shape.
 */
function tone(fromHz, toHz, seconds, type = 'sine', volume = 1) {
  if (!ctx || !master) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, fromHz), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, toHz), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

/** The named game sounds, each a tiny phrase of tones. */
export const sfx = {
  flipper() {
    tone(320, 180, 0.06, 'square', 0.5);
  },
  bumper() {
    tone(880, 1320, 0.09, 'sine', 0.9);
  },
  sling() {
    tone(220, 440, 0.07, 'triangle', 0.7);
  },
  lane() {
    tone(660, 990, 0.08, 'sine', 0.6);
  },
  target() {
    tone(520, 780, 0.1, 'square', 0.5);
  },
  targetBank() {
    tone(523, 523, 0.09, 'square', 0.6);
    setTimeout(() => tone(659, 659, 0.09, 'square', 0.6), 90);
    setTimeout(() => tone(784, 784, 0.14, 'square', 0.6), 180);
  },
  ramp() {
    tone(392, 392, 0.08, 'sine', 0.7);
    setTimeout(() => tone(523, 523, 0.08, 'sine', 0.7), 80);
    setTimeout(() => tone(659, 659, 0.08, 'sine', 0.7), 160);
    setTimeout(() => tone(784, 784, 0.16, 'sine', 0.7), 240);
  },
  spinner() {
    tone(1200, 900, 0.05, 'sine', 0.4);
  },
  launch() {
    tone(140, 320, 0.18, 'triangle', 0.8);
  },
  drain() {
    tone(392, 98, 0.5, 'sawtooth', 0.5);
  },
  ballSave() {
    tone(523, 1046, 0.2, 'sine', 0.7);
  },
  gameOver() {
    tone(392, 392, 0.15, 'triangle', 0.6);
    setTimeout(() => tone(330, 330, 0.15, 'triangle', 0.6), 160);
    setTimeout(() => tone(262, 196, 0.35, 'triangle', 0.6), 320);
  },
  nova() {
    tone(660, 660, 0.1, 'square', 0.6);
    setTimeout(() => tone(880, 880, 0.1, 'square', 0.6), 100);
    setTimeout(() => tone(1320, 1320, 0.2, 'square', 0.6), 200);
  },
};
