// Tiny WebAudio blips, created only after a real user gesture so browsers allow them.
// Screenshot scenes never create one: the game stays silent there.
let context = null;

function ac() {
  if (context === null) {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
  }
  if (context.state === 'suspended') context.resume().catch(() => {});
  return context;
}

function blip(freq, dur, type, gain) {
  const c = ac();
  if (c === null) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch {
    // Sound is garnish: a failure never stops the game.
  }
}

export const sound = {
  unlock() {
    ac();
  },
  collect(combo) {
    blip(660 + combo * 90, 0.09, 'sine', 0.12);
  },
  hit() {
    blip(150, 0.25, 'sawtooth', 0.16);
  },
  wave() {
    blip(523, 0.1, 'triangle', 0.1);
    setTimeout(() => blip(784, 0.14, 'triangle', 0.1), 90);
  },
  dash() {
    blip(300, 0.12, 'sine', 0.08);
  },
};
