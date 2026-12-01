// Tiny synthesized sound effects (WebAudio oscillators, no audio files):
// a chop thock, a pickup chirp, a craft chime, a hurt thud and a wolf growl.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }
  return {
    chop() { tone(140, 0.09, 'triangle', 0.18, 70); },
    pickup() { tone(660, 0.1, 'sine', 0.14, 990); },
    craft() { tone(523, 0.12, 'sine', 0.16); setTimeout(() => tone(784, 0.16, 'sine', 0.16), 90); },
    hurt() { tone(110, 0.22, 'sawtooth', 0.2, 55); },
    wolf() { tone(90, 0.5, 'sawtooth', 0.1, 60); },
    win() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.16), i * 120)); },
  };
}
