// Every sound is synthesised with WebAudio: soft stone footsteps, a brass key's chime, the
// gate grinding open, a wisp's cold sigh and the stair-of-light chord. No audio files ship.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (context === null) {
      const Factory = window.AudioContext || window.webkitAudioContext;
      if (Factory) context = new Factory();
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, seconds, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + seconds);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noiseBurst(seconds, gain, filterFreq) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
  }

  return {
    unlock() { ensureContext(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    footstep() { noiseBurst(0.07, 0.05, 700); },
    bump() { tone(90, 0.12, { type: 'triangle', gain: 0.10, slideTo: 55 }); },
    gem() { tone(1318, 0.18, { gain: 0.08 }); tone(1975, 0.24, { gain: 0.06, delay: 0.05 }); },
    key() { tone(880, 0.16, { type: 'triangle', gain: 0.12 }); tone(1174, 0.28, { type: 'triangle', gain: 0.12, delay: 0.09 }); },
    flask() { tone(520, 0.2, { gain: 0.09, slideTo: 780 }); },
    gateOpen() { noiseBurst(0.7, 0.16, 320); tone(65, 0.7, { type: 'sawtooth', gain: 0.05, slideTo: 49 }); },
    wispHit() { tone(740, 0.5, { gain: 0.11, slideTo: 180 }); noiseBurst(0.35, 0.07, 1400); },
    shrine() { tone(659, 0.3, { gain: 0.07 }); tone(988, 0.4, { gain: 0.07, delay: 0.08 }); },
    levelClear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.11, delay: i * 0.11 })); },
    victory() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.8, { type: 'triangle', gain: 0.11, delay: i * 0.14 })); },
  };
}
