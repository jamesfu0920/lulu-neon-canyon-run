// Synthesized sound, no audio files: a twin-engine hum that follows the throttle,
// pentatonic chimes that climb with the combo, weather and impact noise, and short
// stings for sectors, touchdown and the crash. Everything is created lazily on the
// first user gesture, as browsers require, and M mutes the lot.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // Engine: two detuned saws through a low-pass, pitch and level set by speed.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    sub.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function noise(seconds, gain = 0.2, freq = 900) {
    if (!ensure()) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    source.connect(filter);
    filter.connect(g);
    g.connect(master);
    source.start();
  }

  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

  return {
    /** Call from a user gesture so the context may start. */
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    get muted() {
      return muted;
    },
    /** Engine hum follows speed and boost; silent when not flying. */
    engine(speedKt, boosting, flying) {
      if (!ctx || !engineOsc) return;
      const t = ctx.currentTime;
      const target = flying ? 0.035 + (boosting ? 0.03 : 0) : 0;
      engineGain.gain.setTargetAtTime(target, t, 0.12);
      engineOsc.frequency.setTargetAtTime(62 + speedKt * 0.42, t, 0.12);
    },
    gate(combo, perfect) {
      const note = SCALE[Math.min(SCALE.length - 1, Math.max(0, combo - 1))];
      tone(note, 0.32, 'sine', 0.18);
      tone(note * 2, 0.22, 'sine', 0.07, 0.02);
      if (perfect) {
        tone(note * 1.5, 0.4, 'triangle', 0.14, 0.07);
        tone(note * 3, 0.3, 'sine', 0.06, 0.1);
      }
    },
    miss() {
      tone(220, 0.28, 'triangle', 0.12, 0, 147);
    },
    hit() {
      noise(0.32, 0.3, 700);
      tone(82, 0.4, 'sine', 0.26, 0, 44);
    },
    wall() {
      noise(0.5, 0.16, 2400);
      tone(392, 0.5, 'triangle', 0.12, 0, 784);
    },
    sector() {
      [392, 523.25, 659.25].forEach((f, i) => tone(f, 0.42, 'triangle', 0.15, i * 0.11));
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.6, 'triangle', 0.16, i * 0.14));
      noise(0.8, 0.05, 1200);
    },
    crash() {
      noise(0.9, 0.4, 500);
      tone(110, 1.1, 'sawtooth', 0.18, 0, 36);
    },
    warning() {
      tone(880, 0.14, 'square', 0.05);
      tone(880, 0.14, 'square', 0.05, 0.2);
    },
  };
}
