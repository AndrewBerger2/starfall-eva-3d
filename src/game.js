window.Starfall3D = window.Starfall3D || {};

(function () {
  const Audio = window.Starfall3D.Audio;
  const Weapons = window.Starfall3D.Weapons;
  const Models = window.Starfall3D.Models;
  const World = window.Starfall3D.World;
  const UI = window.Starfall3D.UI;
  const Tex = window.Starfall3D.Textures;
  const Carrier = window.Starfall3D.Carrier;
  const Assets = window.Starfall3D.Assets;

  const SUIT_RIGS = [
    { id: "vanguard", name: "VANGUARD RIG", perk: "Balanced hull, shield & thrusters", hp: 120, sh: 80, fuelMult: 1.0, blastMult: 1.0, w: 0 },
    { id: "breacher", name: "BREACHER RIG", perk: "+50% Shield • Breach Shotgun", hp: 130, sh: 130, fuelMult: 1.0, blastMult: 1.05, w: 1 },
    { id: "tempest", name: "TEMPEST RIG", perk: "+60% Jetpack Efficiency • Rail Lance", hp: 115, sh: 95, fuelMult: 0.4, blastMult: 1.0, w: 2 },
    { id: "pyroclast", name: "PYROCLAST RIG", perk: "+40% Hull • +30% AoE Blast • Nova", hp: 170, sh: 90, fuelMult: 0.9, blastMult: 1.3, w: 3 }
  ];
  const SUIT_ACCENTS = [
    { name: "Cyan Core", hex: "#4de1ff" },
    { name: "Solar Gold", hex: "#ffbe4d" },
    { name: "Emerald Arc", hex: "#4effa3" },
    { name: "Crimson Nova", hex: "#ff5d73" },
    { name: "Void Violet", hex: "#c494ff" }
  ];

  const glCanvas = document.getElementById("gl-canvas");
  const ovCanvas = document.getElementById("overlay-canvas");
  const ovCtx = ovCanvas.getContext("2d");

  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050916, 0.00068);
  scene.environment = Tex.buildEnvMap(renderer);

  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.15, 4200);
  scene.add(camera);

  // Real Post-Processing Bloom Composer (UnrealBloomPass!)
  let composer = null;
  let bloomPass = null;
  if (typeof THREE.EffectComposer !== "undefined" && typeof THREE.UnrealBloomPass !== "undefined") {
    try {
      composer = new THREE.EffectComposer(renderer);
      composer.addPass(new THREE.RenderPass(scene, camera));
      bloomPass = new THREE.UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.42, // strength
        0.55, // radius
        0.78  // threshold — only bright emissives bloom!
      );
      composer.addPass(bloomPass);
    } catch (_) {
      composer = null;
    }
  }

  // 1st-Person Cockpit & EVA Weapon Viewmodel Rigs (attached to camera!)
  const cockpitRig = Models.createCockpitRig();
  camera.add(cockpitRig);
  const fpRig = Models.createFPRig();
  camera.add(fpRig.root);

  // Dynamic Muzzle Flash Light (illuminates rocks & armor on every shot!)
  const muzzleLight = new THREE.PointLight(0x4de1ff, 0, 26);
  camera.add(muzzleLight);
  let muzzleLightTimer = 0;

  let swayX = 0, swayY = 0;
  const raycaster = new THREE.Raycaster();
  const centerNDC = new THREE.Vector2(0, 0);

  let width = window.innerWidth;
  let height = window.innerHeight;
  let time = 0;
  let lastNow = 0;
  let running = false;
  let pointerLocked = false;
  let dragLook = false;

  const keys = {};
  let mouseLeft = false;
  let wheelVX = 0, wheelVY = 0;
  let customPinSeq = 1;

  // Dynamic reusable vectors
  const vFwd = new THREE.Vector3();
  const vRight = new THREE.Vector3();
  const vTmp = new THREE.Vector3();
  const vTmp2 = new THREE.Vector3();
  const vCamTarget = new THREE.Vector3();
  const vLookAt = new THREE.Vector3();

  // Grapple 3D visual tether beam
  const tetherGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 8);
  tetherGeo.translate(0, 0.5, 0);
  tetherGeo.rotateX(Math.PI / 2);
  const tetherMesh = new THREE.Mesh(
    tetherGeo,
    new THREE.MeshBasicMaterial({ color: 0x4de1ff, transparent: true, opacity: 0.92 })
  );
  tetherMesh.visible = false;
  scene.add(tetherMesh);

  const anchorOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  anchorOrb.visible = false;
  scene.add(anchorOrb);

  // Expanding 3D Ping Sonar Sphere
  const sonarMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 18),
    new THREE.MeshBasicMaterial({
      color: 0x4effa3,
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false
    })
  );
  sonarMesh.visible = false;
  scene.add(sonarMesh);

  // Container for glowing 3D ping beacon pillars
  const beaconGroup = new THREE.Group();
  scene.add(beaconGroup);
  const beaconPool = new Map();

  let state = null;
  let world = null;
  let carrier = null;
  let shipModel = null;
  let astroModel = null;

  function buildGame() {
    // Clear previous scene entities if restarting
    if (world) {
      while (scene.children.length > 0) scene.remove(scene.children[0]);
      scene.add(camera, tetherMesh, anchorOrb, sonarMesh, beaconGroup);
      beaconPool.forEach((b) => beaconGroup.remove(b.group));
      beaconPool.clear();
    }

    world = World.buildWorld(scene);
    carrier = Carrier.buildCarrier(scene);
    const spShip = carrier.shipSpawnWorld;
    const spEva = carrier.evaSpawnWorld;

    shipModel = Models.createShip();
    shipModel.group.position.set(spShip.x, spShip.y, spShip.z);
    scene.add(shipModel.group);

    astroModel = Models.createAstronaut();
    astroModel.group.position.set(spEva.x, spEva.y, spEva.z);
    astroModel.group.visible = true;
    scene.add(astroModel.group);

    const ammo = {};
    Weapons.EVA_WEAPONS.forEach((w) => (ammo[w.id] = w.maxAmmo));

    // Start ON FOOT inside the AEGIS-01 Carrier Hangar overlooking your fighter & launch bay!
    state = {
      world,
      mode: "eva", // Start on the Carrier deck so you can walk around & pick your arsenal!
      cameraMode: "third",
      rigId: "vanguard",
      accentHex: "#4de1ff",
      fuelDrainMult: 1.0,
      blastMult: 1.0,
      inCarrier: true,
      onBridge: false,
      damageFlash: 0,
      yaw: -0.18,
      pitch: 0.04,
      shipRoll: 0,
      shake: 0,
      hitstop: 0,
      salvage: 0,
      kills: 0,
      bossDefeated: false,
      victoryShown: false,
      weaponIdx: 0,
      ammo,
      fireCd: 0,
      wheelOpen: false,
      wheelSelected: 0,
      pingTimer: 0,
      sonarLife: 0,
      alwaysShowPips: false,
      pingList: [
        {
          id: "starter_ship",
          refType: "ship",
          name: "VANGUARD-01",
          short: "SHIP",
          category: "Starter Ship",
          icon: "▲",
          color: "#4de1ff",
          locked: true
        },
        {
          id: "aegis_carrier",
          refType: "carrier",
          name: "AEGIS-01 Carrier",
          short: "CARRIER",
          category: "Mothership",
          icon: "⌂",
          color: "#4effa3"
        }
      ],
      resolvedPings: [],
      ship: {
        x: spShip.x, y: spShip.y, z: spShip.z,
        vx: 0, vy: 0, vz: 0,
        r: 5.2,
        hp: 150, maxHp: 150,
        shield: 100, maxShield: 100,
        shieldDelay: 0, shieldHit: 0,
        boost: 100,
        thrusting: false, boosting: false
      },
      player: {
        x: spEva.x, y: spEva.y, z: spEva.z,
        vx: 0, vy: 0, vz: 0,
        r: 1.4,
        hp: 120, maxHp: 120,
        shield: 80, maxShield: 80,
        shieldDelay: 0, shieldHit: 0,
        fuel: 100,
        jetting: false,
        groundedOn: null,
        runPhase: 0,
        stepTimer: 0,
        recoilAmt: 0
      },
      grapple: { active: false, x: 0, y: 0, z: 0, targetType: null, targetRef: null },
      grappleCandidate: null,
      nearAsteroid: null,
      projectiles: [],
      beams: [],
      particles: [],
      pickups: [],
      floatTexts: [],
      prompt: null,
      clearedCount: 0,
      totalSectors: world.asteroids.filter((a) => a.sectorObjective).length,
      aimTargetAtMenuOpen: null
    };

    equipWeaponMesh(0);
    // Apply any already-loaded GLB models on restart!
    if (Assets) {
      ["ship", "astronaut", "drone", "boss", "gunPulse", "gunHeavy"].forEach((k) => {
        const a = Assets.get(k);
        if (a) applyGLBModel(k, a);
      });
    }
    resolvePings();
  }

  function equipWeaponMesh(idx) {
    state.weaponIdx = idx;
    const activeId = Weapons.EVA_WEAPONS[idx].id;
    Object.entries(astroModel.weaponMeshes).forEach(([id, obj]) => {
      obj.mesh.visible = id === activeId;
    });
    Object.entries(fpRig.weaponMeshes).forEach(([id, obj]) => {
      obj.mesh.visible = id === activeId;
    });
  }

  function syncCameraModeVisibility() {
    const inShip = state.mode === "ship";
    const isFP = state.cameraMode === "first";
    shipModel.group.visible = !(inShip && isFP);
    astroModel.group.visible = !inShip && !isFP;
    cockpitRig.visible = running && inShip && isFP;
    fpRig.root.visible = running && !inShip && isFP;
  }

  function toggleCameraMode() {
    state.cameraMode = state.cameraMode === "third" ? "first" : "third";
    Audio.camToggle();
    syncCameraModeVisibility();
    UI.toast(
      state.cameraMode === "first"
        ? (state.mode === "ship" ? "Cockpit View (1st Person)" : "Helmet View (1st Person)")
        : (state.mode === "ship" ? "Chase View (3rd Person)" : "Over-the-Shoulder (3rd Person)"),
      "cyan"
    );
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    renderer.setSize(width, height, false);
    if (composer) composer.setSize(width, height);
    if (bloomPass) bloomPass.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ovCanvas.width = Math.floor(width * dpr);
    ovCanvas.height = Math.floor(height * dpr);
    ovCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Hot-swap real sculpted CC0 .glb models when loaded!
  function applyGLBModel(key, asset) {
    if (!asset || !state) return;
    if (key === "ship" && shipModel && !shipModel.hasGLB) {
      shipModel.hasGLB = true;
      // Keep thrusters, muzzles, nav lights, and shield shell; swap hull geometry
      const keep = new Set([shipModel.muzzleLeft, shipModel.muzzleRight, shipModel.engLight, shipModel.shieldShell, ...shipModel.flames, ...shipModel.glowSprites]);
      shipModel.group.children.slice().forEach((c) => {
        if (!keep.has(c) && !(c.isSprite)) shipModel.group.remove(c);
      });
      const hull = asset.scene.clone();
      shipModel.group.add(hull);
      if (carrier && carrier.wingmanPlaceholder && !carrier.wingmanHasGLB) {
        carrier.wingmanHasGLB = true;
        carrier.wingmanPlaceholder.clear();
        carrier.wingmanPlaceholder.add(asset.scene.clone());
      }
    } else if (key === "astronaut" && astroModel && !astroModel.hasGLB) {
      astroModel.hasGLB = true;
      // Hide procedural body while keeping weaponMount, grappleNode, jetFlames, and shieldShell
      astroModel.bodyTilt.children.slice().forEach((c) => {
        if (c !== astroModel.armR && c !== astroModel.armL && !astroModel.jetFlames.includes(c) && !astroModel.jetHalos.includes(c)) {
          c.visible = false;
        }
      });
      const model = asset.scene.clone();
      astroModel.bodyTilt.add(model);
      astroModel.glbModel = model;
    } else if (key === "drone") {
      world.enemies.forEach((en) => {
        if (en.type !== "drone" || en.hasGLB) return;
        en.hasGLB = true;
        en.model.group.clear();
        const dMesh = asset.scene.clone();
        en.model.group.add(dMesh);
        en.model.group.traverse((o) => {
          if (o.isMesh) { o.userData = { pickKind: "enemy", refId: en.id }; world.pickables.push(o); }
        });
      });
    } else if (key === "boss") {
      world.enemies.forEach((en) => {
        if (en.type !== "boss" || en.hasGLB) return;
        en.hasGLB = true;
        const keepHalo = en.model.halo;
        en.model.group.clear();
        const bMesh = asset.scene.clone();
        en.model.group.add(bMesh);
        if (keepHalo) { keepHalo.position.y = 5.4; en.model.group.add(keepHalo); }
        en.model.group.traverse((o) => {
          if (o.isMesh) { o.userData = { pickKind: "enemy", refId: en.id }; world.pickables.push(o); }
        });
      });
    } else if (key === "gunPulse" && fpRig.weaponMeshes.pulse && !fpRig.weaponMeshes.pulse.hasGLB) {
      const mObj = fpRig.weaponMeshes.pulse;
      mObj.hasGLB = true;
      mObj.mesh.clear();
      const gClone = asset.scene.clone();
      gClone.scale.setScalar(1.0);
      mObj.mesh.add(gClone);
      mObj.mesh.add(mObj.muzzle);
    } else if (key === "gunHeavy" && fpRig.weaponMeshes.shotgun && !fpRig.weaponMeshes.shotgun.hasGLB) {
      const mObj = fpRig.weaponMeshes.shotgun;
      mObj.hasGLB = true;
      mObj.mesh.clear();
      const gClone = asset.scene.clone();
      gClone.scale.setScalar(1.0);
      mObj.mesh.add(gClone);
      mObj.mesh.add(mObj.muzzle);
    }
  }

  const scorchGeo = new THREE.CircleGeometry(1, 16);
  scorchGeo.rotateX(-Math.PI / 2);
  const scorchMatBase = new THREE.MeshBasicMaterial({ color: 0x0b0d14, transparent: true, opacity: 0.58, depthWrite: false });
  function spawnScorch(x, y, z, r = 2.6) {
    const ast = world.asteroids.find((a) => World.pointInPolyXZ(x, z, a.poly) && Math.abs(y - a.topY) < 6);
    if (!ast) return;
    const m = new THREE.Mesh(scorchGeo, scorchMatBase.clone());
    m.position.set(x, ast.topY + 0.14, z);
    m.scale.setScalar(r);
    scene.add(m);
    state.particles.push({ mesh: m, decal: true, life: 9.0, maxLife: 9.0 });
  }

  function requestLock() {
    if (UI.isPingMenuOpen() || !running) return;
    if (glCanvas.requestPointerLock) {
      try { glCanvas.requestPointerLock(); } catch (_) {}
    }
  }

  function releaseLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
  }

  function getActiveEntity() {
    return state.mode === "ship" ? state.ship : state.player;
  }

  function isObjVisible(obj) {
    let cur = obj;
    while (cur) {
      if (cur.visible === false) return false;
      cur = cur.parent;
    }
    return true;
  }

  // Exact center-crosshair 3D aim point (eliminates over-the-shoulder parallax error!)
  function getAimWorldPoint(maxDist = 260) {
    raycaster.setFromCamera(centerNDC, camera);
    const hits = raycaster.intersectObjects(world.pickables, false).filter((h) => isObjVisible(h.object));
    if (hits.length > 0 && hits[0].distance <= maxDist) {
      return { point: hits[0].point.clone(), hit: hits[0] };
    }
    const p = new THREE.Vector3();
    raycaster.ray.at(maxDist, p);
    return { point: p, hit: null };
  }

  function addFloatText(x, y, z, text, color = "#ffffff") {
    state.floatTexts.push({ x, y, z, vy: 5.5, text, color, life: 0.85 });
  }

  function spawnBurst(x, y, z, count, colorHex, speed = 16, size = 0.7, life = 0.45) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const geo = new THREE.SphereGeometry(size, 6, 6);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.35) * Math.PI;
      const spd = speed * (0.35 + Math.random() * 0.85);
      scene.add(m);
      state.particles.push({
        mesh: m,
        vx: Math.cos(a) * Math.cos(el) * spd,
        vy: Math.sin(el) * spd,
        vz: Math.sin(a) * Math.cos(el) * spd,
        life: life * (0.6 + Math.random() * 0.55),
        maxLife: life
      });
    }
  }

  function spawnShockwave(x, y, z, maxR, colorHex, life = 0.38) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(1, 18, 12),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55, wireframe: true })
    );
    m.position.set(x, y, z);
    scene.add(m);
    state.particles.push({ mesh: m, ring: true, maxR, life, maxLife: life });
  }

  function spawnBeam(p1, p2, colorHex, radius = 0.18, life = 0.22) {
    const dir = vTmp.subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.05) return;
    const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
    geo.translate(0, len / 2, 0);
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 })
    );
    mesh.position.copy(p1);
    mesh.lookAt(p2);
    scene.add(mesh);
    state.beams.push({ mesh, life, maxLife: life });
  }

  // ---- Ping & Bookmark System (P / B) ----
  function resolvePings() {
    const resolved = [];
    const kept = [];
    for (const item of state.pingList) {
      if (item.refType === "ship") {
        resolved.push({ ...item, x: state.ship.x, y: state.ship.y, z: state.ship.z, yOff: 5.5, isShip: true });
        kept.push(item);
      } else if (item.refType === "carrier") {
        resolved.push({ ...item, x: Carrier.CARRIER.x, y: Carrier.CARRIER.y + 8, z: Carrier.CARRIER.z, yOff: 22 });
        kept.push(item);
      } else if (item.refType === "asteroid") {
        const a = world.asteroids.find((x) => x.id === item.refId);
        if (a) { resolved.push({ ...item, x: a.x, y: a.topY, z: a.z, yOff: 14 }); kept.push(item); }
      } else if (item.refType === "derelict") {
        const d = world.derelicts.find((x) => x.id === item.refId);
        if (d && !d.looted) { resolved.push({ ...item, x: d.x, y: d.y, z: d.z, yOff: 6 }); kept.push(item); }
      } else if (item.refType === "enemy") {
        const e = world.enemies.find((x) => x.id === item.refId);
        if (e && e.alive) { resolved.push({ ...item, x: e.x, y: e.y, z: e.z, yOff: e.r + 6 }); kept.push(item); }
      } else if (item.refType === "prop") {
        const p = world.props.find((x) => x.id === item.refId);
        if (p && p.hp > 0) { resolved.push({ ...item, x: p.x, y: p.y, z: p.z, yOff: 5 }); kept.push(item); }
      } else if (item.refType === "custom") {
        resolved.push({ ...item, yOff: 4 });
        kept.push(item);
      }
    }
    state.pingList = kept;
    state.resolvedPings = resolved;
    syncPingBeacons3D();
  }

  function syncPingBeacons3D() {
    const activeIds = new Set(state.resolvedPings.map((p) => p.id));
    for (const [id, b] of beaconPool.entries()) {
      if (!activeIds.has(id)) {
        beaconGroup.remove(b.group);
        beaconPool.delete(id);
      }
    }
    const show = state.pingTimer > 0 || state.alwaysShowPips;
    for (const p of state.resolvedPings) {
      let b = beaconPool.get(p.id);
      if (!b) {
        const g = new THREE.Group();
        const col = new THREE.Color(p.color);
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.9, 140, 10, 1, true),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
        );
        pillar.position.y = 70;
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(6.5, 0.35, 8, 28),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78 })
        );
        halo.rotation.x = Math.PI / 2;
        g.add(pillar, halo);
        beaconGroup.add(g);
        b = { group: g, pillar, halo };
        beaconPool.set(p.id, b);
      }
      b.group.position.set(p.x, p.y, p.z);
      const isBoarded = state.mode === "ship" && p.isShip;
      b.group.visible = show && !isBoarded;
      const op = state.pingTimer > 0 ? Math.min(1, state.pingTimer / 1.4) : 0.25;
      b.pillar.material.opacity = 0.26 * op;
      b.halo.material.opacity = 0.78 * op;
    }
  }

  function triggerPing() {
    resolvePings();
    const o = getActiveEntity();
    state.pingTimer = 8.5;
    state.sonarLife = 1.2;
    sonarMesh.position.set(o.x, o.y + 1.5, o.z);
    sonarMesh.scale.setScalar(2);
    sonarMesh.visible = true;
    Audio.ping(state.resolvedPings.length);
    UI.toast(`Pinged ${state.resolvedPings.length} tracked target${state.resolvedPings.length === 1 ? "" : "s"}`, "green");
  }

  function getTrackableCatalog() {
    const o = getActiveEntity();
    const dist = (x, y, z) => Math.round(Math.hypot(x - o.x, y - o.y, z - o.z));
    const isTrk = (id) => state.pingList.some((p) => p.id === id);
    const all = [
      {
        id: "starter_ship", refType: "ship", name: "VANGUARD-01", short: "SHIP",
        category: "Starter Ship", icon: "▲", color: "#4de1ff", locked: true, tracked: true,
        x: state.ship.x, y: state.ship.y, z: state.ship.z,
        dist: dist(state.ship.x, state.ship.y, state.ship.z),
        extra: state.mode === "ship" ? "Piloting now" : "Parked"
      },
      {
        id: "aegis_carrier", refType: "carrier", name: "AEGIS-01 Carrier", short: "CARRIER",
        category: "Mothership", icon: "⌂", color: "#4effa3", tracked: isTrk("aegis_carrier"),
        x: Carrier.CARRIER.x, y: Carrier.CARRIER.y + 8, z: Carrier.CARRIER.z,
        dist: dist(Carrier.CARRIER.x, Carrier.CARRIER.y + 8, Carrier.CARRIER.z),
        extra: "Hangar • Arsenal Bay • Bridge"
      }
    ];
    const boss = world.enemies.find((e) => e.type === "boss" && e.alive);
    if (boss) {
      all.push({
        id: boss.id, refType: "enemy", refId: boss.id, name: "WARDEN-IX", short: "BOSS",
        category: "Boss", icon: "☠", color: "#ff5d73", tracked: isTrk(boss.id),
        x: boss.x, y: boss.y, z: boss.z, dist: dist(boss.x, boss.y, boss.z), extra: "Obsidian Citadel"
      });
    }
    world.asteroids.forEach((a) => {
      all.push({
        id: a.id, refType: "asteroid", refId: a.id, name: a.name,
        short: a.name.split(" ")[0].toUpperCase(),
        category: a.safe ? "Repair Dock" : a.isBoss ? "Boss Mesa" : "Flat Asteroid",
        icon: a.safe ? "✚" : a.isBoss ? "◆" : "⬡",
        color: a.safe ? "#4effa3" : a.isBoss ? "#ff5d73" : a.biome.accentHex,
        tracked: isTrk(a.id), x: a.x, y: a.topY, z: a.z, dist: dist(a.x, a.topY, a.z),
        extra: a.cleared && !a.safe ? "Cleared" : a.desc
      });
    });
    world.derelicts.forEach((d) => {
      if (d.looted) return;
      all.push({
        id: d.id, refType: "derelict", refId: d.id, name: d.name, short: "LOOT",
        category: "Salvage Pod", icon: "◈", color: "#ffbe4d", tracked: isTrk(d.id),
        x: d.x, y: d.y, z: d.z, dist: dist(d.x, d.y, d.z), extra: `+${d.reward} salvage`
      });
    });
    state.pingList.forEach((p) => {
      if (p.refType === "custom") {
        all.push({ ...p, tracked: true, dist: dist(p.x, p.y, p.z), extra: "Custom 3D pin" });
      } else if (p.refType === "prop") {
        const pr = world.props.find((x) => x.id === p.refId);
        if (pr && pr.hp > 0) all.push({ ...p, tracked: true, x: pr.x, y: pr.y, z: pr.z, dist: dist(pr.x, pr.y, pr.z) });
      }
    });
    all.sort((a, b) => (a.locked ? -1 : b.locked ? 1 : a.dist - b.dist));
    return all;
  }

  function findAimTrackTarget() {
    const { hit } = getAimWorldPoint(360);
    if (!hit || !hit.object.userData.pickKind) return null;
    const { pickKind, refId } = hit.object.userData;
    const o = getActiveEntity();
    const isTrk = (id) => state.pingList.some((p) => p.id === id);
    const d = (x, y, z) => Math.round(Math.hypot(x - o.x, y - o.y, z - o.z));

    if (pickKind === "asteroid") {
      const a = world.asteroids.find((x) => x.id === refId);
      if (a) return { id: a.id, refType: "asteroid", refId: a.id, name: a.name, short: a.name.split(" ")[0].toUpperCase(), category: a.safe ? "Repair Dock" : "Flat Asteroid", icon: a.safe ? "✚" : "⬡", color: a.biome.accentHex, tracked: isTrk(a.id), dist: d(a.x, a.topY, a.z) };
    } else if (pickKind === "enemy") {
      const e = world.enemies.find((x) => x.id === refId && x.alive);
      if (e) return { id: e.id, refType: "enemy", refId: e.id, name: e.name, short: e.type.toUpperCase(), category: "Hostile", icon: "☠", color: "#ff5d73", tracked: isTrk(e.id), dist: d(e.x, e.y, e.z) };
    } else if (pickKind === "derelict") {
      const dr = world.derelicts.find((x) => x.id === refId && !x.looted);
      if (dr) return { id: dr.id, refType: "derelict", refId: dr.id, name: dr.name, short: "LOOT", category: "Salvage Pod", icon: "◈", color: "#ffbe4d", tracked: isTrk(dr.id), dist: d(dr.x, dr.y, dr.z) };
    } else if (pickKind === "prop") {
      const pr = world.props.find((x) => x.id === refId && x.hp > 0);
      if (pr) return { id: pr.id, refType: "prop", refId: pr.id, name: pr.name, short: pr.kind.toUpperCase(), category: pr.kind === "ore" ? "Crystal Vein" : "Crate", icon: "◇", color: "#ffd559", tracked: isTrk(pr.id), dist: d(pr.x, pr.y, pr.z) };
    }
    return null;
  }

  function toggleTrackItem(item, add) {
    if (item.locked) return;
    if (add) {
      if (!state.pingList.some((p) => p.id === item.id)) {
        state.pingList.push({
          id: item.id, refType: item.refType, refId: item.refId, name: item.name,
          short: item.short, category: item.category, icon: item.icon, color: item.color,
          x: item.x, y: item.y, z: item.z
        });
        Audio.bookmark(true);
        UI.toast(`Added "${item.name}" to Ping list`, "green");
      }
    } else {
      state.pingList = state.pingList.filter((p) => p.id !== item.id);
      Audio.bookmark(false);
      UI.toast(`Removed "${item.name}"`, "amber");
    }
    resolvePings();
    refreshPingMenu();
  }

  function dropCustomPin(customName) {
    const o = getActiveEntity();
    const id = "custom_" + customPinSeq++;
    const name = customName || `Pin #${customPinSeq - 1}`;
    state.pingList.push({
      id, refType: "custom", name, short: name.slice(0, 7).toUpperCase(),
      category: "Custom Pin", icon: "◉", color: "#c494ff", x: o.x, y: o.y, z: o.z
    });
    Audio.bookmark(true);
    UI.toast(`Pinned "${name}" — press P anytime!`, "amber");
    resolvePings();
    refreshPingMenu();
  }

  function refreshPingMenu() {
    if (!UI.isPingMenuOpen()) return;
    const all = getTrackableCatalog();
    const aim = state.aimTargetAtMenuOpen
      ? { ...state.aimTargetAtMenuOpen, tracked: state.pingList.some((p) => p.id === state.aimTargetAtMenuOpen.id) }
      : null;
    UI.renderPingMenu({ tracked: all.filter((i) => i.tracked), all, alwaysPips: state.alwaysShowPips, aimTarget: aim });
  }

  function setPingMenuOpen(open) {
    if (open) {
      if (UI.isArsenalMenuOpen()) setArsenalMenuOpen(false);
      if (state.wheelOpen) closeWeaponWheel(false);
      mouseLeft = false;
      state.aimTargetAtMenuOpen = findAimTrackTarget();
      releaseLock();
      UI.showPingMenu(true);
      refreshPingMenu();
    } else {
      state.aimTargetAtMenuOpen = null;
      UI.showPingMenu(false);
    }
  }

  // ---- L: Arsenal / Loadout Menu ----
  function refreshArsenalMenu() {
    UI.renderArsenalMenu(SUIT_RIGS, state.rigId, state.weaponIdx, SUIT_ACCENTS, state.accentHex);
  }
  function setArsenalMenuOpen(open) {
    if (open) {
      if (UI.isPingMenuOpen()) setPingMenuOpen(false);
      if (state.wheelOpen) closeWeaponWheel(false);
      mouseLeft = false;
      releaseLock();
      UI.showArsenalMenu(true);
      refreshArsenalMenu();
    } else {
      UI.showArsenalMenu(false);
    }
  }
  function selectRig(rigId) {
    const r = SUIT_RIGS.find((x) => x.id === rigId);
    if (!r) return;
    state.rigId = r.id;
    state.player.maxHp = r.hp; state.player.hp = r.hp;
    state.player.maxShield = r.sh; state.player.shield = r.sh;
    state.fuelDrainMult = r.fuelMult;
    state.blastMult = r.blastMult;
    equipWeaponMesh(r.w);
    Audio.bookmark(true);
    UI.toast(`Equipped ${r.name}!`, "amber");
    refreshArsenalMenu();
  }
  function selectAccent(hex) {
    state.accentHex = hex;
    const c = new THREE.Color(hex);
    if (astroModel.statusStrip) astroModel.statusStrip.material.color.copy(c);
    if (astroModel.shieldMat) astroModel.shieldMat.uniforms.uColor.value.copy(c);
    if (shipModel.shieldMat) shipModel.shieldMat.uniforms.uColor.value.copy(c);
    Audio.wheelTick();
    refreshArsenalMenu();
  }
  function repairAndRefill() {
    state.ship.hp = state.ship.maxHp; state.ship.shield = state.ship.maxShield; state.ship.boost = 100;
    state.player.hp = state.player.maxHp; state.player.shield = state.player.maxShield; state.player.fuel = 100;
    Weapons.EVA_WEAPONS.forEach((w) => (state.ammo[w.id] = w.maxAmmo));
    Audio.pickup();
    UI.toast("Suit, Ship & Arsenal 100% Restored!", "green");
  }
  function anyMenuOpen() {
    return UI.isPingMenuOpen() || UI.isArsenalMenuOpen();
  }

  // ---- Weapon Wheel (works inside Pointer Lock!) ----
  function openWeaponWheel() {
    if (UI.isPingMenuOpen()) return;
    state.wheelOpen = true;
    state.wheelSelected = state.weaponIdx;
    wheelVX = 0;
    wheelVY = -90;
    UI.showWeaponWheel(true);
    UI.renderWeaponWheel(state.wheelSelected, state.ammo, state.mode === "ship", wheelVX, wheelVY);
  }

  function closeWeaponWheel(equip = true) {
    if (!state.wheelOpen) return;
    state.wheelOpen = false;
    UI.showWeaponWheel(false);
    if (equip) {
      equipWeaponMesh(state.wheelSelected);
      UI.toast(`Equipped ${Weapons.EVA_WEAPONS[state.weaponIdx].name}`, "cyan");
    }
  }

  // ---- Ship Enter / Exit ----
  function toggleShip() {
    if (state.mode === "ship") {
      const s = state.ship;
      const rightX = Math.cos(state.yaw);
      const rightZ = -Math.sin(state.yaw);
      state.player.x = s.x + rightX * 8.2;
      state.player.y = s.y + 1.2;
      state.player.z = s.z + rightZ * 8.2;
      state.player.vx = rightX * 14;
      state.player.vy = 2;
      state.player.vz = rightZ * 14;
      state.player.fuel = 100;
      state.player.shield = state.player.maxShield;
      s.vx *= 0.2; s.vy *= 0.2; s.vz *= 0.2;
      s.thrusting = false; s.boosting = false;
      state.mode = "eva";
      state.grapple.active = false;
      syncCameraModeVisibility();
      Audio.airlock(true);
      spawnBurst(state.player.x, state.player.y + 1.5, state.player.z, 12, 0xcceeff, 12, 0.45, 0.35);
      UI.toast("EVA Deployed • [P] to ping ship • [Q] Weapon Wheel", "amber");
    } else {
      const d = Math.hypot(state.player.x - state.ship.x, state.player.y - state.ship.y, state.player.z - state.ship.z);
      if (d <= 18) {
        state.mode = "ship";
        releaseGrapple();
        syncCameraModeVisibility();
        state.ship.boost = Math.max(state.ship.boost, 45);
        Audio.airlock(false);
        UI.toast("Boarded VANGUARD-01", "cyan");
      }
    }
    syncPingBeacons3D();
  }

  // ---- 3D Grappling Hook ----
  function findGrappleCandidate() {
    if (state.mode !== "eva") return null;
    const p = state.player;
    const maxR = 115;
    raycaster.setFromCamera(centerNDC, camera);
    const ray = raycaster.ray;
    let best = null;
    let bestScore = Infinity;

    const consider = (x, y, z, type, ref, label, snapDist = 11) => {
      const dist = Math.hypot(x - p.x, y - p.y, z - p.z);
      if (dist < 6 || dist > maxR) return;
      vTmp.set(x, y, z);
      const perp = ray.distanceToPoint(vTmp);
      const fwd = vTmp.clone().sub(ray.origin).dot(ray.direction);
      if (fwd < 0) return;
      if (perp < snapDist && perp < bestScore) {
        bestScore = perp;
        best = { x, y, z, type, ref, label };
      }
    };

    world.buoys.forEach((b) => consider(b.x, b.y, b.z, "buoy", b, "BUOY", 12));
    consider(state.ship.x, state.ship.y, state.ship.z, "ship", state.ship, "VANGUARD-01", 11);
    world.enemies.forEach((e) => { if (e.alive) consider(e.x, e.y + 2, e.z, "enemy", e, e.name.toUpperCase(), 9); });

    // Also allow grappling straight to any flat asteroid or boulder under crosshair!
    const hits = raycaster.intersectObjects(world.pickables, false).filter((h) => isObjVisible(h.object));
    if (hits.length > 0 && hits[0].distance <= maxR && hits[0].distance > 6) {
      const pt = hits[0].point;
      if (!best || hits[0].distance < 70) {
        best = { x: pt.x, y: pt.y, z: pt.z, type: "point", ref: null, label: "SURFACE" };
      }
    }
    return best;
  }

  function fireGrapple() {
    if (state.mode !== "eva" || state.wheelOpen || UI.isPingMenuOpen()) return;
    const cand = findGrappleCandidate();
    if (!cand) {
      UI.toast("Aim at an asteroid, buoy, ship, or enemy to grapple", "amber");
      return;
    }
    state.grapple = { active: true, x: cand.x, y: cand.y, z: cand.z, targetType: cand.type, targetRef: cand.ref };
    Audio.grappleFire();
    Audio.grappleLatch();
    spawnBurst(cand.x, cand.y, cand.z, 8, 0x4de1ff, 14, 0.35, 0.25);
  }

  function releaseGrapple() {
    if (state.grapple.active) {
      state.grapple.active = false;
      tetherMesh.visible = false;
      anchorOrb.visible = false;
      Audio.grappleRelease();
    }
  }

  // ---- Combat ----
  function fireWeapon() {
    const aim = getAimWorldPoint(260).point;

    if (state.mode === "ship") {
      const w = Weapons.SHIP_LASER;
      if (state.fireCd > 0) return;
      state.fireCd = w.fireRate;
      Audio.shipLaser();
      shipModel.group.updateMatrixWorld(true);
      [shipModel.muzzleLeft, shipModel.muzzleRight].forEach((mz) => {
        const start = new THREE.Vector3();
        mz.getWorldPosition(start);
        const dir = aim.clone().sub(start).normalize();
        dir.x += (Math.random() - 0.5) * w.spread;
        dir.y += (Math.random() - 0.5) * w.spread;
        dir.z += (Math.random() - 0.5) * w.spread;
        dir.normalize();
        spawnProjectile("laser", start, dir.multiplyScalar(w.speed), 0x6ad8ff, w.damage, w.armorMult, true, 1.35, 0.28);
      });
      return;
    }

    const w = Weapons.EVA_WEAPONS[state.weaponIdx];
    if (state.fireCd > 0 || state.ammo[w.id] < w.ammoCost) return;
    state.fireCd = w.fireRate;
    state.ammo[w.id] -= w.ammoCost;
    state.player.recoilAmt = Math.min(1, state.player.recoilAmt + 0.7);
    state.shake = Math.max(state.shake, w.recoil * 10);
    UI.pulseRecoil();

    const wObj = state.cameraMode === "first" ? fpRig.weaponMeshes[w.id] : astroModel.weaponMeshes[w.id];
    const start = new THREE.Vector3();
    wObj.muzzle.getWorldPosition(start);
    const dir = aim.clone().sub(start).normalize();

    // Dynamic 3D muzzle flash light illuminating nearby asteroid surface!
    muzzleLight.color.setHex(w.projColor);
    muzzleLight.position.set(0.45, -0.2, -1.6);
    muzzleLight.intensity = 4.2;
    muzzleLightTimer = 0.08;

    if (w.id === "pulse") {
      Audio.pulse();
      dir.x += (Math.random() - 0.5) * w.spread;
      dir.y += (Math.random() - 0.5) * w.spread;
      dir.z += (Math.random() - 0.5) * w.spread;
      dir.normalize();
      spawnProjectile("bullet", start, dir.multiplyScalar(w.speed), w.projColor, w.damage, w.armorMult, false, 1.2, 0.24);
    } else if (w.id === "shotgun") {
      Audio.shotgun();
      for (let i = 0; i < w.pellets; i++) {
        const d = dir.clone();
        d.x += (Math.random() - 0.5) * w.spread;
        d.y += (Math.random() - 0.5) * w.spread;
        d.z += (Math.random() - 0.5) * w.spread;
        d.normalize();
        spawnProjectile("bullet", start, d.multiplyScalar(w.speed), w.projColor, w.damage, w.armorMult, false, w.life, 0.22, w.knockback);
      }
      spawnBurst(start.x, start.y, start.z, 8, 0xffd088, 12, 0.24, 0.16);
    } else if (w.id === "rail") {
      Audio.rail();
      const end = start.clone().addScaledVector(dir, w.range);
      spawnBeam(start, end, w.projColor, 0.34, 0.32);
      const seg = new THREE.Line3(start, end);
      const cp = new THREE.Vector3();
      let hits = 0;
      world.enemies.forEach((en) => {
        if (!en.alive) return;
        const ec = new THREE.Vector3(en.x, en.y + (en.type === "boss" ? 4.5 : 2), en.z);
        seg.closestPointToPoint(ec, true, cp);
        if (cp.distanceTo(ec) <= en.r + 2.2) {
          damageEnemy(en, w.damage, w.armorMult, false, dir.x * 16, dir.z * 16);
          hits++;
        }
      });
      world.props.forEach((pr) => {
        if (!pr.destructible || pr.hp <= 0) return;
        const pc = new THREE.Vector3(pr.x, pr.y, pr.z);
        seg.closestPointToPoint(pc, true, cp);
        if (cp.distanceTo(pc) <= pr.r + 1.8) damageProp(pr, w.damage);
      });
      if (hits > 0) state.hitstop = 0.035;
    } else if (w.id === "nova") {
      Audio.nova();
      spawnProjectile("nova", start, dir.multiplyScalar(w.speed), w.projColor, w.damage, w.armorMult, false, w.life, 0.65, 0, w.blastRadius);
    } else if (w.id === "arc") {
      Audio.arc();
      fireArc3D(start, dir, w);
    } else if (w.id === "vortex") {
      Audio.vortex();
      spawnProjectile("vortex", start, dir.multiplyScalar(w.speed), w.projColor, w.damage, w.armorMult, false, w.life, 0.95, 0, w.blastRadius, w.pullRadius);
    }
  }

  function fireArc3D(start, dir, w) {
    const end = start.clone().addScaledVector(dir, w.range);
    const seg = new THREE.Line3(start, end);
    const cp = new THREE.Vector3();
    let first = null, bestD = Infinity;
    world.enemies.forEach((en) => {
      if (!en.alive) return;
      const ec = new THREE.Vector3(en.x, en.y + 2.2, en.z);
      seg.closestPointToPoint(ec, true, cp);
      if (cp.distanceTo(ec) <= en.r + 6.5) {
        const d = start.distanceTo(ec);
        if (d < bestD) { bestD = d; first = en; }
      }
    });
    if (!first) {
      spawnBeam(start, start.clone().addScaledVector(dir, 55), w.projColor, 0.14, 0.12);
      return;
    }
    const seen = new Set();
    let cur = first;
    let prev = start.clone();
    for (let c = 0; c < w.chains && cur; c++) {
      seen.add(cur.id);
      const tgt = new THREE.Vector3(cur.x, cur.y + 2.2, cur.z);
      spawnBeam(prev, tgt, w.projColor, 0.22 - c * 0.04, 0.14);
      damageEnemy(cur, w.damage * (c === 0 ? 1 : 0.8), w.armorMult, false, 0, 0);
      cur.stunTimer = Math.max(cur.stunTimer, cur.type === "boss" ? 0.12 : 0.5);
      prev = tgt;
      let nxt = null, nd = w.chainRange;
      world.enemies.forEach((o) => {
        if (!o.alive || seen.has(o.id)) return;
        const d = Math.hypot(o.x - cur.x, o.y - cur.y, o.z - cur.z);
        if (d < nd) { nd = d; nxt = o; }
      });
      cur = nxt;
    }
  }

  function spawnProjectile(kind, start, vel, colorHex, damage, armorMult, fromShip, life, radius, knockback = 0, blastRadius = 0, pullRadius = 0, fromPlayer = true) {
    const geo = kind === "laser" || kind === "bullet"
      ? new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 2.8, 6)
      : new THREE.SphereGeometry(radius, 12, 10);
    if (kind === "laser" || kind === "bullet") geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colorHex }));
    mesh.position.copy(start);
    mesh.lookAt(start.clone().add(vel));
    // Additive glow halo on every projectile for crisp bloom-like shine!
    const halo = Models.makeGlow(colorHex, kind === "vortex" ? 4.2 : kind === "nova" ? 3.2 : 1.7, 0.72);
    mesh.add(halo);
    scene.add(mesh);
    state.projectiles.push({ kind, mesh, vx: vel.x, vy: vel.y, vz: vel.z, damage, armorMult, fromShip, fromPlayer, life, radius, knockback, blastRadius, pullRadius, colorHex });
  }

  function explode3D(x, y, z, radius, damage, armorMult, colorHex) {
    radius *= (state.blastMult || 1.0);
    Audio.explosion(radius > 14);
    state.shake = Math.max(state.shake, radius > 14 ? 0.9 : 0.45);
    spawnShockwave(x, y, z, radius, colorHex, 0.38);
    spawnBurst(x, y, z, 22, colorHex, 28, 0.85, 0.55);
    spawnScorch(x, y, z, Math.max(2.8, radius * 0.35));
    world.enemies.forEach((en) => {
      if (!en.alive) return;
      const d = Math.hypot(en.x - x, en.y + 2 - y, en.z - z);
      if (d <= radius + en.r) {
        const fall = 1 - Math.min(0.65, (d / (radius + en.r)) * 0.65);
        damageEnemy(en, damage * fall, armorMult, false, ((en.x - x) / (d || 1)) * 22, ((en.z - z) / (d || 1)) * 22);
      }
    });
    world.props.forEach((pr) => {
      if (!pr.destructible || pr.hp <= 0) return;
      if (Math.hypot(pr.x - x, pr.y - y, pr.z - z) <= radius + pr.r) damageProp(pr, damage);
    });
  }

  function damageEnemy(en, rawDmg, armorMult, fromShip, kbx = 0, kbz = 0) {
    if (!en.alive) return;
    let eff = rawDmg;
    let resist = false;
    if (en.armor > 0) {
      const rf = 1 - en.armor * (fromShip ? 0.92 : 0.44);
      eff = Math.max(fromShip && en.armor > 0.5 ? 1 : 2, rawDmg * Math.max(0.18, rf) * armorMult);
      if (fromShip && en.armor >= 0.35) resist = true;
    } else {
      eff = rawDmg * armorMult;
    }
    const dmg = Math.round(eff);
    en.hp -= dmg;
    if (!en.static && en.type !== "boss") { en.vx += kbx; en.vz += kbz; }
    UI.triggerHitmarker(resist);

    if (resist) {
      Audio.ricochet();
      addFloatText(en.x, en.y + en.r + 3.2, en.z, `${dmg} RESIST`, "#a3b8d4");
      spawnBurst(en.x, en.y + 2.5, en.z, 4, 0xc8def5, 14, 0.25, 0.2);
    } else {
      Audio.hit();
      addFloatText(en.x, en.y + en.r + 3.2, en.z, `${dmg}`, fromShip ? "#8ce6ff" : "#ffe680");
      spawnBurst(en.x, en.y + 2.5, en.z, 5, 0xffbe5c, 12, 0.32, 0.22);
    }

    if (en.hp <= 0) {
      en.alive = false;
      en.model.group.visible = false;
      state.kills++;
      Audio.explosion(en.type === "boss" || en.type === "heavy");
      state.shake = Math.max(state.shake, en.type === "boss" ? 1.4 : 0.5);
      spawnShockwave(en.x, en.y + 2.5, en.z, en.type === "boss" ? 28 : 9, 0xff9257, 0.42);
      spawnBurst(en.x, en.y + 2.5, en.z, en.type === "boss" ? 42 : 16, 0xffbe4d, 26, 0.72, 0.55);
      const drops = en.type === "boss" ? 8 : en.type === "heavy" ? 3 : 1;
      for (let i = 0; i < drops; i++) {
        spawnPickup(Math.random() < 0.3 ? "heal" : "salvage", Math.round(en.score / drops), en.x + (Math.random() - 0.5) * 4, en.y + 2, en.z + (Math.random() - 0.5) * 4);
      }
      if (en.type === "boss") {
        state.bossDefeated = true;
        state.salvage += 300;
        Audio.sectorClear();
        UI.toast("WARDEN-IX DESTROYED! +300 Salvage", "green");
        setTimeout(() => {
          if (!state.victoryShown) {
            state.victoryShown = true;
            releaseLock();
            UI.showEndOverlay("SECTOR SECURED", "OBSIDIAN CITADEL CLEARED", "You conquered the 3D flat asteroid mesas and destroyed Warden-IX!", [
              { label: "SALVAGE", value: state.salvage },
              { label: "KILLS", value: state.kills },
              { label: "OUTPOSTS", value: `${state.clearedCount}/${state.totalSectors}` }
            ]);
          }
        }, 700);
      }
      checkAsteroidCleared(en.asteroidId);
      resolvePings();
    }
  }

  function damageProp(pr, dmg) {
    if (!pr.destructible || pr.hp <= 0) return;
    pr.hp -= dmg;
    spawnBurst(pr.x, pr.y, pr.z, 4, 0xffd559, 10, 0.28, 0.2);
    if (pr.hp <= 0) {
      pr.mesh.visible = false;
      Audio.explosion(false);
      spawnBurst(pr.x, pr.y, pr.z, 14, 0xffd559, 18, 0.5, 0.4);
      spawnPickup("salvage", pr.kind === "ore" ? 28 : 22, pr.x, pr.y + 1, pr.z);
      if (pr.kind === "crate") spawnPickup("heal", 28, pr.x + 2, pr.y + 1, pr.z);
      resolvePings();
    }
  }

  function spawnPickup(kind, value, x, y, z) {
    const col = kind === "heal" ? 0x4effa3 : 0xffbe4d;
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.05, 0),
      new THREE.MeshBasicMaterial({ color: col })
    );
    m.position.set(x, y, z);
    scene.add(m);
    state.pickups.push({ kind, value, x, y, z, mesh: m });
  }

  function checkAsteroidCleared(astId) {
    const a = world.asteroids.find((x) => x.id === astId);
    if (!a || a.safe || a.cleared) return;
    if (!world.enemies.some((e) => e.alive && e.asteroidId === astId)) {
      a.cleared = true;
      state.clearedCount = world.asteroids.filter((x) => x.sectorObjective && x.cleared).length;
      state.salvage += 60;
      Audio.sectorClear();
      UI.toast(`${a.name} Cleared! +60 Salvage`, "green");
    }
  }

  function damagePlayer(amount) {
    const ent = getActiveEntity();
    ent.shieldDelay = 2.6;
    ent.shieldHit = 1.0;
    state.damageFlash = 0.72;
    state.shake = Math.max(state.shake, 0.42);
    Audio.playerHurt();
    if (ent.shield > 0) {
      const ab = Math.min(ent.shield, amount);
      ent.shield -= ab;
      amount -= ab;
    }
    if (amount > 0) {
      ent.hp -= amount;
      if (state.mode === "ship" && ent.hp <= 15) {
        ent.hp = 15; ent.shield = 30;
        UI.toast("VANGUARD-01 Emergency Hull Shield! Visit Haven Dock.", "amber");
      } else if (state.mode === "eva" && ent.hp <= 0) {
        state.player.hp = state.player.maxHp;
        state.player.shield = state.player.maxShield;
        state.player.fuel = 100;
        state.ship.x = -66; state.ship.y = 6; state.ship.z = 30;
        state.ship.vx = state.ship.vy = state.ship.vz = 0;
        state.ship.hp = state.ship.maxHp;
        state.mode = "ship";
        astroModel.group.visible = false;
        releaseGrapple();
        UI.toast("Emergency Recall to Haven Dock! Bookmarks preserved.", "coral");
      }
    }
  }

  // ---- Main Update ----
  function update(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    time += dt;

    // Gentle living world animations
    world.planetGroup.rotation.y = time * 0.004;
    if (carrier) {
      carrier.fieldMat.uniforms.uTime.value = time;
      carrier.holoGlobe.rotation.y = time * 0.6;
      carrier.armoryRing.rotation.z = time * 1.1;
    }
    world.asteroids.forEach((a) => {
      if (a.mesh.userData.landmarkSpin) a.mesh.userData.landmarkSpin.rotation.y = time * 0.65;
    });
    if (world.dustPts && state) {
      const o = getActiveEntity();
      world.dustPts.position.set(Math.round(o.x / 180) * 180, Math.round(o.y / 90) * 90, Math.round(o.z / 180) * 180);
    }
    if (muzzleLightTimer > 0) {
      muzzleLightTimer -= dt;
      muzzleLight.intensity = Math.max(0, (muzzleLightTimer / 0.08) * 4.2);
    }
    if (state && state.damageFlash > 0) {
      state.damageFlash = Math.max(0, state.damageFlash - dt * 2.2);
    }
    world.buoys.forEach((b) => {
      b.model.ring.rotation.y = time * 1.4 + b.phase;
      b.model.ring.rotation.x = Math.sin(time * 0.9 + b.phase) * 0.5;
      b.model.core.rotation.y = -time * 2.2;
    });
    world.derelicts.forEach((d) => {
      if (d.looted) return;
      d.model.group.rotation.y += dt * 0.4;
      d.model.ring.rotation.x = time * 0.9;
    });
    world.miniRocks.forEach((mr) => {
      mr.mesh.rotation.y += mr.spin * dt;
      mr.mesh.rotation.x += mr.spin * 0.6 * dt;
    });

    if (!running) {
      // Dramatic Title Screen framing the AEGIS-01 Carrier Hangar, VANGUARD-01 & Ringed Planet!
      const ang = Math.sin(time * 0.22) * 0.35;
      camera.position.set(Math.sin(ang) * 22, 13.5 + Math.sin(time * 0.35) * 1.5, 146);
      camera.lookAt(0, 7, 68);
      Audio.setThruster(0);
      return;
    }

    if (anyMenuOpen()) {
      Audio.setThruster(0);
      return;
    }

    if (state.hitstop > 0) { state.hitstop -= dt; return; }

    const sdt = dt * (state.wheelOpen ? 0.18 : 1.0);
    if (state.fireCd > 0) state.fireCd -= sdt;
    if (state.pingTimer > 0) {
      state.pingTimer = Math.max(0, state.pingTimer - dt);
      syncPingBeacons3D();
    }
    if (state.sonarLife > 0) {
      state.sonarLife -= dt;
      const prog = 1 - Math.max(0, state.sonarLife / 1.2);
      sonarMesh.scale.setScalar(2 + prog * 280);
      sonarMesh.material.opacity = (1 - prog) * 0.42;
      if (state.sonarLife <= 0) sonarMesh.visible = false;
    }

    Weapons.EVA_WEAPONS.forEach((w) => {
      state.ammo[w.id] = Math.min(w.maxAmmo, state.ammo[w.id] + w.rechargePerSec * sdt);
    });

    if (state.mode === "ship") updateShip(sdt);
    else updateEVA(sdt);

    updateEnemies(sdt);
    updateProjectiles(sdt);
    updatePickups(sdt);
    updateFX(sdt);
    updateRepairPad(sdt);
    updateCamera(dt);
    updatePrompt();
    resolvePings();
    UI.updateHUD(state, dt);
  }

  // Solid 3D collision against ALL flat asteroid mesas (top plateau, cliff walls, AND tapered underside rock!)
  function isPointInsideMesa(x, y, z, pad = 0) {
    for (const a of world.asteroids) {
      const top = a.topY + pad;
      const mid = a.topY - a.slabThickness - 1.4;
      const bot = mid - a.keelDepth - pad;
      if (y > top || y < bot) continue;
      if (y >= mid) {
        if (World.pointInPolyXZ(x, z, a.poly)) return a;
      } else {
        // Tapered rocky underside ellipse volume
        const t = Math.max(0, (y - bot) / Math.max(0.01, mid - bot)); // 0 at bottom tip, 1 at slab belly
        const scale = Math.max(0.14, t * 1.04);
        const dx = (x - a.x) / (a.rx * scale + pad);
        const dz = (z - a.z) / (a.rz * scale + pad);
        if (dx * dx + dz * dz <= 1.0) return a;
      }
    }
    return null;
  }

  function resolveMesaCollisions(ent, radXZ, topClearance, isShip) {
    let hitSomething = false;
    for (const a of world.asteroids) {
      const top = a.topY + topClearance;
      const slabBot = a.topY - a.slabThickness - 1.8;
      const keelTip = slabBot - a.keelDepth - radXZ * 0.45;
      if (ent.y > top + 0.5 || ent.y < keelTip) continue;

      // Upper slab band (flat plateau top + vertical bevelled cliff walls)
      if (ent.y >= slabBot - radXZ * 0.35) {
        const inside = World.pointInPolyXZ(ent.x, ent.z, a.poly);
        const edge = World.closestPointOnPolyXZ(ent.x, ent.z, a.poly);
        if (!inside && (!edge || edge.dist > radXZ)) continue;

        // If near the top surface, land / glide cleanly on top!
        if (ent.y >= a.topY - (isShip ? 2.5 : 3.2)) {
          if (ent.y < top) {
            ent.y = top;
            if (ent.vy < 0) ent.vy = 0;
            hitSomething = true;
          }
        } else {
          // Vertical cliff wall! Push strictly OUTWARD past the polygon edge
          let nx = ent.x - edge.x;
          let nz = ent.z - edge.z;
          const len = Math.hypot(nx, nz) || 0.001;
          nx /= len; nz /= len;
          if (inside) { nx = -nx; nz = -nz; }
          ent.x = edge.x + nx * (radXZ + 0.45);
          ent.z = edge.z + nz * (radXZ + 0.45);
          const vn = ent.vx * nx + ent.vz * nz;
          if (vn < 0) {
            ent.vx -= nx * vn * 1.25;
            ent.vz -= nz * vn * 1.25;
          }
          hitSomething = true;
        }
      } else {
        // Tapered rocky underside keel! Push smoothly outward & downward along slope
        const t = Math.max(0.05, Math.min(1, (ent.y - keelTip) / Math.max(1, slabBot - keelTip)));
        const rx = a.rx * (0.14 + t * 0.92) + radXZ;
        const rz = a.rz * (0.14 + t * 0.92) + radXZ;
        const dx = ent.x - a.x;
        const dz = ent.z - a.z;
        const nd = Math.hypot(dx / rx, dz / rz);
        if (nd < 1.0) {
          if (nd < 0.001) {
            ent.y = keelTip - 0.6;
            if (ent.vy > 0) ent.vy = -Math.abs(ent.vy) * 0.3;
          } else {
            const push = 1.02 / nd;
            ent.x = a.x + dx * push;
            ent.z = a.z + dz * push;
            ent.y -= 0.45;
            const dLen = Math.hypot(dx, dz) || 1;
            const nx = dx / dLen, nz = dz / dLen;
            const vn = ent.vx * nx + ent.vz * nz;
            if (vn < 0) {
              ent.vx -= nx * vn * 1.2;
              ent.vz -= nz * vn * 1.2;
            }
            if (ent.vy > 0) ent.vy *= -0.25;
          }
          hitSomething = true;
        }
      }
    }
    return hitSomething;
  }

  function updateShip(dt) {
    const s = state.ship;
    vFwd.set(-Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), -Math.cos(state.yaw) * Math.cos(state.pitch)).normalize();
    vRight.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw)).normalize();

    let f = 0, r = 0, u = 0;
    if (keys.KeyW || keys.ArrowUp) f += 1;
    if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) r += 1;
    if (keys.KeyA || keys.ArrowLeft) r -= 1;
    if (keys.Space) u += 1;
    if (keys.KeyC || keys.ControlLeft) u -= 1;

    const moving = f !== 0 || r !== 0 || u !== 0;
    const boost = (keys.ShiftLeft || keys.ShiftRight) && moving && s.boost > 2;
    s.thrusting = moving;
    s.boosting = boost;
    const accel = boost ? 165 : 92;

    s.vx += (vFwd.x * f + vRight.x * r) * accel * dt;
    s.vy += (vFwd.y * f + u) * accel * dt;
    s.vz += (vFwd.z * f + vRight.z * r) * accel * dt;

    if (boost) s.boost = Math.max(0, s.boost - 32 * dt);
    else s.boost = Math.min(100, s.boost + 24 * dt);

    const drag = Math.pow(0.18, dt);
    s.vx *= drag; s.vy *= drag; s.vz *= drag;
    s.x = clamp(s.x + s.vx * dt, -460, 460);
    s.y = clamp(s.y + s.vy * dt, -110, 180);
    s.z = clamp(s.z + s.vz * dt, -460, 460);

    // Solid Carrier Hangar Bay bounds + flat asteroid collisions!
    Carrier.resolveCarrierBounds(s, true);
    state.inCarrier = Carrier.isInsideCarrierXZ(s.x, s.z, 0) && s.y < 32;
    if (resolveMesaCollisions(s, 5.2, 4.4, true) && Math.hypot(s.vx, s.vy, s.vz) > 12) {
      state.shake = Math.max(state.shake, 0.28);
      spawnBurst(s.x, s.y - 1.5, s.z, 5, 0xffd28a, 14, 0.26, 0.2);
    }

    state.shipRoll += ((-r * 0.34) - state.shipRoll) * Math.min(1, 7 * dt);
    shipModel.group.position.set(s.x, s.y, s.z);
    shipModel.group.rotation.order = "YXZ";
    shipModel.group.rotation.set(state.pitch * 0.85, state.yaw, state.shipRoll);

    const flLen = boost ? 2.1 + Math.random() * 0.8 : moving ? 1.1 + Math.random() * 0.35 : 0.45;
    shipModel.flames.forEach((fl) => {
      fl.scale.set(boost ? 1.3 : 1, flLen, boost ? 1.3 : 1);
      fl.material.color.setHex(boost ? 0xffbe4d : 0x4de1ff);
    });
    shipModel.engLight.intensity = boost ? 3.2 : moving ? 2.0 : 1.0;

    // Engine plasma contrails streaming behind VANGUARD-01!
    if ((moving || boost) && Math.random() < (boost ? 0.85 : 0.42)) {
      const trailCol = boost ? 0xffbe4d : 0x4de1ff;
      [-1.1, 1.1].forEach((ox) => {
        const tp = new THREE.Vector3(ox, -0.05, 4.4);
        shipModel.group.localToWorld(tp);
        spawnBurst(tp.x, tp.y, tp.z, 1, trailCol, 2.5, boost ? 0.52 : 0.34, boost ? 0.55 : 0.36);
      });
    }

    if (s.shieldDelay > 0) s.shieldDelay -= dt;
    else s.shield = Math.min(s.maxShield, s.shield + 18 * dt);
    if (s.shieldHit > 0) s.shieldHit = Math.max(0, s.shieldHit - 3.5 * dt);
    shipModel.shieldMat.uniforms.uOpacity.value = s.shieldHit * 0.9;
    shipModel.shieldMat.uniforms.uTime.value = time;
    syncCameraModeVisibility();

    state.nearAsteroid = world.asteroids.find((a) => Math.hypot(s.x - a.x, s.z - a.z) < a.rx + 28) || null;
    Audio.setThruster(boost ? 0.9 : moving ? 0.42 : 0);

    if (mouseLeft && !state.wheelOpen) fireWeapon();
  }

  function updateEVA(dt) {
    const p = state.player;
    vFwd.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw)).normalize();
    vRight.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw)).normalize();

    let f = 0, r = 0, u = 0;
    if (keys.KeyW || keys.ArrowUp) f += 1;
    if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) r += 1;
    if (keys.KeyA || keys.ArrowLeft) r -= 1;
    if (keys.Space) u += 1;
    if (keys.KeyC || keys.ControlLeft) u -= 1;
    const movingXZ = f !== 0 || r !== 0;

    // Detect if standing inside AEGIS-01 Carrier Hangar/Bridge OR on a flat asteroid slab!
    const carrierFloor = Carrier.getCarrierFloorY(p.x, p.z);
    const onCarrier = carrierFloor !== null && p.y <= carrierFloor + 1.4 && p.vy <= 2.5 && p.y < 26;
    state.inCarrier = Carrier.isInsideCarrierXZ(p.x, p.z, 0) && p.y < 28;
    state.onBridge = state.inCarrier && (p.z - Carrier.CARRIER.z) >= Carrier.CARRIER.bridgeZStart - 1;
    const overAst = world.asteroids.find((a) => World.pointInPolyXZ(p.x, p.z, a.poly));
    const grounded = onCarrier || (overAst && Math.abs(p.y - overAst.topY) < 1.35 && p.vy <= 2.5);
    p.groundedOn = onCarrier ? null : (grounded ? overAst : null);

    const jetBoost = (keys.ShiftLeft || keys.ShiftRight) && (movingXZ || u !== 0) && p.fuel > 1;
    p.jetting = (!grounded && (u > 0 || jetBoost)) || (grounded && u > 0);

    if (grounded) {
      // Snappy mag-boot walking on flat asteroids!
      const moveSpd = jetBoost ? 34 : 21;
      const tx = (vFwd.x * f + vRight.x * r) * moveSpd;
      const tz = (vFwd.z * f + vRight.z * r) * moveSpd;
      p.vx += (tx - p.vx) * Math.min(1, 14 * dt);
      p.vz += (tz - p.vz) * Math.min(1, 14 * dt);
      p.vy = 0;
      p.y = onCarrier ? carrierFloor : overAst.topY;
      p.fuel = Math.min(100, p.fuel + (jetBoost ? -18 : 42) * dt);
      if (keys.Space && p.fuel >= 8) {
        p.vy = 24;
        p.fuel -= 8;
        p.groundedOn = null;
      }
      if (movingXZ) {
        p.runPhase += dt * (jetBoost ? 14 : 10);
        p.stepTimer -= dt;
        if (p.stepTimer <= 0) {
          p.stepTimer = jetBoost ? 0.25 : 0.36;
          Audio.step();
          spawnBurst(p.x, p.y + 0.15, p.z, 2, 0x9aaec4, 4.5, 0.26, 0.38); // Rock dust puff!
        }
      }
      Audio.setThruster(jetBoost ? 0.55 : 0);
    } else {
      // True 3D Zero-G Jetpack flight!
      const accel = jetBoost ? 86 : 44;
      const lookFwd = new THREE.Vector3(-Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), -Math.cos(state.yaw) * Math.cos(state.pitch));
      p.vx += (lookFwd.x * f + vRight.x * r) * accel * dt;
      p.vy += (lookFwd.y * f + u) * accel * dt;
      p.vz += (lookFwd.z * f + vRight.z * r) * accel * dt;

      // Gentle magnet gravity only when hovering close above a flat asteroid
      if (overAst && p.y > overAst.topY && p.y - overAst.topY < 18 && u <= 0) {
        p.vy -= 26 * dt;
      }
      const drag = Math.pow(0.4, dt);
      p.vx *= drag; p.vy *= drag; p.vz *= drag;

      if (jetBoost || u > 0) p.fuel = Math.max(0, p.fuel - 24 * (state.fuelDrainMult || 1.0) * dt);
      else p.fuel = Math.min(100, p.fuel + 16 * dt);
      Audio.setThruster(p.jetting ? 0.72 : movingXZ ? 0.22 : 0);
    }

    // Active 3D Grappling Hook physics & tether beam
    state.grappleCandidate = findGrappleCandidate();
    if (state.grapple.active) {
      const g = state.grapple;
      if (g.targetType === "ship") { g.x = state.ship.x; g.y = state.ship.y; g.z = state.ship.z; }
      else if (g.targetType === "enemy" && g.targetRef && g.targetRef.alive) {
        g.x = g.targetRef.x; g.y = g.targetRef.y + 2.2; g.z = g.targetRef.z;
      } else if (g.targetType === "enemy") { releaseGrapple(); }

      if (state.grapple.active) {
        const dx = g.x - p.x, dy = g.y - (p.y + 1.8), dz = g.z - p.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        if (g.targetType === "enemy" && (g.targetRef.type === "drone" || g.targetRef.type === "trooper")) {
          // Yank light enemy straight toward your shotgun!
          g.targetRef.vx -= (dx / d) * 95 * dt;
          g.targetRef.vy -= (dy / d) * 95 * dt;
          g.targetRef.vz -= (dz / d) * 95 * dt;
          if (d < 8) releaseGrapple();
        } else {
          // Zip player across 3D space!
          p.vx += (dx / d) * 140 * dt;
          p.vy += (dy / d) * 140 * dt;
          p.vz += (dz / d) * 140 * dt;
          if (d < 6) releaseGrapple();
        }
      }
    }

    p.x = clamp(p.x + p.vx * dt, -460, 460);
    p.y = clamp(p.y + p.vy * dt, -110, 180);
    p.z = clamp(p.z + p.vz * dt, -460, 460);

    // Solid Carrier Hangar walls/floor/ramp/Bridge collision!
    if (Carrier.resolveCarrierBounds(p, false)) {
      if (state.inCarrier) p.fuel = Math.min(100, p.fuel + 35 * dt);
    }
    // Solid 3D collision with top, cliff sides, AND underside of every flat asteroid!
    if (resolveMesaCollisions(p, 1.85, 0.0, false)) {
      if (overAst && Math.abs(p.y - overAst.topY) < 0.8 && p.vy <= 0) {
        p.groundedOn = overAst;
      }
    }

    // Collide with cover boulders/crates
    world.props.forEach((pr) => {
      if (!pr.solid || (pr.destructible && pr.hp <= 0)) return;
      if (Math.abs(p.y - (pr.y - 1.4)) > 4) return;
      const dx = p.x - pr.x, dz = p.z - pr.z;
      const d = Math.hypot(dx, dz), minD = p.r + pr.r;
      if (d < minD && d > 0.01) { p.x = pr.x + (dx / d) * minD; p.z = pr.z + (dz / d) * minD; }
    });

    // Update articulated 3D astronaut animation!
    p.recoilAmt = Math.max(0, p.recoilAmt - dt * 5.5);
    astroModel.group.position.set(p.x, p.y, p.z);
    astroModel.group.rotation.y = state.yaw;
    astroModel.armR.rotation.x = state.pitch + p.recoilAmt * 0.25;
    astroModel.head.rotation.x = state.pitch * 0.55;
    astroModel.weaponMount.position.z = -0.85 + p.recoilAmt * 0.22;

    if (grounded && movingXZ) {
      const s = Math.sin(p.runPhase) * 0.65;
      astroModel.legL.rotation.x = s;
      astroModel.legR.rotation.x = -s;
      astroModel.armL.rotation.x = -s * 0.45;
      astroModel.bodyTilt.rotation.x = -0.14;
    } else if (!grounded) {
      astroModel.legL.rotation.x = 0.28 + Math.sin(time * 3) * 0.1;
      astroModel.legR.rotation.x = -0.15 + Math.cos(time * 3) * 0.1;
      astroModel.bodyTilt.rotation.x = -0.25 * f;
    } else {
      astroModel.legL.rotation.x *= 0.8;
      astroModel.legR.rotation.x *= 0.8;
      astroModel.bodyTilt.rotation.x *= 0.8;
    }

    astroModel.jetFlames.forEach((fl, idx) => {
      fl.visible = p.jetting;
      if (p.jetting) fl.scale.set(1, 0.9 + Math.random() * 0.7, 1);
      if (astroModel.jetHalos && astroModel.jetHalos[idx]) astroModel.jetHalos[idx].visible = p.jetting;
    });

    // 1st-person weapon sway, breathing bob & recoil kickback
    swayX += (0 - swayX) * Math.min(1, 9 * dt);
    swayY += (0 - swayY) * Math.min(1, 9 * dt);
    const bob = grounded && movingXZ ? Math.sin(p.runPhase) * 0.025 : Math.sin(time * 2.0) * 0.008;
    fpRig.gunPivot.position.set(0.46 + swayX, -0.38 + swayY + bob, -0.78 + p.recoilAmt * 0.14);
    fpRig.gunPivot.rotation.set(p.recoilAmt * 0.16, swayX * 0.8, 0);

    // Position 3D grapple cable
    if (state.grapple.active) {
      const wrist = new THREE.Vector3();
      (state.cameraMode === "first" ? fpRig.fpGrappleNode : astroModel.grappleNode).getWorldPosition(wrist);
      const end = new THREE.Vector3(state.grapple.x, state.grapple.y, state.grapple.z);
      const len = wrist.distanceTo(end);
      tetherMesh.visible = true;
      tetherMesh.position.copy(wrist);
      tetherMesh.lookAt(end);
      tetherMesh.scale.set(1, 1, len);
      anchorOrb.visible = true;
      anchorOrb.position.copy(end);
    } else {
      tetherMesh.visible = false;
      anchorOrb.visible = false;
    }

    if (p.shieldDelay > 0) p.shieldDelay -= dt;
    else p.shield = Math.min(p.maxShield, p.shield + 16 * dt);
    if (p.shieldHit > 0) p.shieldHit = Math.max(0, p.shieldHit - 3.5 * dt);
    astroModel.shieldMat.uniforms.uOpacity.value = p.shieldHit * 0.9;
    astroModel.shieldMat.uniforms.uTime.value = time;
    syncCameraModeVisibility();

    if (mouseLeft && !state.wheelOpen) fireWeapon();
  }

  function updateEnemies(dt) {
    const tgt = getActiveEntity();
    world.enemies.forEach((en) => {
      if (!en.alive) return;
      if (en.type === "boss" && en.model.halo) en.model.halo.rotation.z = time * 1.4;
      if (en.stunTimer > 0) { en.stunTimer -= dt; return; }

      const dx = tgt.x - en.x, dy = tgt.y + 1.5 - (en.y + 2), dz = tgt.z - en.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < en.aggro) {
        const yaw = Math.atan2(-dx, -dz);
        en.yaw = yaw;
        en.model.head.rotation.y = en.static ? yaw : 0;
        if (!en.static) en.model.group.rotation.y = yaw;

        if (!en.static) {
          const desired = en.type === "drone" ? 38 : en.type === "boss" ? 42 : 30;
          const dir = dist > desired ? 1 : dist < 16 ? -0.5 : 0;
          const hLen = Math.hypot(dx, dz) || 1;
          en.vx += ((dx / hLen) * dir * en.speed - en.vx) * Math.min(1, 3 * dt);
          en.vz += ((dz / hLen) * dir * en.speed - en.vz) * Math.min(1, 3 * dt);
          if (en.isSpace) {
            en.vy += ((dy / (dist || 1)) * dir * en.speed - en.vy) * Math.min(1, 2.5 * dt);
          }
        }

        en.fireCd -= dt;
        // Laser-sight telegraph before Bastion Turrets & WARDEN-IX fire!
        if ((en.type === "turret" || en.type === "boss") && en.fireCd > 0 && en.fireCd < 0.32 && Math.random() < 0.45) {
          const ts = new THREE.Vector3(en.x, en.y + (en.type === "boss" ? 4.8 : 2.2), en.z);
          const te = new THREE.Vector3(tgt.x, tgt.y + 1.5, tgt.z);
          spawnBeam(ts, te, 0xff2b4f, 0.055, 0.06);
        }
        if (en.fireCd <= 0) {
          const start = new THREE.Vector3(en.x, en.y + (en.type === "boss" ? 4.8 : 2.2), en.z);
          const aimV = new THREE.Vector3(tgt.x - start.x, tgt.y + 1.5 - start.y, tgt.z - start.z).normalize();
          if (en.type === "drone") {
            en.fireCd = 1.25;
            spawnProjectile("bullet", start, aimV.multiplyScalar(78), 0xff6b81, en.damage, 1, false, 2.1, 0.36, 0, 0, 0, false);
          } else if (en.type === "trooper") {
            en.fireCd = 1.15;
            spawnProjectile("bullet", start, aimV.multiplyScalar(82), 0xff8c66, en.damage, 1, false, 2.0, 0.34, 0, 0, 0, false);
          } else if (en.type === "heavy") {
            en.fireCd = 1.6;
            [-0.08, 0, 0.08].forEach((off) => {
              const d = aimV.clone(); d.x += off; d.normalize();
              spawnProjectile("bullet", start, d.multiplyScalar(74), 0xffbe4d, en.damage, 1, false, 2.2, 0.45, 0, 0, 0, false);
            });
          } else if (en.type === "turret") {
            en.fireCd = 0.95;
            spawnProjectile("bullet", start, aimV.multiplyScalar(92), 0xff5d73, en.damage, 1, false, 2.0, 0.4, 0, 0, 0, false);
          } else if (en.type === "boss") {
            en.patternCount--;
            if (en.patternCount <= 0) {
              en.patternCount = 3; en.fireCd = 1.2;
              for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                spawnProjectile("bullet", start, new THREE.Vector3(Math.cos(a) * 58, 0, Math.sin(a) * 58), 0xff4d6d, 14, 1, false, 2.6, 0.65, 0, 0, 0, false);
              }
            } else {
              en.fireCd = 0.78;
              [-0.14, 0, 0.14].forEach((off) => {
                const d = aimV.clone(); d.x += off; d.normalize();
                spawnProjectile("bullet", start, d.multiplyScalar(86), 0xff8fa3, en.damage, 1, false, 2.2, 0.55, 0, 0, 0, false);
              });
            }
          }
        }
      }

      if (!en.static) {
        const nx = en.x + en.vx * dt;
        const ny = en.y + en.vy * dt;
        const nz = en.z + en.vz * dt;
        if (en.isSpace) {
          en.x = nx; en.y = ny; en.z = nz;
        } else {
          const ast = world.asteroids.find((a) => a.id === en.asteroidId);
          if (!ast || World.pointInPolyXZ(nx, nz, ast.poly)) { en.x = nx; en.z = nz; }
          else { en.vx *= -0.4; en.vz *= -0.4; }
        }
        en.model.group.position.set(en.x, en.y, en.z);
      }
    });
  }

  function updateProjectiles(dt) {
    const keep = [];
    for (const pr of state.projectiles) {
      pr.life -= dt;
      pr.mesh.position.x += pr.vx * dt;
      pr.mesh.position.y += pr.vy * dt;
      pr.mesh.position.z += pr.vz * dt;
      const pos = pr.mesh.position;

      if (pr.kind === "vortex") {
        pr.mesh.rotation.y += dt * 9;
        pr.vx *= Math.pow(0.42, dt); pr.vy *= Math.pow(0.42, dt); pr.vz *= Math.pow(0.42, dt);
        world.enemies.forEach((en) => {
          if (!en.alive || en.static) return;
          const dx = pos.x - en.x, dy = pos.y - (en.y + 2), dz = pos.z - en.z;
          const d = Math.hypot(dx, dy, dz);
          if (d < pr.pullRadius && d > 2) {
            const f = (1 - d / pr.pullRadius) * (en.type === "boss" ? 28 : 96);
            en.vx += (dx / d) * f * dt; en.vz += (dz / d) * f * dt;
          }
        });
        if (pr.life <= 0) {
          scene.remove(pr.mesh);
          explode3D(pos.x, pos.y, pos.z, pr.blastRadius, pr.damage, pr.armorMult, 0x8eb8ff);
          continue;
        }
        keep.push(pr);
        continue;
      }

      if (pr.life <= 0) {
        if (pr.kind === "nova") explode3D(pos.x, pos.y, pos.z, pr.blastRadius, pr.damage, pr.armorMult, 0xff6b81);
        scene.remove(pr.mesh);
        continue;
      }

      let hit = false;
      if (pr.fromPlayer) {
        for (const en of world.enemies) {
          if (!en.alive) continue;
          if (Math.hypot(pos.x - en.x, pos.y - (en.y + (en.type === "boss" ? 4.5 : 2)), pos.z - en.z) <= en.r + pr.radius + 1.2) {
            if (pr.kind === "nova") explode3D(pos.x, pos.y, pos.z, pr.blastRadius, pr.damage, pr.armorMult, 0xff6b81);
            else {
              const spd = Math.hypot(pr.vx, pr.vz) || 1;
              damageEnemy(en, pr.damage, pr.armorMult, pr.fromShip, (pr.vx / spd) * pr.knockback, (pr.vz / spd) * pr.knockback);
            }
            hit = true; break;
          }
        }
        if (!hit) {
          for (const prop of world.props) {
            if (!prop.destructible || prop.hp <= 0) continue;
            if (Math.hypot(pos.x - prop.x, pos.y - prop.y, pos.z - prop.z) <= prop.r + pr.radius + 0.8) {
              if (pr.kind === "nova") explode3D(pos.x, pos.y, pos.z, pr.blastRadius, pr.damage, pr.armorMult, 0xff6b81);
              else damageProp(prop, pr.damage);
              hit = true; break;
            }
          }
        }
      } else {
        const tgt = getActiveEntity();
        const ty = state.mode === "ship" ? tgt.y : tgt.y + 1.8;
        if (Math.hypot(pos.x - tgt.x, pos.y - ty, pos.z - tgt.z) <= tgt.r + pr.radius + 0.6) {
          damagePlayer(pr.damage);
          hit = true;
        }
      }
      if (hit) { scene.remove(pr.mesh); continue; }
      // Solid asteroid rock blocks projectiles!
      if (isPointInsideMesa(pos.x, pos.y, pos.z, 0.35)) {
        if (pr.kind === "nova") explode3D(pos.x, pos.y, pos.z, pr.blastRadius, pr.damage, pr.armorMult, 0xff6b81);
        else spawnBurst(pos.x, pos.y, pos.z, 3, pr.colorHex, 10, 0.22, 0.16);
        scene.remove(pr.mesh);
        continue;
      }
      keep.push(pr);
    }
    state.projectiles = keep;
  }

  function updatePickups(dt) {
    const tgt = getActiveEntity();
    state.pickups = state.pickups.filter((pk) => {
      pk.mesh.rotation.y += dt * 3;
      const d = Math.hypot(tgt.x - pk.x, tgt.y + 1.5 - pk.y, tgt.z - pk.z);
      if (d < 22) {
        pk.x += ((tgt.x - pk.x) / (d || 1)) * 42 * dt;
        pk.y += ((tgt.y + 1.5 - pk.y) / (d || 1)) * 42 * dt;
        pk.z += ((tgt.z - pk.z) / (d || 1)) * 42 * dt;
        pk.mesh.position.set(pk.x, pk.y, pk.z);
      }
      if (d < 5) {
        scene.remove(pk.mesh);
        Audio.pickup();
        if (pk.kind === "heal") { tgt.hp = Math.min(tgt.maxHp, tgt.hp + pk.value); addFloatText(tgt.x, tgt.y + 4, tgt.z, `+${pk.value} HP`, "#4effa3"); }
        else { state.salvage += pk.value; addFloatText(tgt.x, tgt.y + 4, tgt.z, `+${pk.value} SALVAGE`, "#ffbe4d"); }
        return false;
      }
      return true;
    });

    world.derelicts.forEach((d) => {
      if (d.looted) return;
      if (Math.hypot(tgt.x - d.x, tgt.y - d.y, tgt.z - d.z) < 11) {
        d.looted = true;
        d.model.group.visible = false;
        state.salvage += d.reward;
        tgt.hp = Math.min(tgt.maxHp, tgt.hp + 25);
        Audio.sectorClear();
        spawnBurst(d.x, d.y, d.z, 18, 0xffbe4d, 20, 0.55, 0.45);
        UI.toast(`Salvaged ${d.name}! +${d.reward}`, "amber");
        resolvePings();
      }
    });
  }

  function updateRepairPad(dt) {
    const h = world.asteroids.find((a) => a.hasRepairPad);
    if (!h) return;
    const tgt = getActiveEntity();
    if (Math.hypot(tgt.x - h.padX, tgt.z - h.padZ) < 16 && Math.abs(tgt.y - h.topY) < 16) {
      state.ship.hp = Math.min(state.ship.maxHp, state.ship.hp + 40 * dt);
      state.ship.shield = Math.min(state.ship.maxShield, state.ship.shield + 60 * dt);
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 40 * dt);
      state.player.shield = Math.min(state.player.maxShield, state.player.shield + 60 * dt);
      state.player.fuel = Math.min(100, state.player.fuel + 60 * dt);
    }
  }

  function updateFX(dt) {
    state.beams = state.beams.filter((b) => {
      b.life -= dt;
      b.mesh.material.opacity = Math.max(0, b.life / b.maxLife);
      if (b.life <= 0) { scene.remove(b.mesh); return false; }
      return true;
    });
    state.particles = state.particles.filter((p) => {
      p.life -= dt;
      const t = Math.max(0, p.life / p.maxLife);
      if (p.ring) {
        p.mesh.scale.setScalar(1 + (p.maxR - 1) * (1 - t));
        p.mesh.material.opacity = t * 0.5;
      } else if (p.decal) {
        p.mesh.material.opacity = t * 0.55;
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(Math.max(0.05, t));
        p.mesh.material.opacity = t;
      }
      if (p.life <= 0) { scene.remove(p.mesh); return false; }
      return true;
    });
    state.floatTexts = state.floatTexts.filter((f) => { f.y += f.vy * dt; f.life -= dt; return f.life > 0; });
  }

  // ---- Dual 1st-Person & Over-the-Right-Shoulder 3rd-Person Camera! ----
  function updateCamera(dt) {
    const fwd = new THREE.Vector3(-Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), -Math.cos(state.yaw) * Math.cos(state.pitch)).normalize();
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw)).normalize();
    const isFP = state.cameraMode === "first";

    if (state.mode === "ship") {
      const s = state.ship;
      if (isFP) {
        // Cockpit 1st-person view!
        vCamTarget.set(s.x, s.y + 0.72, s.z).addScaledVector(fwd, 1.35);
        vLookAt.copy(vCamTarget).addScaledVector(fwd, 50);
        camera.position.copy(vCamTarget);
      } else {
        vCamTarget.set(s.x, s.y, s.z)
          .addScaledVector(fwd, -20)
          .addScaledVector(right, 1.4)
          .add(vTmp2.set(0, 6.2, 0));
        vLookAt.set(s.x, s.y, s.z).addScaledVector(fwd, 48);
        camera.position.lerp(vCamTarget, Math.min(1, 12 * dt));
      }
      const targetFov = s.boosting ? (isFP ? 84 : 76) : (isFP ? 72 : 64);
      camera.fov += (targetFov - camera.fov) * Math.min(1, 6 * dt);
      camera.updateProjectionMatrix();
    } else {
      const p = state.player;
      if (isFP) {
        // Crisp 1st-person helmet view with subtle stride bob!
        const walkBob = p.groundedOn ? Math.sin(p.runPhase * 1.0) * 0.08 * Math.min(1, Math.hypot(p.vx, p.vz) / 16) : 0;
        vCamTarget.set(p.x, p.y + 2.86 + walkBob, p.z).addScaledVector(fwd, 0.25);
        vLookAt.copy(vCamTarget).addScaledVector(fwd, 42);
        camera.position.copy(vCamTarget);
      } else {
        // Classic over-the-RIGHT-shoulder TPS camera!
        vCamTarget.set(p.x, p.y + 3.05, p.z)
          .addScaledVector(fwd, -6.9)
          .addScaledVector(right, 1.75);
        vLookAt.set(p.x, p.y + 2.55, p.z)
          .addScaledVector(right, 0.95)
          .addScaledVector(fwd, 38);
        camera.position.lerp(vCamTarget, Math.min(1, 12 * dt));
      }
      const targetFov = state.grapple.active ? 78 : p.jetting ? 72 : (isFP ? 70 : 63);
      camera.fov += (targetFov - camera.fov) * Math.min(1, 7 * dt);
      camera.updateProjectionMatrix();
    }

    if (state.shake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * state.shake;
      camera.position.y += (Math.random() - 0.5) * state.shake;
      state.shake *= Math.pow(0.02, dt);
    }
    camera.lookAt(vLookAt);
  }

  function updatePrompt() {
    if (state.mode === "eva") {
      if (carrier && Math.hypot(state.player.x - carrier.armoryWorld.x, state.player.z - carrier.armoryWorld.z) <= 13 && state.inCarrier) {
        state.prompt = `Press <kbd>L</kbd> to open <strong>AEGIS-01 Arsenal &amp; Loadouts</strong>`;
        return;
      }
      const d = Math.hypot(state.player.x - state.ship.x, state.player.y - state.ship.y, state.player.z - state.ship.z);
      if (d <= 18) { state.prompt = `Press <kbd>E</kbd> to board <strong>VANGUARD-01</strong>`; return; }
    } else if (state.nearAsteroid) {
      state.prompt = `Press <kbd>E</kbd> to jump out onto <strong>${state.nearAsteroid.name}</strong>`; return;
    }
    state.prompt = null;
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function loop(now) {
    const dt = (now - lastNow) / 1000;
    lastNow = now;
    if (state) {
      update(dt);
      if (composer) composer.render();
      else renderer.render(scene, camera);
      if (running) UI.drawOverlay(ovCtx, width, height, state, camera, time);
      else ovCtx.clearRect(0, 0, width, height);
    }
    requestAnimationFrame(loop);
  }

  // ---- Input Events ----
  window.addEventListener("resize", resize);
  document.addEventListener("pointerlockchange", () => {
    pointerLocked = document.pointerLockElement === glCanvas;
    UI.setLockHint(running && !pointerLocked && !anyMenuOpen());
  });

  window.addEventListener("mousemove", (e) => {
    if (!running || anyMenuOpen()) return;
    if (state.wheelOpen) {
      wheelVX = clamp(wheelVX + (e.movementX || 0) * 1.15, -140, 140);
      wheelVY = clamp(wheelVY + (e.movementY || 0) * 1.15, -140, 140);
      if (Math.hypot(wheelVX, wheelVY) > 22) {
        const n = Weapons.EVA_WEAPONS.length;
        let a = Math.atan2(wheelVY, wheelVX) + Math.PI / 2 + Math.PI / n;
        a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        state.wheelSelected = Math.floor((a / (Math.PI * 2)) * n) % n;
      }
      UI.renderWeaponWheel(state.wheelSelected, state.ammo, state.mode === "ship", wheelVX, wheelVY);
      return;
    }
    if (pointerLocked || dragLook) {
      const sens = 0.0024;
      const mx = e.movementX || 0;
      const my = e.movementY || 0;
      state.yaw -= mx * sens;
      state.pitch = clamp(state.pitch - my * sens, -1.15, 1.15);
      swayX = clamp(swayX - mx * 0.0012, -0.055, 0.055);
      swayY = clamp(swayY + my * 0.0012, -0.045, 0.045);
    }
  });

  glCanvas.addEventListener("mousedown", (e) => {
    if (!running || anyMenuOpen()) return;
    Audio.unlock();
    if (!pointerLocked) { requestLock(); dragLook = true; }
    if (e.button === 0) mouseLeft = true;
    if (e.button === 2) fireGrapple();
    if (e.button === 1) { e.preventDefault(); openWeaponWheel(); }
  });
  window.addEventListener("mouseup", (e) => {
    dragLook = false;
    if (e.button === 0) mouseLeft = false;
    if (e.button === 2) releaseGrapple();
    if (e.button === 1) closeWeaponWheel(true);
  });
  window.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("wheel", (e) => {
    if (!running || anyMenuOpen() || state.mode !== "eva") return;
    const n = Weapons.EVA_WEAPONS.length;
    equipWeaponMesh((state.weaponIdx + (e.deltaY > 0 ? 1 : -1) + n) % n);
  }, { passive: true });

  window.addEventListener("keydown", (e) => {
    if (!running) return;
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (e.code === "Tab" || e.code === "Space") e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;

    if (e.code === "KeyB") { e.preventDefault(); setPingMenuOpen(!UI.isPingMenuOpen()); return; }
    if (e.code === "KeyL" || (e.key && e.key.toLowerCase() === "l")) { e.preventDefault(); setArsenalMenuOpen(!UI.isArsenalMenuOpen()); return; }
    if (e.code === "Escape") {
      if (UI.isPingMenuOpen()) setPingMenuOpen(false);
      else if (UI.isArsenalMenuOpen()) setArsenalMenuOpen(false);
      else if (state.wheelOpen) closeWeaponWheel(false);
      return;
    }
    if (anyMenuOpen()) return;

    if (e.code === "KeyP" || (e.key && e.key.toLowerCase() === "p")) { e.preventDefault(); triggerPing(); }
    else if (e.code === "KeyV" || (e.key && e.key.toLowerCase() === "v")) { e.preventDefault(); toggleCameraMode(); }
    else if (e.code === "KeyE" || (e.key && e.key.toLowerCase() === "e")) toggleShip();
    else if (e.code === "KeyF") fireGrapple();
    else if (e.code === "KeyQ" || e.code === "Tab") openWeaponWheel();
    else if (e.code === "KeyM") {
      const m = Audio.toggleMute();
      UI.toast(m ? "Audio muted" : "Audio enabled", "cyan");
    } else if (e.code.startsWith("Digit")) {
      const i = parseInt(e.code.replace("Digit", ""), 10) - 1;
      if (i >= 0 && i < Weapons.EVA_WEAPONS.length) {
        equipWeaponMesh(i);
        if (state.wheelOpen) state.wheelSelected = i;
      }
    }
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if (e.code === "KeyQ" || e.code === "Tab") closeWeaponWheel(true);
    if (e.code === "KeyF") releaseGrapple();
  });
  window.addEventListener("blur", () => {
    Object.keys(keys).forEach((k) => (keys[k] = false));
    mouseLeft = false; dragLook = false;
    releaseGrapple();
    if (state && state.wheelOpen) closeWeaponWheel(false);
  });

  // ---- Boot ----
  UI.init({
    onStart() {
      Audio.unlock();
      running = true;
      UI.showTitle(false);
      syncCameraModeVisibility();
      requestLock();
      UI.toast("Welcome aboard AEGIS-01! [L] Arsenal • [E] Board VANGUARD-01 • [V] 1st/3rd", "amber");
      setTimeout(() => triggerPing(), 500);
    },
    onToggleArsenal: (f) => setArsenalMenuOpen(typeof f === "boolean" ? f : !UI.isArsenalMenuOpen()),
    onSelectRig: selectRig,
    onSelectWeapon: (idx) => { equipWeaponMesh(idx); Audio.wheelTick(); refreshArsenalMenu(); },
    onSelectAccent: selectAccent,
    onRepairAll: repairAndRefill,
    onToggleCam: toggleCameraMode,
    onPing: triggerPing,
    onTogglePingMenu: (f) => setPingMenuOpen(typeof f === "boolean" ? f : !UI.isPingMenuOpen()),
    onRefreshPingMenu: refreshPingMenu,
    onToggleTrack: toggleTrackItem,
    onAddAimTarget() {
      const t = state.aimTargetAtMenuOpen || findAimTrackTarget();
      if (t) toggleTrackItem(t, true);
    },
    onDropCustomPin: dropCustomPin,
    onToggleAlwaysPips(v) { state.alwaysShowPips = v; syncPingBeacons3D(); },
    onClearCustomPins() {
      state.pingList = state.pingList.filter((p) => p.locked);
      resolvePings();
      refreshPingMenu();
      Audio.bookmark(false);
      UI.toast("Cleared added pins (starter ship stays tracked)", "amber");
    },
    onContinue() { running = true; requestLock(); },
    onRestart() { buildGame(); running = true; requestLock(); triggerPing(); }
  });

  resize();
  buildGame();
  if (Assets) Assets.loadAll(applyGLBModel);
  UI.showTitle(true);
  lastNow = performance.now();
  requestAnimationFrame(loop);
})();
