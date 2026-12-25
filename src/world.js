window.Starfall3D = window.Starfall3D || {};

(function () {
  const Tex = window.Starfall3D.Textures;
  const Models = window.Starfall3D.Models;

  const BIOMES = {
    haven: { top: "#39516b", dark: "#1f3042", sideColor: 0x263547, accentHex: "#4effa3" },
    slate: { top: "#48515e", dark: "#282e38", sideColor: 0x303640, accentHex: "#6ad8ff" },
    rust: { top: "#6e463d", dark: "#3b231e", sideColor: 0x472d27, accentHex: "#ff9d57" },
    cobalt: { top: "#365474", dark: "#1d3045", sideColor: 0x253b52, accentHex: "#70d6ff" },
    sulfur: { top: "#6c5f38", dark: "#3c341d", sideColor: 0x473f25, accentHex: "#ffd559" },
    violet: { top: "#534470", dark: "#2e2440", sideColor: 0x382d4d, accentHex: "#c494ff" },
    obsidian: { top: "#322e3c", dark: "#1b1822", sideColor: 0x221c29, accentHex: "#ff5d73" }
  };

  function seededRand(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeFlatPoly(cx, cz, rx, rz, sides, rand, wob = 0.2) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const w = 1 + (rand() * 2 - 1) * wob;
      pts.push({ x: cx + Math.cos(a) * rx * w, z: cz + Math.sin(a) * rz * w });
    }
    return pts;
  }

  function pointInPolyXZ(px, pz, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, zi = poly[i].z;
      const xj = poly[j].x, zj = poly[j].z;
      const hit = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 0.00001) + xi;
      if (hit) inside = !inside;
    }
    return inside;
  }

  function pickInteriorXZ(ast, rand, margin = 0.6) {
    for (let k = 0; k < 25; k++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * margin;
      const x = ast.x + Math.cos(a) * ast.rx * d;
      const z = ast.z + Math.sin(a) * ast.rz * d;
      if (pointInPolyXZ(x, z, ast.poly)) return { x, z };
    }
    return { x: ast.x, z: ast.z };
  }

  function buildWorld(scene, seed = Date.now()) {
    const rand = seededRand(seed);

    // 1. Equirectangular nebula sky dome
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(2600, 40, 28),
      new THREE.MeshBasicMaterial({ map: Tex.skyTexture(), side: THREE.BackSide, depthWrite: false })
    );
    scene.add(sky);

    // 2. Majestic Ringed Gas Giant on the horizon for immense 3D scale!
    const planetGroup = new THREE.Group();
    planetGroup.position.set(620, 145, -1180);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(260, 48, 36),
      new THREE.MeshStandardMaterial({
        map: Tex.planetTexture(),
        roughness: 0.88,
        metalness: 0.06
      })
    );
    planetGroup.add(planet);

    // GLSL Fresnel atmospheric rim glow around the gas giant!
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(271, 44, 32),
      Tex.createAtmosphereMaterial(0x55caff, 1.25, 2.8)
    );
    planetGroup.add(atmo);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(330, 560, 84),
      new THREE.MeshBasicMaterial({
        map: Tex.ringTexture(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.82
      })
    );
    ring.rotation.x = Math.PI / 2 - 0.34;
    ring.rotation.y = 0.28;
    planetGroup.add(ring);
    scene.add(planetGroup);

    // Soft distant nebula glow billboards for rich layered depth
    const nebCols = [0x2a66cc, 0x8244bd, 0x1ea3b8, 0xc24f78];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: Tex.glowSprite(),
          color: nebCols[i % nebCols.length],
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      sp.position.set(Math.cos(a) * 1400, (rand() - 0.5) * 420, Math.sin(a) * 1400);
      sp.scale.set(950, 950, 1);
      scene.add(sp);
    }

    // Cosmic drifting dust motes for crisp motion feel
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      dustPos[i * 3] = (rand() - 0.5) * 520;
      dustPos[i * 3 + 1] = (rand() - 0.5) * 160;
      dustPos[i * 3 + 2] = (rand() - 0.5) * 520;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustPts = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: 0x9ce8ff, size: 0.7, transparent: true, opacity: 0.42 })
    );
    scene.add(dustPts);

    // Distant glowing star/sun disc + multi-layer corona
    const sunDisc = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: Tex.glowSprite(), color: 0xffe8c2, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending })
    );
    sunDisc.position.set(-1100, 520, -1050);
    sunDisc.scale.set(360, 360, 1);
    scene.add(sunDisc);
    const sunCorona = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: Tex.glowSprite(), color: 0xffaa66, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending })
    );
    sunCorona.position.copy(sunDisc.position);
    sunCorona.scale.set(780, 780, 1);
    scene.add(sunCorona);

    // 3. Spellbreak-Inspired Warm Sunset vs. Cool Violet-Indigo Lighting!
    const hemi = new THREE.HemisphereLight(0x70c8ff, 0x3a286e, 0.88);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xffd7a6, 1.85);
    sunLight.position.set(-280, 260, -240);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 950;
    const sc = 260;
    sunLight.shadow.camera.left = -sc;
    sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc;
    sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Cool aurora rim backlight for crisp Spellbreak silhouettes
    const rim = new THREE.DirectionalLight(0x6c8cff, 0.72);
    rim.position.set(220, 80, 280);
    scene.add(rim);

    // 4. 3D Parallax Star Particles
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) {
      starPos[i * 3] = (rand() - 0.5) * 1800;
      starPos[i * 3 + 1] = (rand() - 0.5) * 900;
      starPos[i * 3 + 2] = (rand() - 0.5) * 1800;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starPts = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xdff0ff, size: 1.8, transparent: true, opacity: 0.75 })
    );
    scene.add(starPts);

    // 5. Crafted Flat-Topped 3D Asteroid Mesas (varied heights for true 3D space verticality!)
    const specs = [
      {
        id: "ast_haven", name: "Haven Dock", kind: "station", biome: "haven",
        x: -72, topY: -2, z: 32, rx: 48, rz: 40, sides: 9, thick: 12, keel: 26,
        safe: true, hasRepairPad: true, desc: "Friendly flat slab • Repair pad"
      },
      {
        id: "ast_cairn", name: "Cairn Outpost", kind: "asteroid", biome: "slate",
        x: 68, topY: 6, z: -92, rx: 52, rz: 44, sides: 10, thick: 14, keel: 30,
        enemies: { trooper: 3, turret: 1, drone: 2 }, crates: 2, ores: 2,
        desc: "Starter enemy flat mesa"
      },
      {
        id: "ast_rust", name: "Rust Mesa", kind: "asteroid", biome: "rust",
        x: 215, topY: 22, z: 18, rx: 60, rz: 48, sides: 11, thick: 16, keel: 36,
        enemies: { trooper: 3, heavy: 1, turret: 2, drone: 2 }, crates: 3, ores: 3,
        desc: "Armored raiders & cover boulders"
      },
      {
        id: "ast_relay", name: "Relay Gamma", kind: "asteroid", biome: "cobalt",
        x: -185, topY: 18, z: -155, rx: 54, rz: 46, sides: 10, thick: 15, keel: 32,
        enemies: { trooper: 2, turret: 3, heavy: 1, drone: 2 }, crates: 3, ores: 2,
        desc: "Cobalt turret platform"
      },
      {
        id: "ast_sulfur", name: "Sulfur Quarry", kind: "asteroid", biome: "sulfur",
        x: -205, topY: -12, z: 145, rx: 62, rz: 48, sides: 11, thick: 15, keel: 34,
        enemies: { trooper: 4, heavy: 1, turret: 1, drone: 3 }, crates: 2, ores: 5,
        desc: "Rich salvage crystal slab"
      },
      {
        id: "ast_breakers", name: "Breakers Deck", kind: "asteroid", biome: "rust",
        x: 65, topY: -18, z: 210, rx: 56, rz: 44, sides: 9, thick: 13, keel: 30,
        enemies: { trooper: 4, heavy: 2, turret: 2, drone: 2 }, crates: 3, ores: 2,
        desc: "Low-orbit salvage mesa"
      },
      {
        id: "ast_vesper", name: "Vesper Spire", kind: "asteroid", biome: "violet",
        x: 245, topY: 42, z: -195, rx: 62, rz: 50, sides: 12, thick: 18, keel: 42,
        enemies: { trooper: 4, heavy: 2, turret: 3, drone: 3 }, crates: 3, ores: 4,
        desc: "High-altitude crystal citadel"
      },
      {
        id: "ast_citadel", name: "Obsidian Citadel", kind: "boss", biome: "obsidian",
        x: 0, topY: 36, z: -345, rx: 78, rz: 64, sides: 12, thick: 22, keel: 50,
        enemies: { boss: 1, turret: 2, drone: 3 }, crates: 4, ores: 3,
        desc: "Command slab • WARDEN-IX Boss"
      }
    ];

    const asteroids = [];
    const props = [];
    const enemies = [];
    const buoys = [];
    const derelicts = [];
    const miniRocks = [];
    const pickables = [];

    let propSeq = 1;
    let enemySeq = 1;

    specs.forEach((s, idx) => {
      const poly = makeFlatPoly(s.x, s.z, s.rx, s.rz, s.sides, rand, s.safe ? 0.14 : 0.2);
      const ast = {
        id: s.id,
        name: s.name,
        kind: s.kind,
        desc: s.desc,
        biomeKey: s.biome,
        biome: BIOMES[s.biome],
        seed: 100 + idx * 77,
        x: s.x,
        topY: s.topY,
        z: s.z,
        rx: s.rx,
        rz: s.rz,
        slabThickness: s.thick,
        keelDepth: s.keel,
        poly,
        safe: !!s.safe,
        hasRepairPad: !!s.hasRepairPad,
        padX: s.x + 6,
        padZ: s.z - 2,
        cleared: !!s.safe,
        sectorObjective: !s.safe && s.kind !== "boss",
        isBoss: s.kind === "boss"
      };
      ast.mesh = Models.createFlatAsteroidMesh(ast);
      ast.mesh.traverse((o) => {
        if (o.isMesh && o.userData.pickKind === "asteroid") pickables.push(o);
      });
      scene.add(ast.mesh);
      asteroids.push(ast);

      // Cover boulders
      const rockCount = s.safe ? 2 : 3 + Math.floor(rand() * 3);
      for (let i = 0; i < rockCount; i++) {
        const pt = pickInteriorXZ(ast, rand, 0.62);
        if (ast.hasRepairPad && Math.hypot(pt.x - ast.padX, pt.z - ast.padZ) < 18) continue;
        if (ast.isBoss && Math.hypot(pt.x - ast.x, pt.z - ast.z) < 24) continue;
        const m = Models.createBoulder(ast.biome.sideColor);
        m.position.set(pt.x, ast.topY + 1.6, pt.z);
        m.rotation.y = rand() * Math.PI * 2;
        scene.add(m);
        props.push({
          id: "rock_" + propSeq++,
          kind: "boulder",
          asteroidId: ast.id,
          x: pt.x, y: ast.topY + 1.6, z: pt.z,
          r: 3.4,
          solid: true,
          destructible: false,
          mesh: m
        });
      }

      // Crates
      for (let i = 0; i < (s.crates || 0); i++) {
        const pt = pickInteriorXZ(ast, rand, 0.64);
        const m = Models.createCrate();
        m.position.set(pt.x, ast.topY + 1.4, pt.z);
        m.rotation.y = rand() * Math.PI;
        m.castShadow = true;
        const id = "crate_" + propSeq++;
        m.userData = { pickKind: "prop", refId: id };
        pickables.push(m);
        scene.add(m);
        props.push({
          id, kind: "crate", name: "Supply Crate (" + ast.name + ")",
          asteroidId: ast.id, x: pt.x, y: ast.topY + 1.4, z: pt.z,
          r: 2.1, hp: 38, maxHp: 38, solid: true, destructible: true, mesh: m
        });
      }

      // Glowing ore crystal clusters
      for (let i = 0; i < (s.ores || 0); i++) {
        const pt = pickInteriorXZ(ast, rand, 0.66);
        const m = Models.createOreCluster(ast.biome.accentHex);
        m.position.set(pt.x, ast.topY, pt.z);
        m.rotation.y = rand() * Math.PI * 2;
        const id = "ore_" + propSeq++;
        m.traverse((o) => {
          if (o.isMesh) {
            o.userData = { pickKind: "prop", refId: id };
            pickables.push(o);
          }
        });
        scene.add(m);
        props.push({
          id, kind: "ore", name: "Crystal Vein (" + ast.name + ")",
          asteroidId: ast.id, x: pt.x, y: ast.topY + 1.8, z: pt.z,
          r: 2.4, hp: 58, maxHp: 58, solid: true, destructible: true, mesh: m
        });
      }

      // Enemies on flat asteroid & space drones orbiting it
      if (s.enemies) {
        const addEn = (type, x, y, z) => {
          const en = makeEnemy(enemySeq++, type, x, y, z, ast.id, type === "drone");
          en.model = Models.createEnemyMesh(type);
          en.model.group.position.set(x, y, z);
          en.model.group.traverse((o) => {
            if (o.isMesh) {
              o.userData = { pickKind: "enemy", refId: en.id };
              pickables.push(o);
            }
          });
          scene.add(en.model.group);
          enemies.push(en);
        };
        if (s.enemies.boss) addEn("boss", ast.x, ast.topY, ast.z);
        for (let i = 0; i < (s.enemies.turret || 0); i++) {
          let pt = pickInteriorXZ(ast, rand, 0.6);
          if (ast.isBoss && Math.hypot(pt.x - ast.x, pt.z - ast.z) < 26) {
            pt = { x: ast.x + (i === 0 ? -34 : 34), z: ast.z + 18 };
          }
          addEn("turret", pt.x, ast.topY, pt.z);
        }
        for (let i = 0; i < (s.enemies.heavy || 0); i++) {
          const pt = pickInteriorXZ(ast, rand, 0.56);
          addEn("heavy", pt.x, ast.topY, pt.z);
        }
        for (let i = 0; i < (s.enemies.trooper || 0); i++) {
          const pt = pickInteriorXZ(ast, rand, 0.62);
          addEn("trooper", pt.x, ast.topY, pt.z);
        }
        for (let i = 0; i < (s.enemies.drone || 0); i++) {
          const a = rand() * Math.PI * 2;
          const d = Math.max(ast.rx, ast.rz) + 18 + rand() * 20;
          addEn("drone", ast.x + Math.cos(a) * d, ast.topY + 12 + rand() * 14, ast.z + Math.sin(a) * d);
        }
      }
    });

    // 6. Floating 3D Grapple Buoys connecting flat asteroids
    const links = [
      ["ast_haven", "ast_cairn"],
      ["ast_cairn", "ast_rust"],
      ["ast_haven", "ast_sulfur"],
      ["ast_haven", "ast_relay"],
      ["ast_cairn", "ast_vesper"],
      ["ast_cairn", "ast_citadel"],
      ["ast_relay", "ast_citadel"],
      ["ast_vesper", "ast_citadel"],
      ["ast_rust", "ast_breakers"],
      ["ast_sulfur", "ast_breakers"]
    ];
    let buoySeq = 1;
    for (const [idA, idB] of links) {
      const a = asteroids.find((x) => x.id === idA);
      const b = asteroids.find((x) => x.id === idB);
      if (!a || !b) continue;
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const count = Math.max(1, Math.floor(dist / 78) - 1);
      for (let i = 1; i <= count; i++) {
        const t = i / (count + 1);
        const bx = a.x + (b.x - a.x) * t + (rand() - 0.5) * 14;
        const by = a.topY + (b.topY - a.topY) * t + 8 + (rand() - 0.5) * 8;
        const bz = a.z + (b.z - a.z) * t + (rand() - 0.5) * 14;
        const bm = Models.createGrappleBuoy();
        bm.group.position.set(bx, by, bz);
        scene.add(bm.group);
        buoys.push({
          id: "buoy_" + buoySeq++,
          x: bx, y: by, z: bz, r: 3.4,
          phase: rand() * Math.PI * 2,
          model: bm
        });
      }
    }

    // 7. Drifting Salvage Pods floating in open 3D space (great for B bookmarks!)
    [
      { name: "Escape Pod K-7", x: 18, y: 22, z: -185, reward: 65 },
      { name: "Salvage Cache Alpha", x: 162, y: 12, z: -78, reward: 80 },
      { name: "Reactor Core Drift", x: -138, y: 10, z: 22, reward: 75 },
      { name: "Merchant Wreck", x: -62, y: -14, z: 205, reward: 95 },
      { name: "Relay Blackbox", x: 175, y: 48, z: -310, reward: 120 }
    ].forEach((d, idx) => {
      const dm = Models.createDerelictPod();
      dm.group.position.set(d.x, d.y, d.z);
      const id = "derelict_" + (idx + 1);
      dm.group.traverse((o) => {
        if (o.isMesh) {
          o.userData = { pickKind: "derelict", refId: id };
          pickables.push(o);
        }
      });
      scene.add(dm.group);
      derelicts.push({
        id, name: d.name, x: d.x, y: d.y, z: d.z,
        r: 5.5, reward: d.reward, looted: false, model: dm
      });
    });

    // 8. Decorative floating small asteroids for depth parallax
    const miniMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.94, metalness: 0.08 });
    for (let i = 0; i < 65; i++) {
      const x = (rand() - 0.5) * 900;
      const y = (rand() - 0.5) * 220;
      const z = (rand() - 0.5) * 900;
      if (asteroids.some((a) => Math.hypot(x - a.x, z - a.z) < a.rx + 26)) continue;
      if (Math.hypot(x, z) < 42) continue;
      const sz = 2.5 + rand() * 7.5;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), miniMat);
      m.position.set(x, y, z);
      m.scale.set(1.2, 0.55 + rand() * 0.4, 0.9 + rand() * 0.4);
      m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      scene.add(m);
      miniRocks.push({ x, y, z, r: sz, spin: (rand() - 0.5) * 0.25, mesh: m });
    }

    return {
      asteroids,
      props,
      enemies,
      buoys,
      derelicts,
      miniRocks,
      pickables,
      planetGroup,
      dustPts
    };
  }

  function makeEnemy(id, type, x, y, z, asteroidId, isSpace) {
    const base = {
      id: "en_" + id,
      type,
      asteroidId,
      x, y, z,
      vx: 0, vy: 0, vz: 0,
      yaw: 0,
      fireCd: 0.7 + Math.random() * 1.1,
      stunTimer: 0,
      isSpace,
      alive: true
    };
    if (type === "drone") {
      return { ...base, name: "Skitter Drone", r: 2.6, hp: 34, maxHp: 34, armor: 0, speed: 24, aggro: 120, damage: 7, score: 20 };
    }
    if (type === "trooper") {
      return { ...base, name: "Raider Trooper", r: 1.7, hp: 74, maxHp: 74, armor: 0.35, speed: 15, aggro: 105, damage: 9, score: 35 };
    }
    if (type === "heavy") {
      return { ...base, name: "Bulwark Heavy", r: 2.8, hp: 175, maxHp: 175, armor: 0.74, speed: 10, aggro: 112, damage: 14, score: 75 };
    }
    if (type === "turret") {
      return { ...base, name: "Bastion Turret", r: 3.1, hp: 135, maxHp: 135, armor: 0.7, speed: 0, aggro: 128, damage: 12, score: 60, static: true };
    }
    return { ...base, name: "WARDEN-IX", r: 7.4, hp: 920, maxHp: 920, armor: 0.8, speed: 8.5, aggro: 165, damage: 16, score: 400, patternCount: 3 };
  }

  function closestPointOnPolyXZ(px, pz, poly) {
    let best = null;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz || 1;
      const t = Math.max(0, Math.min(1, ((px - a.x) * abx + (pz - a.z) * abz) / lenSq));
      const cx = a.x + abx * t;
      const cz = a.z + abz * t;
      const dist = Math.hypot(px - cx, pz - cz);
      if (!best || dist < best.dist) best = { x: cx, z: cz, dist };
    }
    return best;
  }

  window.Starfall3D.World = {
    buildWorld,
    pointInPolyXZ,
    closestPointOnPolyXZ
  };
})();
