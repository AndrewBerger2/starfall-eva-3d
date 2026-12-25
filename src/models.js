window.Starfall3D = window.Starfall3D || {};

(function () {
  const Tex = window.Starfall3D.Textures;

  // ---- VANGUARD-01 Starter Spaceship ----
  function createShip() {
    const root = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({
      map: Tex.hullTexture(),
      metalness: 0.58,
      roughness: 0.32
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e2c3f,
      metalness: 0.65,
      roughness: 0.4
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x2ec4f1,
      emissive: 0x147ea6,
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.3
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x58e2ff,
      emissive: 0x1c7fa8,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.08,
      transparent: true,
      opacity: 0.9
    });

    // Main fuselage (forward is -Z in Three.js)
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 6.2), hullMat);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // Tapered nose cone
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.45, 3.8, 4), hullMat);
    nose.rotation.x = -Math.PI / 2;
    nose.rotation.y = Math.PI / 4;
    nose.scale.set(1.22, 1, 0.52);
    nose.position.set(0, -0.04, -5.0);
    nose.castShadow = true;
    root.add(nose);

    // Side air intakes
    [-1.55, 1.55].forEach((x) => {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 3.8), darkMat);
      intake.position.set(x, -0.1, 0.4);
      intake.castShadow = true;
      root.add(intake);
    });

    // Cockpit canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.98, 20, 14), canopyMat);
    canopy.scale.set(0.95, 0.58, 1.95);
    canopy.position.set(0, 0.62, -1.0);
    root.add(canopy);

    // Swept gull wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(5.6, -2.5);
    wingShape.lineTo(5.6, -3.5);
    wingShape.lineTo(1.2, -3.2);
    wingShape.lineTo(0, -2.4);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.08,
      bevelSegments: 2
    });
    wingGeo.rotateX(Math.PI / 2);

    const wingR = new THREE.Mesh(wingGeo, hullMat);
    wingR.position.set(1.15, 0.05, 0.2);
    wingR.rotation.z = -0.09;
    wingR.castShadow = true;
    wingR.receiveShadow = true;
    root.add(wingR);

    const wingL = wingR.clone();
    wingL.scale.x = -1;
    wingL.position.set(-1.15, 0.05, 0.2);
    wingL.rotation.z = 0.09;
    root.add(wingL);

    // Angled tail fins
    [-2.4, 2.4].forEach((x) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.85, 2.1), accentMat);
      fin.position.set(x, 0.85, 2.1);
      fin.rotation.z = x > 0 ? -0.32 : 0.32;
      fin.castShadow = true;
      root.add(fin);
    });

    // Twin weak wingtip laser barrels
    const muzzleLeft = new THREE.Object3D();
    const muzzleRight = new THREE.Object3D();
    [-5.8, 5.8].forEach((x, idx) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.1, 10), darkMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(x, -0.35, -1.65);
      root.add(pod);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8),
        new THREE.MeshBasicMaterial({ color: 0x6ad8ff })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(x, -0.35, -2.95);
      root.add(barrel);
      if (idx === 0) {
        muzzleLeft.position.set(x, -0.35, -3.8);
        root.add(muzzleLeft);
      } else {
        muzzleRight.position.set(x, -0.35, -3.8);
        root.add(muzzleRight);
      }
    });

    // Rear engine nacelles & dynamic plasma flames
    const flames = [];
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x4de1ff,
      transparent: true,
      opacity: 0.9
    });
    [-1.1, 1.1].forEach((x) => {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 1.4, 14), darkMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(x, -0.02, 3.25);
      root.add(nozzle);

      const core = new THREE.Mesh(
        new THREE.CircleGeometry(0.46, 14),
        new THREE.MeshBasicMaterial({ color: 0x9ef4ff })
      );
      core.position.set(x, -0.02, 3.96);
      root.add(core);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 12), glowMat.clone());
      flame.rotation.x = Math.PI / 2;
      flame.position.set(x, -0.02, 5.4);
      root.add(flame);
      flames.push(flame);
    });

    // Nav lights (port red / starboard green)
    const navL = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff4d6d })
    );
    navL.position.set(-6.5, -0.35, 1.2);
    root.add(navL);
    const navR = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x4effa3 })
    );
    navR.position.set(6.5, -0.35, 1.2);
    root.add(navR);

    // Subtle local engine glow light
    const engLight = new THREE.PointLight(0x4de1ff, 1.6, 22);
    engLight.position.set(0, 0.2, 4.4);
    root.add(engLight);

    // Shield hit shell
    const shieldShell = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0x5ee5ff,
        transparent: true,
        opacity: 0,
        wireframe: true
      })
    );
    shieldShell.scale.set(1.25, 0.55, 1.05);
    root.add(shieldShell);

    return {
      group: root,
      muzzleLeft,
      muzzleRight,
      flames,
      engLight,
      shieldShell
    };
  }

  // ---- Articulated 3rd-Person EVA Astronaut ----
  function createAstronaut() {
    const root = new THREE.Group();
    const suitMat = new THREE.MeshStandardMaterial({
      color: 0xe6effa,
      metalness: 0.22,
      roughness: 0.42
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x28394f,
      metalness: 0.55,
      roughness: 0.45
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xffbe4d,
      emissive: 0x704200,
      emissiveIntensity: 0.3,
      metalness: 0.45,
      roughness: 0.35
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x4de1ff,
      emissive: 0x166d94,
      emissiveIntensity: 0.55,
      metalness: 0.92,
      roughness: 0.08
    });

    const bodyTilt = new THREE.Group();
    root.add(bodyTilt);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.65), suitMat);
    torso.position.y = 1.9;
    torso.castShadow = true;
    bodyTilt.add(torso);

    // Shoulder armor pauldrons
    [-0.68, 0.68].forEach((x) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), accentMat);
      p.position.set(x, 2.38, 0);
      p.castShadow = true;
      bodyTilt.add(p);
    });

    // Jetpack backpack (prominently visible in over-the-right-shoulder cam!)
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.08, 0.52), trimMat);
    pack.position.set(0, 2.0, 0.56);
    pack.castShadow = true;
    bodyTilt.add(pack);

    const statusStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.09, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x4de1ff })
    );
    statusStrip.position.set(0, 2.28, 0.84);
    bodyTilt.add(statusStrip);

    // Twin jetpack nozzles + animated flame cones
    const jetFlames = [];
    [-0.28, 0.28].forEach((x) => {
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.28, 10), trimMat);
      noz.position.set(x, 1.38, 0.58);
      bodyTilt.add(noz);

      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 1.15, 10),
        new THREE.MeshBasicMaterial({ color: 0xffc65c, transparent: true, opacity: 0.9 })
      );
      fl.rotation.x = Math.PI;
      fl.position.set(x, 0.72, 0.58);
      fl.visible = false;
      bodyTilt.add(fl);
      jetFlames.push(fl);
    });

    // Helmet + visor
    const head = new THREE.Group();
    head.position.set(0, 2.94, 0);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), suitMat);
    helm.castShadow = true;
    head.add(helm);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 12), visorMat);
    visor.scale.set(0.96, 0.72, 0.65);
    visor.position.set(0, 0.02, -0.22);
    head.add(visor);
    bodyTilt.add(head);

    // Articulated legs
    const makeLeg = (x) => {
      const g = new THREE.Group();
      g.position.set(x, 1.28, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.4), suitMat);
      thigh.position.y = -0.34;
      thigh.castShadow = true;
      g.add(thigh);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.52), trimMat);
      boot.position.set(0, -0.96, -0.06);
      boot.castShadow = true;
      g.add(boot);
      return g;
    };
    const legL = makeLeg(-0.3);
    const legR = makeLeg(0.3);
    bodyTilt.add(legL);
    bodyTilt.add(legR);

    // Left arm (grapple launcher wrist)
    const armL = new THREE.Group();
    armL.position.set(-0.68, 2.26, 0);
    const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 0.3), suitMat);
    lMesh.position.y = -0.35;
    armL.add(lMesh);
    const grappleNode = new THREE.Object3D();
    grappleNode.position.set(0, -0.7, -0.2);
    armL.add(grappleNode);
    bodyTilt.add(armL);

    // Right arm holding swappable 3D weapon!
    const armR = new THREE.Group();
    armR.position.set(0.68, 2.26, -0.08);
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.88), suitMat);
    rMesh.position.set(0, -0.1, -0.32);
    armR.add(rMesh);

    const weaponMount = new THREE.Group();
    weaponMount.position.set(0.05, -0.08, -0.85);
    armR.add(weaponMount);

    const weaponMeshes = buildWeaponModels();
    Object.values(weaponMeshes).forEach((w) => {
      w.mesh.visible = false;
      weaponMount.add(w.mesh);
    });
    weaponMeshes.pulse.mesh.visible = true;

    bodyTilt.add(armR);

    // Subtle shield hit sphere
    const shieldShell = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0x4de1ff, transparent: true, opacity: 0, wireframe: true })
    );
    shieldShell.position.y = 1.8;
    root.add(shieldShell);

    return {
      group: root,
      bodyTilt,
      head,
      legL,
      legR,
      armL,
      armR,
      grappleNode,
      jetFlames,
      weaponMount,
      weaponMeshes,
      statusStrip,
      shieldShell
    };
  }

  function buildWeaponModels() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c2533, metalness: 0.72, roughness: 0.32 });
    const makeGlow = (hex) =>
      new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.8, roughness: 0.2 });

    const wrap = (g, muzzleZ) => {
      const m = new THREE.Object3D();
      m.position.set(0, 0.04, muzzleZ);
      g.add(m);
      return { mesh: g, muzzle: m };
    };

    // 1. Pulse Carbine
    const pulse = new THREE.Group();
    pulse.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 1.15), dark));
    const ps = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.06, 0.82), makeGlow(0x4de1ff));
    ps.position.set(0, 0.09, -0.18);
    pulse.add(ps);

    // 2. Breach Shotgun
    const shot = new THREE.Group();
    shot.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.96), dark));
    const sd = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10), makeGlow(0xff9b42));
    sd.rotation.z = Math.PI / 2;
    sd.position.set(0, -0.12, -0.1);
    shot.add(sd);

    // 3. Rail Lance (long sleek barrel!)
    const rail = new THREE.Group();
    rail.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.85), dark));
    [-0.08, 0.08].forEach((x) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 2.15), makeGlow(0xc792ff));
      r.position.set(x, 0.04, -0.35);
      rail.add(r);
    });

    // 4. Nova Launcher (heavy mortar tube)
    const nova = new THREE.Group();
    const nt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 1.28, 12), dark);
    nt.rotation.x = Math.PI / 2;
    nova.add(nt);
    const nr = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.04, 8, 14), makeGlow(0xff5d73));
    nr.position.z = -0.55;
    nova.add(nr);

    // 5. Arc Ripper (Tesla rings)
    const arc = new THREE.Group();
    arc.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 1.1), dark));
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 12), makeGlow(0x5effb2));
      ring.position.z = -0.22 - i * 0.24;
      arc.add(ring);
    }

    // 6. Vortex Cannon
    const vortex = new THREE.Group();
    vortex.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 1.18), dark));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), makeGlow(0x7ca8ff));
    core.position.z = -0.68;
    vortex.add(core);

    return {
      pulse: wrap(pulse, -0.7),
      shotgun: wrap(shot, -0.62),
      rail: wrap(rail, -1.45),
      nova: wrap(nova, -0.78),
      arc: wrap(arc, -0.82),
      vortex: wrap(vortex, -0.85)
    };
  }

  // ---- Flat-Topped 3D Asteroid Mesa ----
  function createFlatAsteroidMesh(ast) {
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    ast.poly.forEach((pt, idx) => {
      // Shape x,y -> rotated -PI/2 around X becomes world x, -z
      if (idx === 0) shape.moveTo(pt.x - ast.x, -(pt.z - ast.z));
      else shape.lineTo(pt.x - ast.x, -(pt.z - ast.z));
    });
    shape.closePath();

    const rTex = Tex.rockTextures(
      ast.biomeKey,
      ast.biome.top,
      ast.biome.dark,
      ast.biome.accentHex,
      ast.seed
    );

    const topMat = new THREE.MeshStandardMaterial({
      map: rTex.map,
      bumpMap: rTex.bumpMap,
      bumpScale: 0.45,
      roughness: 0.88,
      metalness: 0.1
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: rTex.map,
      color: ast.biome.sideColor,
      bumpMap: rTex.bumpMap,
      bumpScale: 0.8,
      roughness: 0.94,
      metalness: 0.08
    });

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: ast.slabThickness,
      bevelEnabled: true,
      bevelThickness: 1.4,
      bevelSize: 2.2,
      bevelSegments: 2
    });
    geo.rotateX(-Math.PI / 2);

    const slab = new THREE.Mesh(geo, [topMat, sideMat]);
    // Shift down so top surface sits exactly at ast.topY (with tiny bevel adjustment)
    slab.position.set(ast.x, ast.topY - ast.slabThickness - 1.4, ast.z);
    slab.receiveShadow = true;
    slab.castShadow = true;
    slab.userData = { pickKind: "asteroid", refId: ast.id };
    group.add(slab);

    // Tapered rugged rocky underside keel (gives incredible 3D asteroid silhouette from below!)
    const keelGeo = new THREE.ConeGeometry(Math.min(ast.rx, ast.rz) * 0.92, ast.keelDepth, 11);
    keelGeo.rotateX(Math.PI);
    const keel = new THREE.Mesh(keelGeo, sideMat);
    keel.position.set(ast.x, ast.topY - ast.slabThickness - ast.keelDepth * 0.48, ast.z);
    keel.scale.set(ast.rx / Math.min(ast.rx, ast.rz), 1, ast.rz / Math.min(ast.rx, ast.rz));
    group.add(keel);

    // Glowing rim beacon pylons at 4 cardinal points so slabs read crisply against deep space
    const accentMat = new THREE.MeshBasicMaterial({ color: ast.biome.accentHex });
    for (let i = 0; i < ast.poly.length; i += Math.max(2, Math.floor(ast.poly.length / 4))) {
      const pt = ast.poly[i];
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6),
        new THREE.MeshStandardMaterial({ color: 0x263142, metalness: 0.6, roughness: 0.4 })
      );
      post.position.set(pt.x, ast.topY + 1.4, pt.z);
      group.add(post);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), accentMat);
      lamp.position.set(pt.x, ast.topY + 3.2, pt.z);
      group.add(lamp);
    }

    // Haven Dock Repair Pad + Comms Spire
    if (ast.hasRepairPad) {
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(14, 36),
        new THREE.MeshBasicMaterial({
          map: Tex.padTexture(),
          transparent: true,
          depthWrite: false
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(ast.padX, ast.topY + 0.18, ast.padZ);
      group.add(pad);

      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.8, 1.8, 18, 8),
        new THREE.MeshStandardMaterial({ color: 0x334760, metalness: 0.6, roughness: 0.38 })
      );
      tower.position.set(ast.x - 18, ast.topY + 9, ast.z - 16);
      tower.castShadow = true;
      group.add(tower);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(1.1, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x4effa3 })
      );
      beacon.position.set(ast.x - 18, ast.topY + 18.6, ast.z - 16);
      group.add(beacon);
    }

    // Boss Obsidian Citadel Monoliths
    if (ast.isBoss) {
      const monoMat = new THREE.MeshStandardMaterial({
        color: 0x1c1722,
        emissive: 0x360814,
        emissiveIntensity: 0.45,
        roughness: 0.5,
        metalness: 0.55
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const m = new THREE.Mesh(new THREE.BoxGeometry(4.2, 22 + (i % 2) * 8, 4.2), monoMat);
        m.position.set(
          ast.x + Math.cos(a) * (ast.rx * 0.72),
          ast.topY + 10,
          ast.z + Math.sin(a) * (ast.rz * 0.72)
        );
        m.rotation.y = a;
        m.castShadow = true;
        group.add(m);
      }
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(24, 26.5, 42),
        new THREE.MeshBasicMaterial({ color: 0xff4d6d, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(ast.x, ast.topY + 0.2, ast.z);
      group.add(ring);
    }

    return group;
  }

  // ---- Enemies ----
  function createEnemyMesh(type) {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2433, metalness: 0.65, roughness: 0.35 });
    const armorRed = new THREE.MeshStandardMaterial({ color: 0x8f2d3e, metalness: 0.45, roughness: 0.38 });
    const armorGold = new THREE.MeshStandardMaterial({ color: 0xd99b38, metalness: 0.62, roughness: 0.28 });
    const glowRed = new THREE.MeshBasicMaterial({ color: 0xff4d6d });

    if (type === "drone") {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 1), dark);
      core.scale.set(1.1, 0.7, 1.3);
      g.add(core);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), glowRed);
      eye.position.set(0, 0, -1.45);
      g.add(eye);
      [-1, 1].forEach((s) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 1.1), armorRed);
        wing.position.set(s * 1.9, 0.1, 0.3);
        wing.rotation.z = s * -0.2;
        g.add(wing);
      });
      return { group: g, head: g };
    }

    if (type === "trooper") {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.5, 0.8), armorRed);
      torso.position.y = 1.9;
      torso.castShadow = true;
      g.add(torso);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), dark);
      helm.position.y = 3.0;
      g.add(helm);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.22), glowRed);
      visor.position.set(0, 3.0, -0.42);
      g.add(visor);
      [-0.36, 0.36].forEach((x) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.25, 0.45), dark);
        leg.position.set(x, 0.62, 0);
        g.add(leg);
      });
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 1.5), dark);
      gun.position.set(0.76, 2.0, -0.65);
      g.add(gun);
      return { group: g, head: g };
    }

    if (type === "heavy") {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 1.8), dark);
      torso.position.y = 2.6;
      torso.castShadow = true;
      g.add(torso);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), armorGold);
      dome.position.y = 4.1;
      g.add(dome);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.25), glowRed);
      eye.position.set(0, 4.05, -0.75);
      g.add(eye);
      [-0.72, 0.72].forEach((x) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.6, 0.9), armorGold);
        leg.position.set(x, 0.8, 0);
        g.add(leg);
      });
      // Iconic heavy armor shield slab (weak ship lasers bounce right off!)
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 3.1, 0.35),
        new THREE.MeshStandardMaterial({
          color: 0xffc857,
          emissive: 0x704800,
          emissiveIntensity: 0.35,
          metalness: 0.75,
          roughness: 0.22
        })
      );
      shield.position.set(-0.6, 2.3, -1.55);
      g.add(shield);
      return { group: g, head: g };
    }

    if (type === "turret") {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.0, 1.5, 8), dark);
      base.position.y = 0.75;
      base.castShadow = true;
      g.add(base);
      const head = new THREE.Group();
      head.position.y = 2.0;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 2.8), armorRed);
      housing.castShadow = true;
      head.add(housing);
      const optic = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), glowRed);
      optic.position.set(0, 0.2, -1.45);
      head.add(optic);
      [-0.75, 0.75].forEach((x) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.2, 10), dark);
        b.rotation.x = Math.PI / 2;
        b.position.set(x, -0.05, -2.5);
        head.add(b);
      });
      g.add(head);
      return { group: g, head };
    }

    // WARDEN-IX Boss Mech!
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 5.2, 4.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x221728, metalness: 0.72, roughness: 0.3 })
    );
    core.position.y = 4.6;
    core.castShadow = true;
    g.add(core);

    const heart = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 14), glowRed);
    heart.position.set(0, 4.9, -3.7);
    g.add(heart);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.45, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0x8f1128, emissiveIntensity: 0.7 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 4.8;
    g.add(halo);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.4), armorRed);
      leg.position.set(Math.cos(a) * 5.8, 2.4, Math.sin(a) * 5.8);
      leg.rotation.z = Math.cos(a) * 0.42;
      leg.rotation.x = -Math.sin(a) * 0.42;
      leg.castShadow = true;
      g.add(leg);
    }

    [-4.8, 4.8].forEach((x) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.8, 6.6), dark);
      arm.position.set(x, 5.2, -3.2);
      g.add(arm);
    });

    const bossLight = new THREE.PointLight(0xff4d6d, 3.2, 48);
    bossLight.position.set(0, 6, -4);
    g.add(bossLight);

    return { group: g, head: g, halo };
  }

  function createGrappleBuoy() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.34, 10, 22),
      new THREE.MeshStandardMaterial({
        color: 0x4de1ff,
        emissive: 0x2299c7,
        emissiveIntensity: 0.9,
        roughness: 0.2
      })
    );
    g.add(ring);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.05, 0),
      new THREE.MeshBasicMaterial({ color: 0xe6fbff })
    );
    g.add(core);
    return { group: g, ring, core };
  }

  function createDerelictPod() {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.6, 6.2),
      new THREE.MeshStandardMaterial({ color: 0x4e463a, metalness: 0.55, roughness: 0.5 })
    );
    g.add(shell);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(4.35, 0.65, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xffbe4d })
    );
    g.add(band);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.14, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffbe4d, transparent: true, opacity: 0.72 })
    );
    g.add(ring);
    return { group: g, ring };
  }

  function createCrate() {
    return new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.8, 2.8),
      new THREE.MeshStandardMaterial({
        map: Tex.crateTexture(),
        metalness: 0.32,
        roughness: 0.48
      })
    );
  }

  function createOreCluster(accentHex) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.DodecahedronGeometry(2.1, 0),
      new THREE.MeshStandardMaterial({ color: 0x2a303c, roughness: 0.92 })
    );
    base.scale.set(1.2, 0.65, 1.1);
    base.position.y = 0.6;
    g.add(base);
    const crysMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.62,
      roughness: 0.18,
      metalness: 0.35
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.3;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.9 + (i % 2) * 0.4, 0), crysMat);
      c.scale.set(0.7, 2.1, 0.7);
      c.position.set(Math.cos(a) * 1.1, 1.9, Math.sin(a) * 1.1);
      c.rotation.set((i % 2 ? 0.3 : -0.25), a, 0.2);
      g.add(c);
    }
    return g;
  }

  function createBoulder(colorHex) {
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(3.2, 1),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.94, metalness: 0.06 })
    );
    m.scale.set(1.2, 0.78, 1.0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  window.Starfall3D.Models = {
    createShip,
    createAstronaut,
    createFlatAsteroidMesh,
    createEnemyMesh,
    createGrappleBuoy,
    createDerelictPod,
    createCrate,
    createOreCluster,
    createBoulder
  };
})();
