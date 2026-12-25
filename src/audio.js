window.Starfall3D = window.Starfall3D || {};

(function () {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  let jetGain = null;
  let jetFilter = null;
  let ambientStarted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = ctx.sampleRate * 1.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      startJet();
      startAmbient();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function startJet() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    jetFilter = ctx.createBiquadFilter();
    jetFilter.type = "bandpass";
    jetFilter.frequency.value = 500;
    jetFilter.Q.value = 1.1;
    jetGain = ctx.createGain();
    jetGain.gain.value = 0;
    src.connect(jetFilter);
    jetFilter.connect(jetGain);
    jetGain.connect(ctx.destination);
    src.start();
  }

  function startAmbient() {
    if (ambientStarted) return;
    ambientStarted = true;
    try {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = "sine";
      o2.type = "triangle";
      o1.frequency.value = 44;
      o2.frequency.value = 66.2;
      f.type = "lowpass";
      f.frequency.value = 135;
      g.gain.value = 0.03;
      o1.connect(f);
      o2.connect(f);
      f.connect(g);
      g.connect(ctx.destination);
      o1.start();
      o2.start();
    } catch (_) {}
  }

  function tone(type, f1, f2, dur, vol, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function burst(dur, freq, q, vol, type = "bandpass") {
    const c = ensure();
    if (!c || !noiseBuf) return;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(c.destination);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  window.Starfall3D.Audio = {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted && jetGain && ctx) jetGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      return muted;
    },
    setThruster(intensity) {
      if (!ctx || !jetGain) return;
      jetGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.09, intensity * 0.085), ctx.currentTime, 0.05);
      if (jetFilter) jetFilter.frequency.setTargetAtTime(340 + intensity * 680, ctx.currentTime, 0.06);
    },
    shipLaser() { tone("triangle", 860 + Math.random() * 90, 310, 0.08, 0.05); },
    pulse() { tone("sawtooth", 440 + Math.random() * 35, 130, 0.09, 0.08); burst(0.05, 1900, 1.4, 0.045); },
    shotgun() { tone("sawtooth", 185, 38, 0.24, 0.15); burst(0.2, 680, 0.6, 0.19, "lowpass"); },
    rail() { tone("sawtooth", 1040, 56, 0.36, 0.13); tone("square", 230, 46, 0.28, 0.09); burst(0.25, 2400, 0.9, 0.14); },
    nova() { tone("sine", 260, 72, 0.28, 0.15); burst(0.16, 480, 0.8, 0.09, "lowpass"); },
    arc() { tone("square", 640 + Math.random() * 360, 1320, 0.075, 0.055); burst(0.08, 3600, 2.2, 0.05); },
    vortex() { tone("sine", 130, 540, 0.3, 0.12); tone("triangle", 90, 240, 0.36, 0.08, 0.05); },
    grappleFire() { tone("triangle", 520, 1520, 0.12, 0.1); burst(0.09, 2800, 1.7, 0.065); },
    grappleLatch() { tone("square", 300, 145, 0.065, 0.09); tone("sine", 1020, 640, 0.08, 0.08, 0.02); },
    grappleRelease() { tone("sine", 460, 240, 0.06, 0.045); },
    ricochet() { tone("sine", 1680 + Math.random() * 480, 900, 0.06, 0.048); },
    hit() { tone("triangle", 340 + Math.random() * 70, 115, 0.055, 0.055); },
    step() { burst(0.045, 380 + Math.random() * 140, 1.6, 0.032, "lowpass"); },
    explosion(big = false) {
      burst(big ? 0.62 : 0.34, big ? 260 : 420, 0.5, big ? 0.25 : 0.16, "lowpass");
      tone("sawtooth", big ? 105 : 148, 26, big ? 0.56 : 0.3, big ? 0.17 : 0.11);
    },
    ping(n = 1) {
      tone("sine", 880, 1320, 0.24, 0.11);
      tone("sine", 1320, 1760, 0.36, 0.065, 0.09);
      const count = Math.min(n, 4);
      for (let i = 0; i < count; i++) {
        tone("triangle", 1175 + i * 165, 1175 + i * 165, 0.09, 0.048, 0.18 + i * 0.07);
      }
    },
    bookmark(added = true) {
      if (added) {
        tone("sine", 560, 840, 0.09, 0.075);
        tone("sine", 840, 1120, 0.12, 0.06, 0.055);
      } else {
        tone("sine", 620, 380, 0.1, 0.065);
      }
    },
    airlock(exiting = true) {
      burst(0.26, exiting ? 1400 : 880, 1.2, 0.11);
      tone("sine", exiting ? 310 : 185, exiting ? 160 : 350, 0.2, 0.085);
    },
    pickup() { tone("sine", 660, 990, 0.11, 0.075); tone("sine", 990, 1320, 0.14, 0.055, 0.06); },
    wheelTick() { tone("sine", 700, 790, 0.035, 0.035); },
    camToggle() { tone("sine", 540, 810, 0.08, 0.065); },
    sectorClear() { [523, 659, 784, 1046].forEach((n, i) => tone("triangle", n, n * 1.01, 0.3, 0.085, i * 0.09)); },
    playerHurt() { tone("sawtooth", 140, 68, 0.14, 0.1); burst(0.1, 500, 1.0, 0.08, "lowpass"); }
  };
})();
