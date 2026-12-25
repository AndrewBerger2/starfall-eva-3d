window.Starfall3D = window.Starfall3D || {};

(function () {
  const loaded = {
    ship: null,
    astronaut: null,
    drone: null,
    boss: null,
    gunPulse: null,
    gunHeavy: null
  };

  function normalizeModel(root, targetHeightOrLength, mode = "height", rotY = Math.PI) {
    const wrapper = new THREE.Group();
    const inner = root;
    inner.rotation.y = rotY;
    wrapper.add(inner);

    wrapper.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(wrapper);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const ref = mode === "length" ? Math.max(size.x, size.z) : size.y;
    const scale = targetHeightOrLength / Math.max(0.001, ref);
    wrapper.scale.setScalar(scale);

    // Recompute bounds after scaling so feet sit at y=0 (height mode) or center at (0,0,0) (center mode)
    wrapper.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(wrapper);
    const c2 = new THREE.Vector3();
    box2.getCenter(c2);
    inner.position.x -= c2.x / scale;
    inner.position.z -= c2.z / scale;
    if (mode === "height") {
      inner.position.y -= box2.min.y / scale;
    } else {
      inner.position.y -= c2.y / scale;
    }

    wrapper.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) {
          o.material.envMapIntensity = 1.15;
          o.material.needsUpdate = true;
        }
      }
    });
    return wrapper;
  }

  function loadAll(onEachLoaded) {
    if (typeof THREE.GLTFLoader === "undefined") return;
    // Skip fetch when loaded via file:// only if blocked gracefully via error handler
    const loader = new THREE.GLTFLoader();

    const specs = [
      { key: "ship", url: "assets/ship_vanguard.glb", size: 12.6, mode: "length", rotY: Math.PI },
      { key: "astronaut", url: "assets/astronaut.glb", size: 3.35, mode: "height", rotY: Math.PI },
      { key: "drone", url: "assets/enemy_drone.glb", size: 6.2, mode: "length", rotY: Math.PI },
      { key: "boss", url: "assets/boss_mech.glb", size: 11.8, mode: "height", rotY: Math.PI },
      { key: "gunPulse", url: "assets/gun_pulse.glb", size: 1.25, mode: "length", rotY: Math.PI / 2 },
      { key: "gunHeavy", url: "assets/gun_heavy.glb", size: 1.38, mode: "length", rotY: Math.PI / 2 }
    ];

    specs.forEach((s) => {
      loader.load(
        s.url,
        (gltf) => {
          const norm = normalizeModel(gltf.scene, s.size, s.mode, s.rotY);
          loaded[s.key] = { scene: norm, animations: gltf.animations || [] };
          if (onEachLoaded) onEachLoaded(s.key, loaded[s.key]);
        },
        undefined,
        () => {
          // Gracefully keep procedural fallback (e.g. if opened via file:// without HTTP)
        }
      );
    });
  }

  function get(key) {
    return loaded[key];
  }

  window.Starfall3D.Assets = {
    loadAll,
    get
  };
})();
