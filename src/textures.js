window.Starfall3D = window.Starfall3D || {};

(function () {
  const cache = {};

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  // Deep space nebula equirectangular skybox texture
  function skyTexture() {
    if (cache.sky) return cache.sky;
    const c = makeCanvas(2048, 1024);
    const g = c.getContext("2d");
    const r = rng(4242);

    const bg = g.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0, "#02050c");
    bg.addColorStop(0.45, "#060d1f");
    bg.addColorStop(0.55, "#091026");
    bg.addColorStop(1, "#02040a");
    g.fillStyle = bg;
    g.fillRect(0, 0, 2048, 1024);

    // Milky way diagonal dust band
    g.save();
    g.translate(1024, 512);
    g.rotate(-0.26);
    for (let i = 0; i < 42; i++) {
      const x = (r() - 0.5) * 2400;
      const y = (r() - 0.5) * 320;
      const rad = 140 + r() * 280;
      const grad = g.createRadialGradient(x, y, 10, x, y, rad);
      const colors = [
        "rgba(42, 98, 188, 0.13)",
        "rgba(128, 62, 178, 0.11)",
        "rgba(32, 152, 168, 0.10)",
        "rgba(204, 98, 118, 0.08)",
        "rgba(255, 198, 128, 0.06)"
      ];
      grad.addColorStop(0, colors[Math.floor(r() * colors.length)]);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Rich crisp star clusters
    for (let i = 0; i < 4200; i++) {
      const x = r() * 2048;
      const y = r() * 1024;
      const sz = r() < 0.9 ? 0.6 + r() * 1.1 : 1.5 + r() * 1.5;
      const alpha = 0.35 + r() * 0.65;
      g.fillStyle =
        r() < 0.18
          ? `rgba(155,212,255,${alpha})`
          : r() < 0.3
          ? `rgba(255,222,175,${alpha})`
          : `rgba(242,247,255,${alpha})`;
      g.beginPath();
      g.arc(x, y, sz, 0, Math.PI * 2);
      g.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    cache.sky = tex;
    return tex;
  }

  // PBR Rocky Surface + Bump map for flat asteroid mesas
  function rockTextures(biomeKey, baseHex, darkHex, accentHex, seed = 101) {
    const key = "rock_" + biomeKey;
    if (cache[key]) return cache[key];
    const r = rng(seed);
    const sz = 512;

    const diff = makeCanvas(sz, sz);
    const dg = diff.getContext("2d");
    dg.fillStyle = baseHex;
    dg.fillRect(0, 0, sz, sz);

    const bump = makeCanvas(sz, sz);
    const bg = bump.getContext("2d");
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, sz, sz);

    // Broad mottled rock patches
    for (let i = 0; i < 90; i++) {
      const x = r() * sz;
      const y = r() * sz;
      const rad = 22 + r() * 78;
      const gr = dg.createRadialGradient(x, y, 2, x, y, rad);
      const isDark = r() < 0.55;
      gr.addColorStop(0, isDark ? darkHex : "rgba(255,255,255,0.09)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      dg.globalAlpha = 0.25 + r() * 0.22;
      dg.fillStyle = gr;
      dg.beginPath();
      dg.arc(x, y, rad, 0, Math.PI * 2);
      dg.fill();

      const bgr = bg.createRadialGradient(x, y, 2, x, y, rad);
      bgr.addColorStop(0, isDark ? "rgba(40,40,40,0.45)" : "rgba(215,215,215,0.4)");
      bgr.addColorStop(1, "rgba(128,128,128,0)");
      bg.fillStyle = bgr;
      bg.beginPath();
      bg.arc(x, y, rad, 0, Math.PI * 2);
      bg.fill();
    }
    dg.globalAlpha = 1;

    // Fine rocky grit
    for (let i = 0; i < 2600; i++) {
      const x = r() * sz;
      const y = r() * sz;
      const s = 1 + r() * 3.2;
      dg.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.16)" : "rgba(255,255,255,0.08)";
      dg.fillRect(x, y, s, s);
      bg.fillStyle = r() < 0.5 ? "rgba(70,70,70,0.3)" : "rgba(195,195,195,0.28)";
      bg.fillRect(x, y, s, s);
    }

    // Impact craters with rim lighting
    for (let i = 0; i < 11; i++) {
      const x = r() * sz;
      const y = r() * sz;
      const rad = 12 + r() * 30;
      dg.fillStyle = "rgba(0,0,0,0.26)";
      dg.beginPath();
      dg.arc(x, y, rad, 0, Math.PI * 2);
      dg.fill();
      dg.strokeStyle = "rgba(255,255,255,0.13)";
      dg.lineWidth = 2.5;
      dg.beginPath();
      dg.arc(x, y, rad + 1.5, Math.PI * 0.9, Math.PI * 2.1);
      dg.stroke();

      bg.fillStyle = "rgba(28,28,28,0.7)";
      bg.beginPath();
      bg.arc(x, y, rad * 0.9, 0, Math.PI * 2);
      bg.fill();
      bg.strokeStyle = "rgba(235,235,235,0.65)";
      bg.lineWidth = 4;
      bg.beginPath();
      bg.arc(x, y, rad + 1, 0, Math.PI * 2);
      bg.stroke();
    }

    // Subtle mineral fractures
    dg.strokeStyle = accentHex;
    dg.globalAlpha = 0.22;
    dg.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      let x = r() * sz;
      let y = r() * sz;
      dg.beginPath();
      dg.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (r() - 0.5) * 80;
        y += (r() - 0.5) * 80;
        dg.lineTo(x, y);
      }
      dg.stroke();
    }
    dg.globalAlpha = 1;

    const map = new THREE.CanvasTexture(diff);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(0.055, 0.055);
    map.encoding = THREE.sRGBEncoding;

    const bumpMap = new THREE.CanvasTexture(bump);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(0.055, 0.055);

    cache[key] = { map, bumpMap };
    return cache[key];
  }

  // Brushed hull armor panel texture for VANGUARD-01 ship
  function hullTexture() {
    if (cache.hull) return cache.hull;
    const sz = 512;
    const c = makeCanvas(sz, sz);
    const g = c.getContext("2d");

    g.fillStyle = "#cfdced";
    g.fillRect(0, 0, sz, sz);

    // Subtle brushed streaks
    for (let i = 0; i < 160; i++) {
      g.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(30,50,75,0.06)";
      g.fillRect(0, (i / 160) * sz, sz, 2);
    }

    // Panel grid seams
    g.strokeStyle = "rgba(42, 65, 92, 0.55)";
    g.lineWidth = 3;
    [0, 128, 256, 384, 512].forEach((p) => {
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, sz);
      g.stroke();
      g.beginPath();
      g.moveTo(0, p);
      g.lineTo(sz, p);
      g.stroke();
    });

    // Accent racing stripe
    g.fillStyle = "#29b9f2";
    g.fillRect(0, 210, sz, 24);
    g.fillStyle = "#ffbe4d";
    g.fillRect(0, 238, sz, 7);

    // Rivets
    g.fillStyle = "rgba(20, 35, 55, 0.5)";
    for (let y = 16; y < sz; y += 128) {
      for (let x = 16; x < sz; x += 32) {
        g.beginPath();
        g.arc(x, y, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.encoding = THREE.sRGBEncoding;
    cache.hull = map;
    return map;
  }

  // Repair / Landing Pad texture on Haven Dock
  function padTexture() {
    if (cache.pad) return cache.pad;
    const sz = 512;
    const c = makeCanvas(sz, sz);
    const g = c.getContext("2d");
    const m = sz / 2;

    g.clearRect(0, 0, sz, sz);
    const bg = g.createRadialGradient(m, m, 20, m, m, 240);
    bg.addColorStop(0, "rgba(78, 255, 163, 0.34)");
    bg.addColorStop(0.75, "rgba(78, 255, 163, 0.14)");
    bg.addColorStop(1, "rgba(78, 255, 163, 0)");
    g.fillStyle = bg;
    g.beginPath();
    g.arc(m, m, 240, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = "#4effa3";
    g.lineWidth = 10;
    g.beginPath();
    g.arc(m, m, 210, 0, Math.PI * 2);
    g.stroke();

    g.setLineDash([28, 20]);
    g.lineWidth = 7;
    g.beginPath();
    g.arc(m, m, 160, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    g.fillStyle = "#4effa3";
    g.fillRect(m - 18, m - 74, 36, 148);
    g.fillRect(m - 74, m - 18, 148, 36);

    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    cache.pad = map;
    return map;
  }

  // Banded Gas Giant texture
  function planetTexture() {
    if (cache.planet) return cache.planet;
    const c = makeCanvas(1024, 512);
    const g = c.getContext("2d");
    const r = rng(9001);

    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#1c3556");
    grad.addColorStop(0.18, "#2b5e87");
    grad.addColorStop(0.32, "#6a91b8");
    grad.addColorStop(0.46, "#365f82");
    grad.addColorStop(0.58, "#88a4c2");
    grad.addColorStop(0.74, "#2d4c73");
    grad.addColorStop(1, "#14243b");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 65; i++) {
      const y = r() * 512;
      const h = 4 + r() * 22;
      g.fillStyle = r() < 0.5 ? "rgba(255, 224, 178, 0.08)" : "rgba(18, 32, 56, 0.14)";
      g.fillRect(0, y, 1024, h);
    }

    // Soft storm oval
    const sg = g.createRadialGradient(340, 295, 5, 340, 295, 62);
    sg.addColorStop(0, "rgba(255, 194, 130, 0.52)");
    sg.addColorStop(1, "rgba(255, 194, 130, 0)");
    g.fillStyle = sg;
    g.beginPath();
    g.ellipse(340, 295, 64, 30, 0, 0, Math.PI * 2);
    g.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    cache.planet = tex;
    return tex;
  }

  function ringTexture() {
    if (cache.ring) return cache.ring;
    const c = makeCanvas(512, 32);
    const g = c.getContext("2d");
    const r = rng(777);
    for (let x = 0; x < 512; x++) {
      const t = x / 512;
      const edge = Math.sin(t * Math.PI);
      const band = 0.5 + 0.5 * Math.sin(t * 48) * 0.4 + 0.3 * Math.sin(t * 140);
      const a = Math.max(0, edge * (0.18 + band * 0.48) * (t > 0.58 && t < 0.63 ? 0.15 : 1));
      const warm = 175 + Math.floor(r() * 45);
      g.fillStyle = `rgba(${warm}, ${warm + 10}, 235, ${a.toFixed(3)})`;
      g.fillRect(x, 0, 1, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    cache.ring = tex;
    return tex;
  }

  function crateTexture() {
    if (cache.crate) return cache.crate;
    const sz = 256;
    const c = makeCanvas(sz, sz);
    const g = c.getContext("2d");
    g.fillStyle = "#2b394c";
    g.fillRect(0, 0, sz, sz);
    g.strokeStyle = "#ffbe4d";
    g.lineWidth = 14;
    g.strokeRect(10, 10, sz - 20, sz - 20);
    g.strokeStyle = "rgba(255,190,77,0.45)";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(28, 28);
    g.lineTo(sz - 28, sz - 28);
    g.moveTo(sz - 28, 28);
    g.lineTo(28, sz - 28);
    g.stroke();
    g.fillStyle = "#ffbe4d";
    g.fillRect(92, 114, 72, 28);
    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    cache.crate = map;
    return map;
  }

  function glowSprite() {
    if (cache.glow) return cache.glow;
    const c = makeCanvas(128, 128);
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.28, "rgba(255,255,255,0.65)");
    gr.addColorStop(0.6, "rgba(255,255,255,0.18)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    cache.glow = tex;
    return tex;
  }

  window.Starfall3D.Textures = {
    skyTexture,
    rockTextures,
    hullTexture,
    padTexture,
    planetTexture,
    ringTexture,
    crateTexture,
    glowSprite
  };
})();
