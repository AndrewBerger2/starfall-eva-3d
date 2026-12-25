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

  // Spellbreak-inspired painterly sunset-aurora cosmic nebula skybox!
  function skyTexture() {
    if (cache.sky) return cache.sky;
    const c = makeCanvas(2048, 1024);
    const g = c.getContext("2d");
    const r = rng(4242);

    const bg = g.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0, "#0b0f26");
    bg.addColorStop(0.28, "#181d48");
    bg.addColorStop(0.5, "#2b2154");
    bg.addColorStop(0.68, "#172c4e");
    bg.addColorStop(1, "#090f22");
    g.fillStyle = bg;
    g.fillRect(0, 0, 2048, 1024);

    // Sweeping painterly aurora & sunset gas bands
    g.save();
    g.translate(1024, 512);
    g.rotate(-0.2);
    const palette = [
      "rgba(42, 208, 224, 0.22)",
      "rgba(164, 88, 245, 0.20)",
      "rgba(255, 134, 96, 0.17)",
      "rgba(255, 198, 108, 0.15)",
      "rgba(72, 148, 255, 0.18)"
    ];
    for (let i = 0; i < 74; i++) {
      const x = (r() - 0.5) * 2600;
      const y = (r() - 0.5) * 440;
      const rad = 120 + r() * 320;
      const grad = g.createRadialGradient(x, y, 8, x, y, rad);
      grad.addColorStop(0, palette[Math.floor(r() * palette.length)]);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Stylized glowing stars
    for (let i = 0; i < 4200; i++) {
      const x = r() * 2048;
      const y = r() * 1024;
      const sz = r() < 0.9 ? 0.7 + r() * 1.1 : 1.7 + r() * 2.0;
      const alpha = 0.4 + r() * 0.6;
      g.fillStyle =
        r() < 0.22
          ? `rgba(128,242,255,${alpha})`
          : r() < 0.36
          ? `rgba(255,222,150,${alpha})`
          : r() < 0.45
          ? `rgba(255,156,210,${alpha})`
          : `rgba(248,250,255,${alpha})`;
      g.beginPath();
      g.arc(x, y, sz, 0, Math.PI * 2);
      g.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    cache.sky = tex;
    return tex;
  }

  // Space reflection environment map for metallic ship, visor, armor, and weapons!
  function buildEnvMap(renderer) {
    if (cache.env) return cache.env;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const c = makeCanvas(512, 256);
    const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, "#1d3866");
    bg.addColorStop(0.45, "#0f1e38");
    bg.addColorStop(0.55, "#191c34");
    bg.addColorStop(1, "#0a0f1d");
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 256);

    const lights = [
      { x: 110, y: 78, r: 58, col: "rgba(255, 232, 188, 0.95)" },
      { x: 370, y: 110, r: 66, col: "rgba(88, 200, 255, 0.72)" },
      { x: 240, y: 40, r: 52, col: "rgba(182, 132, 255, 0.42)" },
      { x: 60, y: 190, r: 50, col: "rgba(78, 255, 190, 0.25)" }
    ];
    lights.forEach((l) => {
      const gr = g.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r);
      gr.addColorStop(0, l.col);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 512, 256);
    });

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const envRT = pmrem.fromEquirectangular(tex);
    tex.dispose();
    pmrem.dispose();
    cache.env = envRT.texture;
    return cache.env;
  }

  // PBR Rocky Surface + Bump + Roughness map for flat asteroid mesas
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

    const rough = makeCanvas(sz, sz);
    const rg = rough.getContext("2d");
    rg.fillStyle = "#d8d8d8";
    rg.fillRect(0, 0, sz, sz);

    for (let i = 0; i < 110; i++) {
      const x = r() * sz;
      const y = r() * sz;
      const rad = 20 + r() * 82;
      const isDark = r() < 0.55;
      const gr = dg.createRadialGradient(x, y, 2, x, y, rad);
      gr.addColorStop(0, isDark ? darkHex : "rgba(255,255,255,0.12)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      dg.globalAlpha = 0.28 + r() * 0.24;
      dg.fillStyle = gr;
      dg.beginPath();
      dg.arc(x, y, rad, 0, Math.PI * 2);
      dg.fill();

      const bgr = bg.createRadialGradient(x, y, 2, x, y, rad);
      bgr.addColorStop(0, isDark ? "rgba(32,32,32,0.52)" : "rgba(225,225,225,0.45)");
      bgr.addColorStop(1, "rgba(128,128,128,0)");
      bg.fillStyle = bgr;
      bg.beginPath();
      bg.arc(x, y, rad, 0, Math.PI * 2);
      bg.fill();
    }
    dg.globalAlpha = 1;

    for (let i = 0; i < 3600; i++) {
      const x = r() * sz;
      const y = r() * sz;
      const s = 1 + r() * 3.0;
      dg.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.1)";
      dg.fillRect(x, y, s, s);
      bg.fillStyle = r() < 0.5 ? "rgba(65,65,65,0.34)" : "rgba(205,205,205,0.32)";
      bg.fillRect(x, y, s, s);
      if (r() < 0.08) {
        rg.fillStyle = "#555555";
        rg.fillRect(x, y, s * 1.4, s * 1.4);
      }
    }

    for (let i = 0; i < 13; i++) {
      const x = r() * sz;
      const y = r() * sz;
      const rad = 11 + r() * 32;
      dg.fillStyle = "rgba(0,0,0,0.3)";
      dg.beginPath();
      dg.arc(x, y, rad, 0, Math.PI * 2);
      dg.fill();
      dg.strokeStyle = "rgba(255,255,255,0.16)";
      dg.lineWidth = 2.6;
      dg.beginPath();
      dg.arc(x, y, rad + 1.5, Math.PI * 0.85, Math.PI * 2.15);
      dg.stroke();

      bg.fillStyle = "rgba(22,22,22,0.75)";
      bg.beginPath();
      bg.arc(x, y, rad * 0.9, 0, Math.PI * 2);
      bg.fill();
      bg.strokeStyle = "rgba(240,240,240,0.75)";
      bg.lineWidth = 4.5;
      bg.beginPath();
      bg.arc(x, y, rad + 1.2, 0, Math.PI * 2);
      bg.stroke();
    }

    dg.strokeStyle = accentHex;
    dg.globalAlpha = 0.28;
    dg.lineWidth = 1.8;
    for (let i = 0; i < 10; i++) {
      let x = r() * sz;
      let y = r() * sz;
      dg.beginPath();
      dg.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 78;
        y += (r() - 0.5) * 78;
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

    const roughnessMap = new THREE.CanvasTexture(rough);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(0.055, 0.055);

    cache[key] = { map, bumpMap, roughnessMap };
    return cache[key];
  }

  function hullMaps() {
    if (cache.hullMaps) return cache.hullMaps;
    const sz = 512;
    const diff = makeCanvas(sz, sz);
    const g = diff.getContext("2d");
    const bump = makeCanvas(sz, sz);
    const bg = bump.getContext("2d");
    const rough = makeCanvas(sz, sz);
    const rg = rough.getContext("2d");

    g.fillStyle = "#cbd8e6"; g.fillRect(0, 0, sz, sz);
    bg.fillStyle = "#a0a0a0"; bg.fillRect(0, 0, sz, sz);
    rg.fillStyle = "#525252"; rg.fillRect(0, 0, sz, sz);

    // Directional brushed titanium micro-grain
    for (let i = 0; i < 240; i++) {
      g.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.08)" : "rgba(20,38,64,0.07)";
      g.fillRect(0, (i / 240) * sz, sz, 2);
      rg.fillStyle = i % 3 === 0 ? "#424242" : "#666666";
      rg.fillRect(0, (i / 240) * sz, sz, 2);
    }

    // Distinct tonal armor plates for hard-surface realism
    const plates = [
      [12, 12, 108, 104, "rgba(38,62,92,0.16)"],
      [140, 12, 104, 104, "rgba(255,255,255,0.1)"],
      [268, 140, 112, 92, "rgba(28,48,74,0.2)"],
      [140, 268, 104, 116, "rgba(42,66,96,0.14)"],
      [392, 268, 108, 108, "rgba(20,36,56,0.22)"]
    ];
    plates.forEach(([x, y, w, h, col]) => {
      g.fillStyle = col; g.fillRect(x, y, w, h);
      bg.fillStyle = "#b8b8b8"; bg.fillRect(x + 2, y + 2, w - 4, h - 4);
      rg.fillStyle = "#484848"; rg.fillRect(x, y, w, h);
    });

    // Recessed panel seams (strong bump groove!)
    g.strokeStyle = "rgba(22, 36, 56, 0.72)"; g.lineWidth = 3.5;
    bg.strokeStyle = "#222222"; bg.lineWidth = 5;
    rg.strokeStyle = "#c8c8c8"; rg.lineWidth = 4;
    [0, 128, 256, 384, 512].forEach((p) => {
      [g, bg, rg].forEach((ctx) => {
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, sz); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(sz, p); ctx.stroke();
      });
    });

    // Squad livery stripe + micro-weathering along seams
    g.fillStyle = "#1fb8f0"; g.fillRect(0, 206, sz, 28);
    g.fillStyle = "#ffbe4d"; g.fillRect(0, 238, sz, 8);
    for (let y = 16; y < sz; y += 128) {
      for (let x = 16; x < sz; x += 32) {
        g.fillStyle = "rgba(18, 32, 50, 0.6)";
        g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill();
        bg.fillStyle = "#e8e8e8";
        bg.beginPath(); bg.arc(x, y, 2.6, 0, Math.PI * 2); bg.fill();
      }
    }

    const map = new THREE.CanvasTexture(diff);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(bump);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    const roughnessMap = new THREE.CanvasTexture(rough);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

    cache.hullMaps = { map, bumpMap, roughnessMap };
    cache.hull = map;
    return cache.hullMaps;
  }

  function hullTexture() {
    return hullMaps().map;
  }

  function cockpitDashTexture() {
    if (cache.dash) return cache.dash;
    const c = makeCanvas(512, 160);
    const g = c.getContext("2d");
    g.fillStyle = "#081220"; g.fillRect(0, 0, 512, 160);
    // Left radar panel
    g.strokeStyle = "#4de1ff"; g.lineWidth = 2;
    g.beginPath(); g.arc(92, 80, 52, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(92, 80, 28, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#4effa3"; g.beginPath(); g.arc(108, 62, 5, 0, Math.PI * 2); g.fill();
    // Center artificial horizon
    g.strokeStyle = "#ffbe4d"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(200, 80); g.lineTo(312, 80); g.stroke();
    g.strokeStyle = "rgba(77,225,255,0.65)"; g.lineWidth = 2;
    [48, 64, 96, 112].forEach((y) => {
      g.beginPath(); g.moveTo(222, y); g.lineTo(290, y); g.stroke();
    });
    // Right power bars
    [358, 382, 406, 430, 454].forEach((x, i) => {
      g.fillStyle = i < 3 ? "#4de1ff" : "#ffbe4d";
      const h = 36 + (i % 3) * 24;
      g.fillRect(x, 126 - h, 14, h);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    cache.dash = tex;
    return tex;
  }

  function padTexture() {
    if (cache.pad) return cache.pad;
    const sz = 512;
    const c = makeCanvas(sz, sz);
    const g = c.getContext("2d");
    const m = sz / 2;

    g.clearRect(0, 0, sz, sz);
    const bg = g.createRadialGradient(m, m, 18, m, m, 242);
    bg.addColorStop(0, "rgba(78, 255, 163, 0.44)");
    bg.addColorStop(0.7, "rgba(78, 255, 163, 0.16)");
    bg.addColorStop(1, "rgba(78, 255, 163, 0)");
    g.fillStyle = bg;
    g.beginPath(); g.arc(m, m, 242, 0, Math.PI * 2); g.fill();

    g.strokeStyle = "#4effa3";
    g.lineWidth = 11;
    g.beginPath(); g.arc(m, m, 212, 0, Math.PI * 2); g.stroke();

    g.setLineDash([28, 18]);
    g.lineWidth = 7;
    g.beginPath(); g.arc(m, m, 162, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);

    g.fillStyle = "#5effb0";
    g.fillRect(m - 19, m - 76, 38, 152);
    g.fillRect(m - 76, m - 19, 152, 38);

    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    cache.pad = map;
    return map;
  }

  function planetTexture() {
    if (cache.planet) return cache.planet;
    const c = makeCanvas(1024, 512);
    const g = c.getContext("2d");
    const r = rng(9001);

    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#14294a");
    grad.addColorStop(0.16, "#275d8a");
    grad.addColorStop(0.3, "#7aa2c9");
    grad.addColorStop(0.45, "#335e86");
    grad.addColorStop(0.58, "#9cb8d4");
    grad.addColorStop(0.75, "#284c75");
    grad.addColorStop(1, "#102036");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 85; i++) {
      const y = r() * 512;
      const h = 3 + r() * 22;
      g.fillStyle = r() < 0.5 ? "rgba(255, 224, 178, 0.1)" : "rgba(12, 26, 48, 0.16)";
      g.fillRect(0, y, 1024, h);
    }
    const sg = g.createRadialGradient(340, 295, 5, 340, 295, 68);
    sg.addColorStop(0, "rgba(255, 198, 134, 0.62)");
    sg.addColorStop(0.6, "rgba(220, 134, 96, 0.28)");
    sg.addColorStop(1, "rgba(255, 194, 130, 0)");
    g.fillStyle = sg;
    g.beginPath(); g.ellipse(340, 295, 70, 32, 0, 0, Math.PI * 2); g.fill();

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
      const band = 0.5 + 0.5 * Math.sin(t * 52) * 0.4 + 0.32 * Math.sin(t * 155);
      const gap = t > 0.56 && t < 0.62 ? 0.1 : 1;
      const a = Math.max(0, edge * (0.2 + band * 0.54) * gap);
      const warm = 180 + Math.floor(r() * 48);
      g.fillStyle = `rgba(${warm}, ${Math.min(255, warm + 12)}, 240, ${a.toFixed(3)})`;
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
    g.fillStyle = "#263649";
    g.fillRect(0, 0, sz, sz);
    g.strokeStyle = "#ffbe4d";
    g.lineWidth = 14;
    g.strokeRect(10, 10, sz - 20, sz - 20);
    g.strokeStyle = "rgba(255,190,77,0.45)";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(28, 28); g.lineTo(sz - 28, sz - 28);
    g.moveTo(sz - 28, 28); g.lineTo(28, sz - 28);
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
    const gr = g.createRadialGradient(64, 64, 1, 64, 64, 62);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.22, "rgba(255,255,255,0.72)");
    gr.addColorStop(0.52, "rgba(255,255,255,0.22)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    cache.glow = tex;
    return tex;
  }

  function createAtmosphereMaterial(colorHex = 0x55caff, intensity = 1.15, power = 3.2) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uIntensity: { value: intensity },
        uPower: { value: power }
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uPower;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(max(0.0, 1.0 - max(0.0, dot(vNormal, vViewDir))), uPower);
          gl_FragColor = vec4(uColor, rim * uIntensity);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide
    });
  }

  function createShieldMaterial(colorHex = 0x4de1ff) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: 0.0 },
        uTime: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vLocal;
        void main() {
          float rim = pow(max(0.0, 1.0 - abs(dot(vNormal, vViewDir))), 2.2);
          float wave = 0.55 + 0.45 * sin(vLocal.y * 4.5 + uTime * 14.0);
          float grid = step(0.86, abs(sin(vLocal.x * 2.2))) + step(0.86, abs(sin(vLocal.z * 2.2)));
          float a = uOpacity * (rim * 1.1 + min(0.5, grid * 0.22)) * wave;
          gl_FragColor = vec4(uColor * (1.2 + rim * 0.6), clamp(a, 0.0, 0.92));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
  }

  // Spellbreak-style shimmering holographic Hangar Force-Field Curtain shader!
  function createHangarFieldMaterial(colorHex = 0x3ee8ff) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uTime: { value: 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float scan = 0.5 + 0.5 * sin(vUv.y * 78.0 - uTime * 3.8);
          float gx = smoothstep(0.9, 0.99, abs(sin(vUv.x * 36.0)));
          float gy = smoothstep(0.9, 0.99, abs(sin(vUv.y * 18.0)));
          float edge = smoothstep(0.42, 0.5, abs(vUv.x - 0.5)) + smoothstep(0.4, 0.5, abs(vUv.y - 0.5));
          float a = 0.09 + scan * 0.06 + (gx + gy) * 0.1 + edge * 0.35;
          gl_FragColor = vec4(uColor * (1.15 + edge * 0.8), clamp(a, 0.0, 0.55));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  }

  // Spellbreak-style Toon/Cel + Luminous Rim-Light Shader (vibrant, crisp, ultra-light!)
  function createToonMaterial(baseHex, rimHex = 0x58e2ff, shadowHex = 0x262148) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uBase: { value: new THREE.Color(baseHex) },
        uShadow: { value: new THREE.Color(shadowHex) },
        uRim: { value: new THREE.Color(rimHex) },
        uLightDir: { value: new THREE.Vector3(-0.6, 0.68, -0.42).normalize() }
      },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewW = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uBase;
        uniform vec3 uShadow;
        uniform vec3 uRim;
        uniform vec3 uLightDir;
        varying vec3 vNormalW;
        varying vec3 vViewW;
        void main() {
          float ndl = dot(normalize(vNormalW), normalize(uLightDir));
          // Clean 3-band Spellbreak cel ramp!
          float band = ndl > 0.45 ? 1.08 : (ndl > 0.02 ? 0.72 : 0.0);
          vec3 col = mix(uShadow, uBase * 1.15, band);
          // Warm highlight sheen on sunlit flat tops
          if (ndl > 0.62) col += vec3(0.14, 0.1, 0.05);
          // Crisp luminous sky rim-light
          float rim = pow(max(0.0, 1.0 - max(0.0, dot(normalize(vNormalW), normalize(vViewW)))), 3.0);
          col += uRim * rim * 0.55;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  window.Starfall3D.Textures = {
    skyTexture,
    buildEnvMap,
    rockTextures,
    hullTexture,
    hullMaps,
    cockpitDashTexture,
    padTexture,
    planetTexture,
    ringTexture,
    crateTexture,
    glowSprite,
    createAtmosphereMaterial,
    createShieldMaterial,
    createHangarFieldMaterial,
    createToonMaterial
  };
})();
