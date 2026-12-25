window.Starfall3D = window.Starfall3D || {};

(function () {
  const Tex = window.Starfall3D.Textures;

  function makeGlow(colorHex, size = 3.0, opacity = 0.85) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: Tex.glowSprite(),
        color: colorHex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    sp.scale.set(size, size, 1);
    return sp;
  }

  // ---- VANGUARD-01 Starter Spaceship (Sculpted Hard-Surface PBR) ----
  function createShip() {
    const root = new THREE.Group();
    const hMaps = Tex.hullMaps();
    const hullMat = new THREE.MeshStandardMaterial({
      map: hMaps.map,
      bumpMap: hMaps.bumpMap,
      bumpScale: 0.14,
      roughnessMap: hMaps.roughnessMap,
      metalness: 0.78,
      roughness: 0.34
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x162131,
      metalness: 0.84,
      roughness: 0.32
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x3b4a5e,
      metalness: 0.88,
      roughness: 0.24
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x2ec4f1,
      emissive: 0x1482ad,
      emissiveIntensity: 0.65,
      metalness: 0.48,
      roughness: 0.22
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x5ee5ff,
      emissive: 0x105575,
      emissiveIntensity: 0.42,
      metalness: 0.96,
      roughness: 0.05,
      transparent: true,
      opacity: 0.82
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.12, 6.2), hullMat);
    body.castShadow = true; body.receiveShadow = true;
    root.add(body);

    // Chined forward fuselage fairing & dorsal radiator spine
    const chine = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.68, 2.8, 6), hullMat);
    chine.rotation.x = Math.PI / 2; chine.scale.set(1.15, 1, 0.42);
    chine.position.set(0, -0.05, -4.0); chine.castShadow = true;
    root.add(chine);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 4.6), gunmetalMat);
    spine.position.set(0, 0.66, 0.9); root.add(spine);

    // Dorsal comm antenna mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.5, 6), gunmetalMat);
    mast.position.set(-0.35, 1.4, 2.1); mast.rotation.x = -0.22; root.add(mast);

    // Landing skids under belly
    [-1.1, 1.1].forEach((x) => {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 3.2), darkMat);
      skid.position.set(x, -0.78, 0.1); root.add(skid);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.2), gunmetalMat);
      strut.position.set(x, -0.62, -0.8); root.add(strut);
      const strut2 = strut.clone(); strut2.position.z = 1.0; root.add(strut2);
    });

    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.12, 3.6, 6), hullMat);
    nose.rotation.x = -Math.PI / 2;
    nose.scale.set(1.18, 1, 0.46);
    nose.position.set(0, -0.06, -6.5);
    nose.castShadow = true;
    root.add(nose);

    // Nose pitot sensor probe
    const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 1.1, 6), gunmetalMat);
    probe.rotation.x = Math.PI / 2; probe.position.set(0, -0.08, -8.5); root.add(probe);

    [-1.58, 1.58].forEach((x) => {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.9, 4.1), darkMat);
      intake.position.set(x, -0.1, 0.3); intake.castShadow = true; root.add(intake);
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.12), new THREE.MeshBasicMaterial({ color: 0x3ec8ff }));
      cowl.position.set(x, -0.08, -1.78); root.add(cowl);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.9), accentMat);
      trim.position.set(x + (x > 0 ? 0.54 : -0.54), 0.15, 0.2); root.add(trim);
    });

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.98, 24, 18), canopyMat);
    canopy.scale.set(0.96, 0.58, 2.02);
    canopy.position.set(0, 0.62, -1.05);
    root.add(canopy);
    // Canopy structural frame ribs for realistic cockpit silhouette
    [-0.55, 0.55].forEach((x) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.045, 6, 18, Math.PI), darkMat);
      rib.position.set(x * 0.42, 0.52, -1.1);
      rib.rotation.y = Math.PI / 2; rib.scale.set(1.72, 0.62, 1);
      root.add(rib);
    });

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(5.8, -2.6);
    wingShape.lineTo(5.8, -3.65);
    wingShape.lineTo(1.2, -3.2);
    wingShape.lineTo(0, -2.4);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.24, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.08, bevelSegments: 2
    });
    wingGeo.rotateX(Math.PI / 2);

    const wingR = new THREE.Mesh(wingGeo, hullMat);
    wingR.position.set(1.15, 0.05, 0.2);
    wingR.rotation.z = -0.09;
    wingR.castShadow = true; wingR.receiveShadow = true;
    root.add(wingR);

    const wingL = wingR.clone();
    wingL.scale.x = -1;
    wingL.position.set(-1.15, 0.05, 0.2);
    wingL.rotation.z = 0.09;
    root.add(wingL);

    [-2.4, 2.4].forEach((x) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.95, 2.2), accentMat);
      fin.position.set(x, 0.88, 2.1);
      fin.rotation.z = x > 0 ? -0.32 : 0.32;
      fin.castShadow = true;
      root.add(fin);
    });

    const muzzleLeft = new THREE.Object3D();
    const muzzleRight = new THREE.Object3D();
    [-5.95, 5.95].forEach((x, idx) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.2, 10), darkMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(x, -0.35, -1.65);
      root.add(pod);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.6, 8),
        new THREE.MeshBasicMaterial({ color: 0x7ae2ff })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(x, -0.35, -3.0);
      root.add(barrel);
      if (idx === 0) { muzzleLeft.position.set(x, -0.35, -3.9); root.add(muzzleLeft); }
      else { muzzleRight.position.set(x, -0.35, -3.9); root.add(muzzleRight); }
    });

    const flames = [];
    const glowSprites = [];
    [-1.1, 1.1].forEach((x) => {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 1.4, 16), darkMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(x, -0.02, 3.25);
      root.add(nozzle);

      const core = new THREE.Mesh(
        new THREE.CircleGeometry(0.46, 16),
        new THREE.MeshBasicMaterial({ color: 0xc2f8ff })
      );
      core.position.set(x, -0.02, 3.96);
      root.add(core);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.48, 3.4, 12),
        new THREE.MeshBasicMaterial({ color: 0x4de1ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      flame.rotation.x = Math.PI / 2;
      flame.position.set(x, -0.02, 5.4);
      root.add(flame);
      flames.push(flame);

      const halo = makeGlow(0x4de1ff, 4.2, 0.8);
      halo.position.set(x, -0.02, 4.25);
      root.add(halo);
      glowSprites.push(halo);
    });

    const navL = makeGlow(0xff4d6d, 1.8, 0.9);
    navL.position.set(-6.6, -0.35, 1.2);
    root.add(navL);
    const navR = makeGlow(0x4effa3, 1.8, 0.9);
    navR.position.set(6.6, -0.35, 1.2);
    root.add(navR);

    const engLight = new THREE.PointLight(0x4de1ff, 2.2, 28);
    engLight.position.set(0, 0.2, 4.4);
    root.add(engLight);

    const shieldMat = Tex.createShieldMaterial(0x5ee5ff);
    const shieldShell = new THREE.Mesh(new THREE.SphereGeometry(5.8, 24, 18), shieldMat);
    shieldShell.scale.set(1.25, 0.56, 1.05);
    root.add(shieldShell);

    return { group: root, muzzleLeft, muzzleRight, flames, glowSprites, engLight, shieldShell, shieldMat };
  }

  // ---- 1st-Person Ship Cockpit Frame (Detailed Instrument Console!) ----
  function createCockpitRig() {
    const g = new THREE.Group();
    const strutMat = new THREE.MeshStandardMaterial({ color: 0x162233, metalness: 0.86, roughness: 0.26 });

    // Lower dashboard cowling with glowing radar / horizon display!
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.52, 0.72), strutMat);
    dash.position.set(0, -0.82, -1.36); dash.rotation.x = 0.24; g.add(dash);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.44),
      new THREE.MeshBasicMaterial({ map: Tex.cockpitDashTexture(), transparent: true, opacity: 0.92 })
    );
    screen.position.set(0, -0.63, -0.99); screen.rotation.x = -0.35; g.add(screen);

    // Side canopy frame struts + armrests
    [-1.08, 1.08].forEach((x) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.68, 0.09), strutMat);
      s.position.set(x, 0.04, -1.24); s.rotation.z = x > 0 ? 0.3 : -0.3; g.add(s);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.85), strutMat);
      rail.position.set(x * 0.96, -0.62, -0.92); g.add(rail);
    });

    // Overhead canopy arch
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.18), strutMat);
    top.position.set(0, 0.84, -1.22); g.add(top);

    g.visible = false;
    return g;
  }

  // ---- Shared Weapon Model Builder (used on 3rd-person astronaut AND 1st-person viewmodel!) ----
  function buildWeaponModels() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a2433, metalness: 0.78, roughness: 0.26 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x5c6e85, metalness: 0.85, roughness: 0.2 });
    const makeGlowMat = (hex) =>
      new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.9, roughness: 0.15 });

    const wrap = (g, muzzleZ, hex) => {
      const m = new THREE.Object3D();
      m.position.set(0, 0.04, muzzleZ);
      g.add(m);
      return { mesh: g, muzzle: m, color: hex };
    };

    const pulse = new THREE.Group();
    pulse.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 1.15), dark));
    const pb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.4), steel);
    pb.position.set(0, 0.02, -0.68);
    pulse.add(pb);
    const ps = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.06, 0.86), makeGlowMat(0x4de1ff));
    ps.position.set(0, 0.09, -0.18);
    pulse.add(ps);

    const shot = new THREE.Group();
    shot.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.98), dark));
    const sd = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 12), makeGlowMat(0xff9b42));
    sd.rotation.z = Math.PI / 2;
    sd.position.set(0, -0.12, -0.08);
    shot.add(sd);
    const sB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.35), steel);
    sB.position.set(0, 0.05, -0.58);
    shot.add(sB);

    const rail = new THREE.Group();
    rail.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.85), dark));
    [-0.085, 0.085].forEach((x) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 2.2), makeGlowMat(0xc792ff));
      r.position.set(x, 0.04, -0.38);
      rail.add(r);
    });

    const nova = new THREE.Group();
    const nt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 1.3, 14), dark);
    nt.rotation.x = Math.PI / 2;
    nova.add(nt);
    const nr = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 16), makeGlowMat(0xff5d73));
    nr.position.z = -0.58;
    nova.add(nr);

    const arc = new THREE.Group();
    arc.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 1.12), dark));
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 14), makeGlowMat(0x5effb2));
      ring.position.z = -0.22 - i * 0.24;
      arc.add(ring);
    }

    const vortex = new THREE.Group();
    vortex.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 1.2), dark));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), makeGlowMat(0x7ca8ff));
    core.position.z = -0.72;
    vortex.add(core);
    const vGlow = makeGlow(0x7ca8ff, 0.55, 0.7);
    vGlow.position.set(0, 0, -0.72);
    vortex.add(vGlow);

    return {
      pulse: wrap(pulse, -0.82, 0x4de1ff),
      shotgun: wrap(shot, -0.72, 0xff9b42),
      rail: wrap(rail, -1.52, 0xc792ff),
      nova: wrap(nova, -0.8, 0xff5d73),
      arc: wrap(arc, -0.86, 0x5effb2),
      vortex: wrap(vortex, -0.88, 0x7ca8ff)
    };
  }

  // ---- Articulated 3rd-Person EVA Astronaut (Sculpted Hard-Surface Suit) ----
  function createAstronaut() {
    const root = new THREE.Group();
    const suitMat = new THREE.MeshStandardMaterial({ color: 0xe6edf6, metalness: 0.24, roughness: 0.42 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x202d40, metalness: 0.72, roughness: 0.32 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xf5ad38, emissive: 0x5c3600, emissiveIntensity: 0.25, metalness: 0.58, roughness: 0.26 });
    // Iconic gold-iridium reflective NASA-style EVA visor!
    const visorMat = new THREE.MeshStandardMaterial({ color: 0xffd06e, emissive: 0x3b2400, emissiveIntensity: 0.18, metalness: 0.98, roughness: 0.04 });

    const bodyTilt = new THREE.Group();
    root.add(bodyTilt);

    // Sculpted rounded torso cuirass + neck collar ring
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.46, 1.24, 14), suitMat);
    torso.scale.set(1.04, 1, 0.72); torso.position.y = 1.92; torso.castShadow = true;
    bodyTilt.add(torso);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.22), trimMat);
    chestPlate.position.set(0, 2.04, -0.36); bodyTilt.add(chestPlate);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.075, 10, 18), trimMat);
    collar.rotation.x = Math.PI / 2; collar.position.y = 2.52; bodyTilt.add(collar);

    // Hip belt
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.2, 14), trimMat);
    belt.scale.set(1.04, 1, 0.74); belt.position.y = 1.32; bodyTilt.add(belt);

    [-0.66, 0.66].forEach((x) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), accentMat);
      p.position.set(x, 2.38, 0); p.castShadow = true; bodyTilt.add(p);
    });

    // Sculpted Life-Support Backpack + twin pressurized O2 tanks + antenna whip
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.06, 0.42), trimMat);
    pack.position.set(0, 2.0, 0.48); pack.castShadow = true; bodyTilt.add(pack);
    [-0.28, 0.28].forEach((x) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.88, 12), suitMat);
      tank.position.set(x, 2.02, 0.66); bodyTilt.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), accentMat);
      cap.position.set(x, 2.46, 0.66); bodyTilt.add(cap);
    });
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.95, 6), trimMat);
    ant.position.set(-0.36, 2.86, 0.56); ant.rotation.x = 0.18; bodyTilt.add(ant);

    const statusStrip = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.05), new THREE.MeshBasicMaterial({ color: 0x4de1ff }));
    statusStrip.position.set(0, 2.28, 0.72); bodyTilt.add(statusStrip);

    const jetFlames = [];
    const jetHalos = [];
    [-0.28, 0.28].forEach((x) => {
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.3, 12), trimMat);
      noz.position.set(x, 1.38, 0.58); bodyTilt.add(noz);

      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(0.17, 1.25, 10),
        new THREE.MeshBasicMaterial({ color: 0xffc65c, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      fl.rotation.x = Math.PI; fl.position.set(x, 0.68, 0.58); fl.visible = false;
      bodyTilt.add(fl); jetFlames.push(fl);

      const jh = makeGlow(0xffbe4d, 1.5, 0.78);
      jh.position.set(x, 1.2, 0.58); jh.visible = false;
      bodyTilt.add(jh); jetHalos.push(jh);
    });

    const head = new THREE.Group();
    head.position.set(0, 2.94, 0);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 18), suitMat);
    helm.castShadow = true; head.add(helm);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 16), visorMat);
    visor.scale.set(0.95, 0.7, 0.68); visor.position.set(0, 0.02, -0.22); head.add(visor);
    bodyTilt.add(head);

    const makeLeg = (x) => {
      const g = new THREE.Group();
      g.position.set(x, 1.28, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.68, 12), suitMat);
      thigh.position.y = -0.34; thigh.castShadow = true; g.add(thigh);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), trimMat);
      knee.position.set(0, -0.66, -0.04); g.add(knee);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.44, 12), suitMat);
      shin.position.y = -0.84; g.add(shin);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.54), trimMat);
      boot.position.set(0, -1.14, -0.08); boot.castShadow = true; g.add(boot);
      return g;
    };
    const legL = makeLeg(-0.28);
    const legR = makeLeg(0.28);
    bodyTilt.add(legL, legR);

    const armL = new THREE.Group();
    armL.position.set(-0.68, 2.26, 0);
    const lMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.82, 12), suitMat);
    lMesh.position.y = -0.36; armL.add(lMesh);
    const winch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.28), accentMat);
    winch.position.set(-0.06, -0.68, -0.1); armL.add(winch);
    const grappleNode = new THREE.Object3D();
    grappleNode.position.set(0, -0.72, -0.24); armL.add(grappleNode);
    bodyTilt.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.68, 2.26, -0.08);
    const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.84, 12), suitMat);
    rMesh.rotation.x = Math.PI / 2; rMesh.position.set(0, -0.08, -0.34); armR.add(rMesh);

    const weaponMount = new THREE.Group();
    weaponMount.position.set(0.05, -0.08, -0.85);
    armR.add(weaponMount);

    const weaponMeshes = buildWeaponModels();
    Object.values(weaponMeshes).forEach((w) => { w.mesh.visible = false; weaponMount.add(w.mesh); });
    weaponMeshes.pulse.mesh.visible = true;
    bodyTilt.add(armR);

    const shieldMat = Tex.createShieldMaterial(0x4de1ff);
    const shieldShell = new THREE.Mesh(new THREE.SphereGeometry(2.15, 18, 14), shieldMat);
    shieldShell.position.y = 1.8;
    root.add(shieldShell);

    return {
      group: root, bodyTilt, head, legL, legR, armL, armR,
      grappleNode, jetFlames, jetHalos, weaponMount, weaponMeshes,
      statusStrip, shieldShell, shieldMat
    };
  }

  // ---- 1st-Person EVA Weapon Viewmodel + Grapple Gauntlet (attached to camera!) ----
  function createFPRig() {
    const root = new THREE.Group();
    const gunPivot = new THREE.Group();
    gunPivot.position.set(0.46, -0.38, -0.78);
    root.add(gunPivot);

    // Subtle right forearm sleeve behind gun
    const sleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.19, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xdce7f5, metalness: 0.25, roughness: 0.4 })
    );
    sleeve.position.set(0.06, -0.12, 0.46);
    gunPivot.add(sleeve);

    const weaponMeshes = buildWeaponModels();
    Object.values(weaponMeshes).forEach((w) => {
      w.mesh.scale.setScalar(0.72);
      w.mesh.visible = false;
      gunPivot.add(w.mesh);
    });
    weaponMeshes.pulse.mesh.visible = true;

    // Left-hand grapple winch node (off lower-left edge)
    const fpGrappleNode = new THREE.Object3D();
    fpGrappleNode.position.set(-0.52, -0.38, -0.65);
    root.add(fpGrappleNode);

    root.visible = false;
    return { root, gunPivot, weaponMeshes, fpGrappleNode };
  }

  // ---- Flat-Topped 3D Asteroid Mesa ----
  function createFlatAsteroidMesh(ast) {
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    ast.poly.forEach((pt, idx) => {
      if (idx === 0) shape.moveTo(pt.x - ast.x, -(pt.z - ast.z));
      else shape.lineTo(pt.x - ast.x, -(pt.z - ast.z));
    });
    shape.closePath();

    const rTex = Tex.rockTextures(ast.biomeKey, ast.biome.top, ast.biome.dark, ast.biome.accentHex, ast.seed);
    const topMat = new THREE.MeshStandardMaterial({
      map: rTex.map, bumpMap: rTex.bumpMap, bumpScale: 0.55,
      roughnessMap: rTex.roughnessMap, roughness: 0.9, metalness: 0.12
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: rTex.map, color: ast.biome.sideColor, bumpMap: rTex.bumpMap,
      bumpScale: 0.95, roughness: 0.95, metalness: 0.08
    });

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: ast.slabThickness, bevelEnabled: true, bevelThickness: 1.4, bevelSize: 2.2, bevelSegments: 2
    });
    geo.rotateX(-Math.PI / 2);

    const slab = new THREE.Mesh(geo, [topMat, sideMat]);
    slab.position.set(ast.x, ast.topY - ast.slabThickness - 1.4, ast.z);
    slab.receiveShadow = true; slab.castShadow = true;
    slab.userData = { pickKind: "asteroid", refId: ast.id };
    group.add(slab);

    // Displaced, craggy multi-faceted rocky underside (much more realistic than a smooth cone!)
    const keelGeo = new THREE.ConeGeometry(Math.min(ast.rx, ast.rz) * 0.94, ast.keelDepth, 18, 5);
    const kPos = keelGeo.attributes.position;
    for (let i = 0; i < kPos.count; i++) {
      const vx = kPos.getX(i), vy = kPos.getY(i), vz = kPos.getZ(i);
      const rad = Math.hypot(vx, vz);
      if (rad > 1.2) {
        const crag = 0.82 + 0.3 * Math.abs(Math.sin(vx * 0.17 + vz * 0.13 + ast.seed)) * Math.cos(vy * 0.19 + ast.seed);
        kPos.setX(i, vx * crag);
        kPos.setZ(i, vz * crag);
        kPos.setY(i, vy + Math.sin(vx * 0.21 - vz * 0.15) * 1.4);
      }
    }
    keelGeo.computeVertexNormals();
    keelGeo.rotateX(Math.PI);
    const keel = new THREE.Mesh(keelGeo, sideMat);
    keel.position.set(ast.x, ast.topY - ast.slabThickness - ast.keelDepth * 0.48, ast.z);
    keel.scale.set(ast.rx / Math.min(ast.rx, ast.rz), 1, ast.rz / Math.min(ast.rx, ast.rz));
    keel.receiveShadow = true;
    group.add(keel);

    // Rugged rocky edge boulders around the flat mesa rim for genuine natural silhouette
    for (let i = 0; i < ast.poly.length; i++) {
      const pt = ast.poly[i];
      const next = ast.poly[(i + 1) % ast.poly.length];
      const mx = (pt.x + next.x) * 0.5;
      const mz = (pt.z + next.z) * 0.5;
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 + (i % 3) * 1.1, 0), sideMat);
      b.scale.set(1.4, 0.75, 1.1);
      b.position.set(mx, ast.topY - 2.2 - (i % 2) * 1.6, mz);
      b.rotation.set(i * 0.5, i * 1.1, i * 0.3);
      group.add(b);
    }

    // Glowing rim beacon pylons with additive glow halos
    const accentColor = new THREE.Color(ast.biome.accentHex);
    const accentMat = new THREE.MeshBasicMaterial({ color: accentColor });
    for (let i = 0; i < ast.poly.length; i += Math.max(2, Math.floor(ast.poly.length / 4))) {
      const pt = ast.poly[i];
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.44, 3.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x263142, metalness: 0.7, roughness: 0.35 })
      );
      post.position.set(pt.x, ast.topY + 1.5, pt.z);
      group.add(post);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), accentMat);
      lamp.position.set(pt.x, ast.topY + 3.4, pt.z);
      group.add(lamp);
      const glow = makeGlow(accentColor, 3.8, 0.65);
      glow.position.set(pt.x, ast.topY + 3.4, pt.z);
      group.add(glow);
    }

    // Haven Dock Repair Pad + Comms Spire
    if (ast.hasRepairPad) {
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(14.5, 40),
        new THREE.MeshBasicMaterial({ map: Tex.padTexture(), transparent: true, depthWrite: false })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(ast.padX, ast.topY + 0.18, ast.padZ);
      group.add(pad);

      const padGlow = new THREE.PointLight(0x4effa3, 1.8, 36);
      padGlow.position.set(ast.padX, ast.topY + 4, ast.padZ);
      group.add(padGlow);

      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.8, 1.8, 19, 8),
        new THREE.MeshStandardMaterial({ color: 0x334760, metalness: 0.7, roughness: 0.32 })
      );
      tower.position.set(ast.x - 18, ast.topY + 9.5, ast.z - 16);
      tower.castShadow = true;
      group.add(tower);
      const halo = makeGlow(0x4effa3, 5.5, 0.85);
      halo.position.set(ast.x - 18, ast.topY + 19.6, ast.z - 16);
      group.add(halo);
    }

    // Landmark rotating radar dish on Relay Gamma
    let landmarkSpin = null;
    if (ast.id === "ast_relay") {
      const dishBase = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 2.2, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x2c435c, metalness: 0.7, roughness: 0.35 })
      );
      dishBase.position.set(ast.x, ast.topY + 5, ast.z);
      group.add(dishBase);
      const dish = new THREE.Group();
      dish.position.set(ast.x, ast.topY + 11, ast.z);
      const bowl = new THREE.Mesh(
        new THREE.ConeGeometry(6.5, 2.5, 16, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x8cc8f0, metalness: 0.65, roughness: 0.25, side: THREE.DoubleSide })
      );
      bowl.rotation.x = Math.PI * 0.68;
      dish.add(bowl);
      const tip = makeGlow(0x70d6ff, 3.6, 0.9);
      tip.position.set(0, 1.5, -2.5);
      dish.add(tip);
      group.add(dish);
      landmarkSpin = dish;
    }

    // Giant glowing crystal spires on Vesper Spire
    if (ast.id === "ast_vesper") {
      const cMat = new THREE.MeshStandardMaterial({
        color: 0xc494ff, emissive: 0x6b2ec7, emissiveIntensity: 0.7, roughness: 0.14, metalness: 0.4
      });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spire = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), cMat);
        spire.scale.set(0.6, 2.8 + (i % 2) * 1.1, 0.6);
        spire.position.set(ast.x + Math.cos(a) * (ast.rx * 0.72), ast.topY + 7, ast.z + Math.sin(a) * (ast.rz * 0.72));
        group.add(spire);
      }
    }

    // Boss Obsidian Citadel Monoliths
    if (ast.isBoss) {
      const monoMat = new THREE.MeshStandardMaterial({
        color: 0x1c1722, emissive: 0x420818, emissiveIntensity: 0.55, roughness: 0.42, metalness: 0.68
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const h = 22 + (i % 2) * 10;
        const m = new THREE.Mesh(new THREE.BoxGeometry(4.2, h, 4.2), monoMat);
        const mx = ast.x + Math.cos(a) * (ast.rx * 0.72);
        const mz = ast.z + Math.sin(a) * (ast.rz * 0.72);
        m.position.set(mx, ast.topY + h / 2, mz);
        m.rotation.y = a; m.castShadow = true;
        group.add(m);
        const topGlow = makeGlow(0xff4d6d, 5.2, 0.75);
        topGlow.position.set(mx, ast.topY + h + 1, mz);
        group.add(topGlow);
      }
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(24, 26.8, 48),
        new THREE.MeshBasicMaterial({ color: 0xff4d6d, side: THREE.DoubleSide, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(ast.x, ast.topY + 0.22, ast.z);
      group.add(ring);
    }

    group.userData.landmarkSpin = landmarkSpin;
    return group;
  }

  function createEnemyMesh(type) {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x262030, metalness: 0.76, roughness: 0.28 });
    const armorRed = new THREE.MeshStandardMaterial({ color: 0x992e42, metalness: 0.52, roughness: 0.34 });
    const armorGold = new THREE.MeshStandardMaterial({ color: 0xdfa038, metalness: 0.72, roughness: 0.24 });
    const glowRed = new THREE.MeshBasicMaterial({ color: 0xff4d6d });

    if (type === "drone") {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 1), dark);
      core.scale.set(1.1, 0.7, 1.3); g.add(core);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), glowRed);
      eye.position.set(0, 0, -1.45); g.add(eye);
      const eyeGlow = makeGlow(0xff4d6d, 2.5, 0.78);
      eyeGlow.position.set(0, 0, -1.65); g.add(eyeGlow);
      [-1, 1].forEach((s) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 1.1), armorRed);
        wing.position.set(s * 1.9, 0.1, 0.3);
        wing.rotation.z = s * -0.2; g.add(wing);
      });
      return { group: g, head: g };
    }

    if (type === "trooper") {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.5, 0.8), armorRed);
      torso.position.y = 1.9; torso.castShadow = true; g.add(torso);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), dark);
      helm.position.y = 3.0; g.add(helm);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.22), glowRed);
      visor.position.set(0, 3.0, -0.42); g.add(visor);
      [-0.36, 0.36].forEach((x) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.25, 0.45), dark);
        leg.position.set(x, 0.62, 0); g.add(leg);
      });
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 1.5), dark);
      gun.position.set(0.76, 2.0, -0.65); g.add(gun);
      return { group: g, head: g };
    }

    if (type === "heavy") {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.5, 1.8), dark);
      torso.position.y = 2.6; torso.castShadow = true; g.add(torso);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), armorGold);
      dome.position.y = 4.1; g.add(dome);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.25), glowRed);
      eye.position.set(0, 4.05, -0.75); g.add(eye);
      [-0.72, 0.72].forEach((x) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.6, 0.9), armorGold);
        leg.position.set(x, 0.8, 0); g.add(leg);
      });
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 3.1, 0.35),
        new THREE.MeshStandardMaterial({ color: 0xffc857, emissive: 0x704800, emissiveIntensity: 0.45, metalness: 0.82, roughness: 0.18 })
      );
      shield.position.set(-0.6, 2.3, -1.55); g.add(shield);
      return { group: g, head: g };
    }

    if (type === "turret") {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.0, 1.5, 8), dark);
      base.position.y = 0.75; base.castShadow = true; g.add(base);
      const head = new THREE.Group();
      head.position.y = 2.0;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 2.8), armorRed);
      housing.castShadow = true; head.add(housing);
      const optic = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), glowRed);
      optic.position.set(0, 0.2, -1.45); head.add(optic);
      const opticGlow = makeGlow(0xff4d6d, 2.2, 0.75);
      opticGlow.position.set(0, 0.2, -1.65); head.add(opticGlow);
      [-0.75, 0.75].forEach((x) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.2, 10), dark);
        b.rotation.x = Math.PI / 2; b.position.set(x, -0.05, -2.5); head.add(b);
      });
      g.add(head);
      return { group: g, head };
    }

    // WARDEN-IX Boss
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 5.2, 4.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x221728, metalness: 0.82, roughness: 0.24 })
    );
    core.position.y = 4.6; core.castShadow = true; g.add(core);

    const heart = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 14), glowRed);
    heart.position.set(0, 4.9, -3.7); g.add(heart);
    const heartGlow = makeGlow(0xff4d6d, 10.5, 0.88);
    heartGlow.position.set(0, 4.9, -4.1); g.add(heartGlow);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.45, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0x8f1128, emissiveIntensity: 0.8 })
    );
    halo.rotation.x = Math.PI / 2; halo.position.y = 4.8; g.add(halo);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.4), armorRed);
      leg.position.set(Math.cos(a) * 5.8, 2.4, Math.sin(a) * 5.8);
      leg.rotation.z = Math.cos(a) * 0.42; leg.rotation.x = -Math.sin(a) * 0.42;
      leg.castShadow = true; g.add(leg);
    }
    [-4.8, 4.8].forEach((x) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.8, 6.6), dark);
      arm.position.set(x, 5.2, -3.2); g.add(arm);
    });

    const bossLight = new THREE.PointLight(0xff4d6d, 4.0, 56);
    bossLight.position.set(0, 6, -4); g.add(bossLight);
    return { group: g, head: g, halo };
  }

  function createGrappleBuoy() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.34, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x4de1ff, emissive: 0x2299c7, emissiveIntensity: 0.95, roughness: 0.18 })
    );
    g.add(ring);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), new THREE.MeshBasicMaterial({ color: 0xe6fbff }));
    g.add(core);
    g.add(makeGlow(0x4de1ff, 6.5, 0.55));
    return { group: g, ring, core };
  }

  function createDerelictPod() {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.6, 6.2),
      new THREE.MeshStandardMaterial({ color: 0x4e463a, metalness: 0.65, roughness: 0.42 })
    );
    g.add(shell);
    const band = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.65, 1.4), new THREE.MeshBasicMaterial({ color: 0xffbe4d }));
    g.add(band);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.14, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffbe4d, transparent: true, opacity: 0.72 })
    );
    g.add(ring);
    g.add(makeGlow(0xffbe4d, 7.5, 0.48));
    return { group: g, ring };
  }

  function createCrate() {
    return new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.8, 2.8),
      new THREE.MeshStandardMaterial({ map: Tex.crateTexture(), metalness: 0.36, roughness: 0.44 })
    );
  }

  function createOreCluster(accentHex) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.DodecahedronGeometry(2.1, 0),
      new THREE.MeshStandardMaterial({ color: 0x2a303c, roughness: 0.92 })
    );
    base.scale.set(1.2, 0.65, 1.1); base.position.y = 0.6;
    g.add(base);
    const crysMat = new THREE.MeshStandardMaterial({
      color: accentHex, emissive: accentHex, emissiveIntensity: 0.72, roughness: 0.14, metalness: 0.42
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.3;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.9 + (i % 2) * 0.4, 0), crysMat);
      c.scale.set(0.7, 2.1, 0.7);
      c.position.set(Math.cos(a) * 1.1, 1.9, Math.sin(a) * 1.1);
      c.rotation.set(i % 2 ? 0.3 : -0.25, a, 0.2);
      g.add(c);
    }
    const glow = makeGlow(accentHex, 5.2, 0.42);
    glow.position.y = 2.0;
    g.add(glow);
    return g;
  }

  function createBoulder(colorHex) {
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(3.2, 1),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.94, metalness: 0.06 })
    );
    m.scale.set(1.2, 0.78, 1.0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  window.Starfall3D.Models = {
    makeGlow,
    createShip,
    createCockpitRig,
    createAstronaut,
    createFPRig,
    createFlatAsteroidMesh,
    createEnemyMesh,
    createGrappleBuoy,
    createDerelictPod,
    createCrate,
    createOreCluster,
    createBoulder
  };
})();
