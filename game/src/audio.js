// Synthesised sound: every noise is made with the Web Audio API on the spot, so the game ships
// no audio files. Nothing here is required to play; every call fails quietly without audio.

export function createAudio() {
  let ac = null;
  let master = null;
  let noise = null;
  let sweepSrc = null;
  let sweepGain = null;
  let sweepOn = false;
  let muted = false;

  function ensure() {
    if (ac) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.45;
      master.connect(ac.destination);
      const len = Math.floor(ac.sampleRate * 1.2);
      noise = ac.createBuffer(1, len, ac.sampleRate);
      const data = noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = last * 0.72 + white * 0.28;
        data[i] = last;
      }
      return true;
    } catch {
      ac = null;
      return false;
    }
  }

  function unlock() {
    if (!ensure()) return;
    try {
      if (ac.state === 'suspended') ac.resume();
    } catch {
      // ignore
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted || !ensure()) return;
    try {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(gain || 0.15, ac.currentTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g);
      g.connect(master);
      o.start();
      o.stop(ac.currentTime + dur + 0.03);
    } catch {
      // ignore
    }
  }

  function burst(dur, freq, q, gain) {
    if (muted || !ensure()) return;
    try {
      const src = ac.createBufferSource();
      src.buffer = noise;
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ac.createGain();
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start();
      src.stop(ac.currentTime + dur + 0.02);
    } catch {
      // ignore
    }
  }

  function sweep(on) {
    if (on === sweepOn) return;
    sweepOn = on;
    if (muted || !ensure()) return;
    try {
      if (on) {
        sweepSrc = ac.createBufferSource();
        sweepSrc.buffer = noise;
        sweepSrc.loop = true;
        const f = ac.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 1700;
        f.Q.value = 0.9;
        sweepGain = ac.createGain();
        sweepGain.gain.setValueAtTime(0.0001, ac.currentTime);
        sweepGain.gain.exponentialRampToValueAtTime(0.16, ac.currentTime + 0.12);
        sweepSrc.connect(f);
        f.connect(sweepGain);
        sweepGain.connect(master);
        sweepSrc.start();
      } else if (sweepSrc) {
        const s = sweepSrc;
        const g = sweepGain;
        sweepSrc = null;
        sweepGain = null;
        try {
          g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.15);
          s.stop(ac.currentTime + 0.25);
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  }

  return {
    unlock,
    toggleMuted() {
      muted = !muted;
      if (muted) sweep(false);
      return muted;
    },
    isMuted() {
      return muted;
    },
    release(speed) {
      burst(0.32, 520 + speed * 60, 0.7, 0.22);
      tone(190, 0.18, 'sine', 0.06, 120);
    },
    hit(strength) {
      const g = Math.min(0.5, 0.12 + strength * 0.1);
      burst(0.09, 2400, 1.4, g);
      tone(620 + Math.min(400, strength * 60), 0.07, 'triangle', 0.10, 380);
    },
    drop() {
      burst(0.16, 340, 1.0, 0.07);
    },
    out() {
      tone(260, 0.22, 'sine', 0.09, 150);
    },
    chime() {
      tone(660, 0.35, 'sine', 0.10);
      setTimeout(() => tone(880, 0.4, 'sine', 0.09), 110);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.11), i * 120));
    },
    click() {
      tone(880, 0.06, 'triangle', 0.08);
    },
    sweep,
  };
}
