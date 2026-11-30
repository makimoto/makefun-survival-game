// Tiny WebAudio sounds, all synthesised — no audio files, no network.
// One short voice per kind of event: a pickup blip, a craft knock, a bite
// thud, a cook sizzle, and the beacon's low chime when it relights.

export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    pickup() { tone(660, 0.09, 'triangle', 0.07, 240); },
    build() { tone(180, 0.12, 'square', 0.06, -60); setTimeout(() => tone(240, 0.1, 'square', 0.05, -40), 70); },
    hit() { tone(110, 0.2, 'sawtooth', 0.1, -50); },
    eat() { tone(420, 0.1, 'triangle', 0.06, 120); },
    cook() { tone(900, 0.16, 'sine', 0.03, -500); },
    win() { tone(392, 0.3, 'sine', 0.08); setTimeout(() => tone(523, 0.3, 'sine', 0.08), 160); setTimeout(() => tone(784, 0.5, 'sine', 0.09), 320); },
  };
}
