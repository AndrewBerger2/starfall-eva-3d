window.Starfall3D = window.Starfall3D || {};

(function () {
  const Tex = window.Starfall3D.Textures;
  const Models = window.Starfall3D.Models;

  // Massive walkable AEGIS-01 Carrier Mothership parked overlooking the asteroid belt!
  const CARRIER = {
    x: 0,
    y: 0,
    z: 128,
    halfW: 34,
    halfL: 56,
    height: 28,
    bridgeY: 8.5,
    bridgeZStart: 28, // rear elevated deck: z in [28..56] (local)
    rampZStart: 6,    // smooth walkable ramp from z=6 (y=0) -> z=28 (y=8.5)
    rampHalfW: 8.5,
    armoryLocal: { x: -24, y: 0, z: 2 },
    shipPadLocal: { x: 0, y: 6.2, z: -14 }
  };

  function buildCarrier(scene) {
    const group = new THREE.Group();
    group.position.set(CARRIER.x, CARRIER.y, CARRIER.z);

    const hMaps = Tex.hullMaps();
    const deckMat = new THREE.MeshStandardMaterial({
      map: hMaps.map,
      bumpMap: hMaps.bumpMap,
      bumpScale: 0.16,
      roughnessMap: hMaps.roughnessMap,
      color: 0x3b4e6e,
      metalness: 0.68,
      roughness: 0.36
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: hMaps.map,
      color: 0x263452,
      metalness: 0.72,
      roughness: 0.38
    });
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x1a243b,
      metalness: 0.8,
      roughness: 0.32
    });
    const extMat = Tex.createToonMaterial(0x3a4d70, 0x56e0ff, 0x1d1c3d);

    const addBox = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      m.castShadow = true;
      group.add(m);
      return m;
    };
    const addGlowStrip = (w, h, d, x, y, z, hex) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ color: hex })
      );
      m.position.set(x, y, z);
      group.add(m);
      return m;
    };

    // Main walkable Hangar floor, side walls, roof, rear bulkhead
    addBox(68, 4, 112, 0, -2, 0, deckMat);
    addBox(4, 28, 112, -34, 14, 0, wallMat);
    addBox(4, 28, 112, 34, 14, 0, wallMat);
    addBox(72, 4, 112, 0, 28, 0, wallMat);
    addBox(72, 28, 4, 0, 14, 56, wallMat);

    // Exterior sculpted stylized Carrier hull shoulders & giant rear engine nacelles!
    [-42, 42].forEach((x) => {
      addBox(14, 16, 98, x, 11, 8, extMat);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 10.5, 22, 12), trussMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(x, 11, 58);
      group.add(pod);
      const eng = Models.makeGlow(0x4de1ff, 28, 0.85);
      eng.position.set(x, 11, 70);
      group.add(eng);
    });

    // Overhead ribbed arches & stylized warm/teal lights
    for (let z = -44; z <= 42; z += 21.5) {
      addBox(64, 2.2, 2.8, 0, 25.0, z, trussMat);
      addBox(3.0, 26, 2.8, -30.5, 13, z, trussMat);
      addBox(3.0, 26, 2.8, 30.5, 13, z, trussMat);
      addGlowStrip(16, 0.35, 1.0, 0, 23.7, z, 0x8ae8ff);
      const pl = new THREE.PointLight(0x88d4ff, 1.45, 58);
      pl.position.set(0, 21.5, z);
      group.add(pl);
    }

    // Vibrant amber-gold hazard frame around open Launch Bay Mouth (-Z)
    addGlowStrip(64, 0.85, 0.9, 0, 25.6, -55.4, 0xffb84d);
    addGlowStrip(0.9, 26, 0.9, -31.5, 13, -55.4, 0xffb84d);
    addGlowStrip(0.9, 26, 0.9, 31.5, 13, -55.4, 0xffb84d);

    // Glowing cyan runway launch strips & centerline chevrons leading straight out to space!
    [-11, 11].forEach((x) => addGlowStrip(0.8, 0.08, 72, x, 0.06, -18, 0x3ce6ff));
    for (let i = 0; i < 6; i++) {
      addGlowStrip(3.6, 0.08, 0.75, 0, 0.06, -48 + i * 11, 0x4effb8);
    }

    // Shimmering Spellbreak-style holographic Force-Field Curtain at Hangar Mouth!
    const fieldMat = Tex.createHangarFieldMaterial(0x3ee8ff);
    const fieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(64, 26), fieldMat);
    fieldMesh.position.set(0, 13, -55.2);
    group.add(fieldMesh);

    // Elevated Command Bridge Deck (z = 28..54, y = 8.5) + Smooth Walkable Center Ramp!
    addBox(64, 8.5, 28, 0, 4.25, 42, deckMat);
    // Bridge balcony railing with glowing cyan trim
    [-21, 21].forEach((x) => {
      addBox(22, 1.4, 0.5, x, 9.2, 28.2, trussMat);
      addGlowStrip(22, 0.16, 0.16, x, 9.95, 28.2, 0x4de1ff);
    });

    // Smooth center ramp from (z=6, y=0) -> (z=28, y=8.5)
    const rampLen = Math.hypot(22, 8.5);
    const rampAng = Math.atan2(8.5, 22);
    const rampMesh = addBox(17, 0.8, rampLen, 0, 4.0, 17, deckMat);
    rampMesh.rotation.x = rampAng;
    [-8.5, 8.5].forEach((x) => {
      const rGlow = addGlowStrip(0.28, 0.25, rampLen, x, 4.5, 17, 0xffbe4d);
      rGlow.rotation.x = rampAng;
    });

    // Glowing Holographic Sector Map Table on the elevated Command Bridge!
    const holoBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.6, 10), trussMat);
    holoBase.position.set(0, 9.3, 40);
    group.add(holoBase);
    const holoGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(2.0, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0x4effc4, wireframe: true, transparent: true, opacity: 0.72 })
    );
    holoGlobe.position.set(0, 12.2, 40);
    group.add(holoGlobe);
    const holoLight = new THREE.PointLight(0x4effc4, 2.0, 26);
    holoLight.position.set(0, 12.8, 40);
    group.add(holoLight);

    // Interactive Arsenal / Loadout Armory Bay (left side of Hangar!)
    const armory = CARRIER.armoryLocal;
    addBox(5.5, 5.2, 14, armory.x - 2.6, 2.6, armory.z, trussMat);
    // Glowing weapon rack display panels
    [0x4de1ff, 0xff9b42, 0xc792ff, 0xff5d73].forEach((hex, idx) => {
      addGlowStrip(0.18, 2.4, 2.0, armory.x + 0.2, 2.6, armory.z - 4.5 + idx * 3.0, hex);
    });
    const armoryRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.8, 0.22, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xffbe4d })
    );
    armoryRing.position.set(armory.x + 1.8, 3.2, armory.z);
    armoryRing.rotation.y = Math.PI / 2;
    group.add(armoryRing);
    const armoryLight = new THREE.PointLight(0xffbe4d, 2.6, 24);
    armoryLight.position.set(armory.x + 3.2, 3.8, armory.z);
    group.add(armoryLight);

    // Right-side Wingman Fighter Bay Ring + Decorative Crates
    const wingRing = new THREE.Mesh(
      new THREE.RingGeometry(8.5, 9.6, 36),
      new THREE.MeshBasicMaterial({ color: 0x4effa3, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    wingRing.rotation.x = -Math.PI / 2;
    wingRing.position.set(20, 0.08, -6);
    group.add(wingRing);

    const wingmanPlaceholder = Models.createShip().group;
    wingmanPlaceholder.position.set(20, 3.2, -6);
    wingmanPlaceholder.scale.setScalar(0.85);
    group.add(wingmanPlaceholder);

    // Decorative supply crate clusters
    [
      { x: -24, z: -26 }, { x: -24, z: -22 }, { x: -24, z: 22 }, { x: 25, z: -30 }
    ].forEach((cp) => {
      const cr = Models.createCrate();
      cr.position.set(cp.x, 1.4, cp.z);
      cr.castShadow = true;
      group.add(cr);
    });

    scene.add(group);

    return {
      group,
      fieldMat,
      holoGlobe,
      armoryRing,
      wingmanPlaceholder,
      // World-space key positions
      armoryWorld: { x: CARRIER.x + armory.x + 2, y: CARRIER.y + 1.5, z: CARRIER.z + armory.z },
      bridgeWorld: { x: CARRIER.x, y: CARRIER.y + CARRIER.bridgeY, z: CARRIER.z + 40 },
      shipSpawnWorld: { x: CARRIER.x + CARRIER.shipPadLocal.x, y: CARRIER.y + CARRIER.shipPadLocal.y, z: CARRIER.z + CARRIER.shipPadLocal.z },
      evaSpawnWorld: { x: CARRIER.x - 10, y: CARRIER.y, z: CARRIER.z + 2 }
    };
  }

  function isInsideCarrierXZ(x, z, pad = 0) {
    return (
      Math.abs(x - CARRIER.x) <= CARRIER.halfW + pad &&
      Math.abs(z - CARRIER.z) <= CARRIER.halfL + pad
    );
  }

  // Exact floor height inside AEGIS-01 (handles main hangar floor, smooth center ramp, and elevated Bridge!)
  function getCarrierFloorY(x, z) {
    const lx = x - CARRIER.x;
    const lz = z - CARRIER.z;
    if (Math.abs(lx) > CARRIER.halfW - 1.5 || lz < -CARRIER.halfL || lz > CARRIER.halfL - 2) {
      return null;
    }
    if (lz >= CARRIER.bridgeZStart) return CARRIER.y + CARRIER.bridgeY;
    if (lz >= CARRIER.rampZStart && lz < CARRIER.bridgeZStart && Math.abs(lx) <= CARRIER.rampHalfW) {
      const t = (lz - CARRIER.rampZStart) / (CARRIER.bridgeZStart - CARRIER.rampZStart);
      return CARRIER.y + t * CARRIER.bridgeY;
    }
    return CARRIER.y;
  }

  // Solid collision keeping player & ship safely inside hangar walls (wide open -Z launch bay!)
  function resolveCarrierBounds(ent, isShip) {
    const lx = ent.x - CARRIER.x;
    const lz = ent.z - CARRIER.z;
    const inZ = lz >= -CARRIER.halfL - (isShip ? 0 : 2) && lz <= CARRIER.halfL;
    const inX = Math.abs(lx) <= CARRIER.halfW + 4;
    const inY = ent.y >= CARRIER.y - 4 && ent.y <= CARRIER.y + CARRIER.height + 4;
    if (!inZ || !inX || !inY) return false;

    const wallLimX = CARRIER.halfW - (isShip ? 8.5 : 3.2);
    const backLimZ = CARRIER.halfL - (isShip ? 10 : 3.5);
    const ceilLimY = CARRIER.height - (isShip ? 6.5 : 4.2);

    // Side walls & rear bulkhead (front -Z is WIDE OPEN launch doorway!)
    if (lx < -wallLimX) { ent.x = CARRIER.x - wallLimX; if (ent.vx < 0) ent.vx = 0; }
    if (lx > wallLimX) { ent.x = CARRIER.x + wallLimX; if (ent.vx > 0) ent.vx = 0; }
    if (lz > backLimZ) { ent.z = CARRIER.z + backLimZ; if (ent.vz > 0) ent.vz = 0; }
    if (ent.y > CARRIER.y + ceilLimY) { ent.y = CARRIER.y + ceilLimY; if (ent.vy > 0) ent.vy = 0; }

    // Floor collision
    const floorY = getCarrierFloorY(ent.x, ent.z);
    if (floorY !== null) {
      const minFloor = isShip ? floorY + 4.2 : floorY;
      if (ent.y < minFloor) {
        ent.y = minFloor;
        if (ent.vy < 0) ent.vy = 0;
        return true;
      }
    }
    return false;
  }

  window.Starfall3D.Carrier = {
    CARRIER,
    buildCarrier,
    isInsideCarrierXZ,
    getCarrierFloorY,
    resolveCarrierBounds
  };
})();
