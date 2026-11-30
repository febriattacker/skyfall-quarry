// All of Riftfall Quarry's sound is synthesized here with WebAudio: no files, no network, nothing to
// load. The browser only allows audio after a gesture, so unlock() is called from the first key or
// click and every later sound is a short envelope over an oscillator or a noise buffer.
export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    const frames = Math.floor(ctx.sampleRate * 0.6);
    noise = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
  }

  function tone({ freq, to, type = 'square', dur = 0.12, gain = 0.15, delay = 0 }) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function hiss({ dur = 0.1, gain = 0.12, filter = 1200, delay = 0 }) {
    if (!ctx || muted || !noise) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = filter;
    band.Q.value = 0.9;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(band).connect(amp).connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    dig(far = false) {
      hiss({ dur: far ? 0.06 : 0.1, gain: far ? 0.05 : 0.1, filter: 900 + Math.random() * 500 });
      tone({ freq: 150 + Math.random() * 40, to: 70, type: 'triangle', dur: 0.09, gain: 0.06 });
    },
    place() {
      tone({ freq: 210, to: 96, type: 'triangle', dur: 0.13, gain: 0.14 });
      hiss({ dur: 0.06, gain: 0.05, filter: 2000 });
    },
    flip(up) {
      tone({ freq: up ? 180 : 520, to: up ? 700 : 150, type: 'sine', dur: 0.28, gain: 0.16 });
      hiss({ dur: 0.24, gain: 0.07, filter: up ? 2400 : 700 });
    },
    shard() {
      tone({ freq: 660, type: 'sine', dur: 0.18, gain: 0.13 });
      tone({ freq: 990, type: 'sine', dur: 0.24, gain: 0.1, delay: 0.07 });
      tone({ freq: 1320, type: 'sine', dur: 0.3, gain: 0.07, delay: 0.14 });
    },
    hurt() {
      tone({ freq: 240, to: 60, type: 'sawtooth', dur: 0.3, gain: 0.16 });
      hiss({ dur: 0.2, gain: 0.1, filter: 500 });
    },
    stormWarn() {
      // Two rising notes, the rift drawing breath before the front breaks.
      tone({ freq: 196, to: 392, type: 'triangle', dur: 0.5, gain: 0.1 });
      hiss({ dur: 0.55, gain: 0.05, filter: 700 });
    },
    stormStart() {
      tone({ freq: 90, to: 55, type: 'sawtooth', dur: 0.9, gain: 0.12 });
      hiss({ dur: 0.9, gain: 0.12, filter: 1800 });
      tone({ freq: 330, to: 660, type: 'sine', dur: 0.4, gain: 0.07, delay: 0.2 });
    },
    stormEnd() {
      tone({ freq: 420, to: 180, type: 'sine', dur: 1, gain: 0.1 });
      hiss({ dur: 0.6, gain: 0.05, filter: 900 });
    },
    bonus() {
      tone({ freq: 880, type: 'sine', dur: 0.12, gain: 0.1 });
      tone({ freq: 1320, type: 'sine', dur: 0.2, gain: 0.08, delay: 0.06 });
    },
    gate() {
      tone({ freq: 392, type: 'sine', dur: 0.4, gain: 0.12 });
      tone({ freq: 587, type: 'sine', dur: 0.5, gain: 0.1, delay: 0.12 });
      tone({ freq: 784, type: 'sine', dur: 0.6, gain: 0.09, delay: 0.24 });
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.5, gain: 0.12, delay: i * 0.13 }));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.4, gain: 0.12, delay: i * 0.15 }));
    },
  };
}
