// Suara sintetis WebAudio — tanpa file audio sama sekali.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let rainNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = 0) {
    const c = ensure();
    if (!c || muted) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo > 0) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  }

  function noise(dur, vol = 0.2, filterFreq = 1200, type = 'lowpass') {
    const c = ensure();
    if (!c || muted) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }

  const api = {
    unlock() {
      ensure();
    },
    setMuted(m) {
      muted = m;
      if (rainNodes) rainNodes.gain.gain.value = m ? 0 : 0.04;
    },
    isMuted() {
      return muted;
    },
    plant() {
      noise(0.08, 0.2, 800);
      tone(330, 0.12, 'sine', 0.12, 420);
    },
    water() {
      noise(0.35, 0.16, 1800, 'bandpass');
      tone(520, 0.2, 'sine', 0.06, 700);
    },
    harvest() {
      tone(523, 0.1, 'triangle', 0.14);
      setTimeout(() => tone(784, 0.12, 'triangle', 0.14), 80);
    },
    coin() {
      tone(988, 0.09, 'sine', 0.14);
      setTimeout(() => tone(1319, 0.14, 'sine', 0.12), 70);
    },
    buy() {
      tone(659, 0.1, 'triangle', 0.13);
      setTimeout(() => tone(880, 0.12, 'triangle', 0.12), 70);
    },
    pest() {
      tone(180, 0.3, 'sawtooth', 0.14, 90);
    },
    chase() {
      noise(0.1, 0.18, 2400, 'bandpass');
    },
    refill() {
      tone(440, 0.15, 'sine', 0.12, 660);
      setTimeout(() => tone(660, 0.15, 'sine', 0.1), 120);
    },
    chime() {
      [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.1), i * 110));
    },
    seasonEnd() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.13), i * 160));
    },
    startRain() {
      const c = ensure();
      if (!c || rainNodes) return;
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        data[i] = last * 3.2;
      }
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 1200;
      const g = c.createGain();
      g.gain.value = muted ? 0 : 0.04;
      src.connect(f).connect(g).connect(c.destination);
      src.start();
      rainNodes = { src, gain: g };
    },
    stopRain() {
      if (!rainNodes) return;
      try {
        rainNodes.src.stop();
      } catch {
        /* sudah berhenti */
      }
      rainNodes = null;
    },
  };
  return api;
}
