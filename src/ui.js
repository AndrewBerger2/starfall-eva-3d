window.Starfall3D = window.Starfall3D || {};

(function () {
  const el = {};
  let callbacks = {};
  let currentTab = "tracked";
  let lastWheelIdx = -1;
  let hitTimer = 0;

  function init(cb) {
    callbacks = cb;
    [
      "title-overlay", "lock-hint", "hud", "end-overlay",
      "crosshair", "ch-hit", "ch-sub",
      "mode-badge", "mode-label", "hp-label", "hp-fill", "hp-val",
      "shield-fill", "shield-val", "aux-label", "fuel-fill", "fuel-val",
      "surface-pill", "salvage-val", "sectors-val", "ping-count-val",
      "hud-arsenal-btn", "hud-cam-btn", "hud-ping-btn", "hud-menu-btn", "hud-mute-btn",
      "arsenal-menu", "btn-repair-all", "btn-close-arsenal", "rig-grid", "arsenal-weapons", "accent-swatches",
      "visor-overlay", "damage-vignette",
      "ping-banner", "ping-banner-text",
      "boss-bar", "boss-fill",
      "context-prompt", "toast-container",
      "radar-coords", "weapon-icon", "weapon-name", "weapon-desc", "weapon-ammo",
      "hotbar", "hint-ship",
      "weapon-wheel", "wheel-svg", "wheel-pointer", "wc-name", "wc-tag", "wc-stat",
      "ping-menu", "btn-start", "btn-ping-now", "btn-close-ping-menu",
      "btn-add-aim", "aim-target-label", "btn-drop-pin", "custom-pin-name",
      "btn-add-named-pin", "tab-tracked-count", "tab-all-count", "ping-list",
      "opt-always-pips", "btn-clear-custom",
      "end-eyebrow", "end-title", "end-subtitle", "end-stats",
      "btn-end-continue", "btn-end-restart"
    ].forEach((id) => (el[id] = document.getElementById(id)));

    el.hotbar.innerHTML = "";
    window.Starfall3D.Weapons.EVA_WEAPONS.forEach((w) => {
      const slot = document.createElement("div");
      slot.className = "hotbar-slot";
      slot.innerHTML = `<kbd>${w.key}</kbd><span>${w.short}</span>`;
      el.hotbar.appendChild(slot);
    });

    el["btn-start"].addEventListener("click", () => callbacks.onStart && callbacks.onStart());
    el["hud-arsenal-btn"].addEventListener("click", (e) => { e.stopPropagation(); callbacks.onToggleArsenal && callbacks.onToggleArsenal(true); });
    el["btn-close-arsenal"].addEventListener("click", () => callbacks.onToggleArsenal && callbacks.onToggleArsenal(false));
    el["btn-repair-all"].addEventListener("click", () => callbacks.onRepairAll && callbacks.onRepairAll());
    el["hud-cam-btn"].addEventListener("click", (e) => { e.stopPropagation(); callbacks.onToggleCam && callbacks.onToggleCam(); });
    el["hud-ping-btn"].addEventListener("click", (e) => { e.stopPropagation(); callbacks.onPing && callbacks.onPing(); });
    el["hud-menu-btn"].addEventListener("click", (e) => { e.stopPropagation(); callbacks.onTogglePingMenu && callbacks.onTogglePingMenu(true); });
    el["hud-mute-btn"].addEventListener("click", (e) => {
      e.stopPropagation();
      const muted = window.Starfall3D.Audio.toggleMute();
      el["hud-mute-btn"].innerHTML = muted ? `<kbd>M</kbd> OFF` : `<kbd>M</kbd> SFX`;
      toast(muted ? "Audio muted" : "Audio enabled", "cyan");
    });

    el["btn-ping-now"].addEventListener("click", () => {
      callbacks.onTogglePingMenu && callbacks.onTogglePingMenu(false);
      callbacks.onPing && callbacks.onPing();
    });
    el["btn-close-ping-menu"].addEventListener("click", () => callbacks.onTogglePingMenu && callbacks.onTogglePingMenu(false));
    el["btn-add-aim"].addEventListener("click", () => callbacks.onAddAimTarget && callbacks.onAddAimTarget());
    const addPin = () => {
      const name = el["custom-pin-name"].value.trim();
      callbacks.onDropCustomPin && callbacks.onDropCustomPin(name || null);
      el["custom-pin-name"].value = "";
    };
    el["btn-drop-pin"].addEventListener("click", addPin);
    el["btn-add-named-pin"].addEventListener("click", addPin);
    el["custom-pin-name"].addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); addPin(); }
      else if (e.key === "Escape") callbacks.onTogglePingMenu && callbacks.onTogglePingMenu(false);
      e.stopPropagation();
    });
    el["opt-always-pips"].addEventListener("change", (e) => callbacks.onToggleAlwaysPips && callbacks.onToggleAlwaysPips(e.target.checked));
    el["btn-clear-custom"].addEventListener("click", () => callbacks.onClearCustomPins && callbacks.onClearCustomPins());

    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        currentTab = b.dataset.tab;
        document.querySelectorAll(".tab-btn").forEach((x) => x.classList.toggle("active", x === b));
        callbacks.onRefreshPingMenu && callbacks.onRefreshPingMenu();
      });
    });

    el["btn-end-continue"].addEventListener("click", () => {
      el["end-overlay"].classList.add("hidden");
      callbacks.onContinue && callbacks.onContinue();
    });
    el["btn-end-restart"].addEventListener("click", () => {
      el["end-overlay"].classList.add("hidden");
      callbacks.onRestart && callbacks.onRestart();
    });
  }

  function showTitle(show) {
    el["title-overlay"].classList.toggle("hidden", !show);
    el["hud"].classList.toggle("hidden", show);
  }

  function setLockHint(show) {
    el["lock-hint"].classList.toggle("hidden", !show);
  }

  function triggerHitmarker(resist = false) {
    hitTimer = 0.16;
    el["ch-hit"].classList.toggle("resist", resist);
    el["ch-hit"].classList.remove("hidden");
  }

  function pulseRecoil() {
    el["crosshair"].classList.add("recoil");
    setTimeout(() => el["crosshair"].classList.remove("recoil"), 75);
  }

  function toast(text, tone = "cyan") {
    const t = document.createElement("div");
    t.className = "toast " + tone;
    t.textContent = text;
    el["toast-container"].appendChild(t);
    setTimeout(() => {
      t.style.opacity = "0";
      t.style.transition = "opacity 0.22s";
      setTimeout(() => t.remove(), 240);
    }, 2400);
  }

  function showEndOverlay(title, eyebrow, subtitle, stats) {
    el["end-eyebrow"].textContent = eyebrow;
    el["end-title"].textContent = title;
    el["end-subtitle"].textContent = subtitle;
    el["end-stats"].innerHTML = stats.map((s) => `<div class="end-stat-box"><div class="val">${s.value}</div><div class="lbl">${s.label}</div></div>`).join("");
    el["end-overlay"].classList.remove("hidden");
  }

  function updateHUD(state, dt) {
    if (hitTimer > 0) {
      hitTimer -= dt;
      if (hitTimer <= 0) el["ch-hit"].classList.add("hidden");
    }

    const inShip = state.mode === "ship";
    el["mode-badge"].classList.toggle("eva", !inShip);
    const viewTag = state.cameraMode === "first" ? "1ST" : "3RD";
    el["mode-label"].textContent = inShip
      ? (state.cameraMode === "first" ? "COCKPIT: VANGUARD-01" : "PILOTING: VANGUARD-01")
      : (state.cameraMode === "first" ? "EVA • 1ST PERSON" : "EVA • OVER-SHOULDER");
    el["hud-cam-btn"].innerHTML = `<kbd>V</kbd> ${viewTag}`;
    el["visor-overlay"].classList.toggle("hidden", state.cameraMode !== "first");
    el["damage-vignette"].style.opacity = String(Math.max(0, Math.min(0.88, state.damageFlash || 0)));
    el["hp-label"].textContent = inShip ? "HULL" : "SUIT";
    el["aux-label"].textContent = inShip ? "BOOST" : "JETPK";

    const ent = inShip ? state.ship : state.player;
    el["hp-fill"].style.width = `${Math.max(0, (ent.hp / ent.maxHp) * 100)}%`;
    el["hp-val"].textContent = Math.ceil(ent.hp);
    el["shield-fill"].style.width = `${Math.max(0, (ent.shield / ent.maxShield) * 100)}%`;
    el["shield-val"].textContent = Math.ceil(ent.shield);
    const aux = inShip ? state.ship.boost : state.player.fuel;
    el["fuel-fill"].style.width = `${Math.max(0, aux)}%`;
    el["fuel-val"].textContent = Math.ceil(aux);

    if (inShip) {
      el["surface-pill"].className = "surface-pill";
      el["surface-pill"].textContent = state.inCarrier
        ? "AEGIS-01 HANGAR BAY • FLY OUT [-Z]"
        : state.nearAsteroid
        ? `NEAR ${state.nearAsteroid.name.toUpperCase()} — [E] EXIT`
        : "OPEN SPACE FLIGHT";
    } else if (state.inCarrier) {
      el["surface-pill"].className = "surface-pill grounded";
      el["surface-pill"].textContent = state.onBridge ? "AEGIS-01 COMMAND BRIDGE" : "AEGIS-01 HANGAR • [L] ARSENAL";
    } else if (state.player.groundedOn) {
      el["surface-pill"].className = "surface-pill grounded";
      el["surface-pill"].textContent = `MAG-BOOTS: ${state.player.groundedOn.name.toUpperCase()}`;
    } else {
      el["surface-pill"].className = "surface-pill";
      el["surface-pill"].textContent = state.grapple.active ? "GRAPPLING TETHER ACTIVE" : "ZERO-G EVA • JETPACK";
    }

    el["salvage-val"].textContent = state.salvage;
    el["sectors-val"].textContent = `${state.clearedCount} / ${state.totalSectors}`;
    el["ping-count-val"].textContent = state.resolvedPings.length;
    el["hint-ship"].textContent = inShip ? "Exit" : "Board";

    // Crosshair contextual label (grapple ready!)
    if (!inShip && state.grappleCandidate && !state.grapple.active) {
      el["ch-sub"].textContent = `[RMB / F] GRAPPLE • ${state.grappleCandidate.label}`;
      el["ch-sub"].classList.remove("hidden");
    } else if (state.grapple.active) {
      el["ch-sub"].textContent = "RELEASE TO SLINGSHOT";
      el["ch-sub"].classList.remove("hidden");
    } else {
      el["ch-sub"].classList.add("hidden");
    }

    // Weapon readout
    const w = inShip ? window.Starfall3D.Weapons.SHIP_LASER : window.Starfall3D.Weapons.EVA_WEAPONS[state.weaponIdx];
    el["weapon-icon"].textContent = w.icon;
    el["weapon-icon"].style.color = w.color;
    el["weapon-icon"].style.borderColor = w.color;
    el["weapon-name"].textContent = w.name.toUpperCase();
    el["weapon-desc"].textContent = w.desc;
    if (inShip) {
      el["weapon-ammo"].textContent = "∞";
      el["weapon-ammo"].style.color = w.color;
    } else {
      const a = state.ammo[w.id];
      el["weapon-ammo"].textContent = `${Math.floor(a)}/${w.maxAmmo}`;
      el["weapon-ammo"].style.color = a < w.ammoCost ? "#ff5d73" : w.color;
    }

    Array.from(el.hotbar.children).forEach((s, i) => {
      s.classList.toggle("active", !inShip && i === state.weaponIdx);
      s.classList.toggle("dimmed", inShip);
    });

    if (state.pingTimer > 0) {
      el["ping-banner-text"].textContent = `PING ACTIVE — ${state.resolvedPings.length} TRACKED (${state.pingTimer.toFixed(1)}s)`;
      el["ping-banner"].classList.remove("hidden");
    } else {
      el["ping-banner"].classList.add("hidden");
    }

    // Boss bar when within 175m of Warden-IX
    const boss = state.world.enemies.find((e) => e.type === "boss" && e.alive);
    if (boss && Math.hypot(ent.x - boss.x, ent.z - boss.z) < 175) {
      el["boss-fill"].style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      el["boss-bar"].classList.remove("hidden");
    } else {
      el["boss-bar"].classList.add("hidden");
    }

    if (state.prompt) {
      el["context-prompt"].innerHTML = state.prompt;
      el["context-prompt"].classList.remove("hidden");
    } else {
      el["context-prompt"].classList.add("hidden");
    }

    el["radar-coords"].textContent = `${Math.round(ent.x)}, ${Math.round(ent.y)}, ${Math.round(ent.z)}`;
  }

  // ---- Weapon Wheel ----
  function showWeaponWheel(show) {
    el["weapon-wheel"].classList.toggle("hidden", !show);
    if (!show) lastWheelIdx = -1;
  }

  function renderWeaponWheel(selIdx, ammoMap, inShip, vx, vy) {
    const weapons = window.Starfall3D.Weapons.EVA_WEAPONS;
    const svg = el["wheel-svg"];
    const n = weapons.length;
    const roBase = 192, riBase = 88, gap = 0.045;
    let html = "";

    for (let i = 0; i < n; i++) {
      const w = weapons[i];
      const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 - Math.PI / n + gap;
      const a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2 - Math.PI / n - gap;
      const mid = (a0 + a1) / 2;
      const act = i === selIdx;
      const ro = act ? roBase + 10 : roBase;
      const ri = act ? riBase - 4 : riBase;
      html += `<path d="M ${Math.cos(a0) * ro} ${Math.sin(a0) * ro} A ${ro} ${ro} 0 0 1 ${Math.cos(a1) * ro} ${Math.sin(a1) * ro} L ${Math.cos(a1) * ri} ${Math.sin(a1) * ri} A ${ri} ${ri} 0 0 0 ${Math.cos(a0) * ri} ${Math.sin(a0) * ri} Z"
        fill="${act ? hexAlpha(w.color, 0.3) : "rgba(8,16,32,0.88)"}" stroke="${act ? w.color : "rgba(110,185,255,0.28)"}" stroke-width="${act ? 2.5 : 1.2}" />`;
      const lr = (ri + ro) / 2;
      const lx = Math.cos(mid) * lr, ly = Math.sin(mid) * lr;
      const pct = Math.round(Math.max(0, Math.min(1, ammoMap[w.id] / w.maxAmmo)) * 100);
      html += `<text x="${lx}" y="${ly - 10}" text-anchor="middle" dominant-baseline="middle" fill="${act ? "#fff" : w.color}" font-size="22">${w.icon}</text>`;
      html += `<text x="${lx}" y="${ly + 14}" text-anchor="middle" dominant-baseline="middle" fill="${act ? "#fff" : "#cfe2fa"}" font-size="11" font-weight="700" font-family="monospace">${w.short.toUpperCase()}</text>`;
      html += `<text x="${lx}" y="${ly + 29}" text-anchor="middle" dominant-baseline="middle" fill="${act ? w.color : "#7e97b8"}" font-size="9.5" font-family="monospace">${pct}%</text>`;
    }
    svg.innerHTML = html;

    const pLen = Math.min(130, Math.hypot(vx, vy));
    const pa = Math.atan2(vy, vx);
    el["wheel-pointer"].style.transform = `translate(${Math.cos(pa) * pLen}px, ${Math.sin(pa) * pLen}px)`;

    const sel = weapons[selIdx] || weapons[0];
    el["wc-name"].textContent = sel.name;
    el["wc-name"].style.color = sel.color;
    el["wc-tag"].textContent = inShip ? `${sel.role} • EXIT SHIP TO USE` : sel.role;
    el["wc-stat"].textContent = sel.desc.split("•")[0].trim();

    if (selIdx !== lastWheelIdx) {
      if (lastWheelIdx !== -1) window.Starfall3D.Audio.wheelTick();
      lastWheelIdx = selIdx;
    }
  }

  // ---- L: Arsenal / Loadout Menu ----
  function showArsenalMenu(show) { el["arsenal-menu"].classList.toggle("hidden", !show); }
  function isArsenalMenuOpen() { return !el["arsenal-menu"].classList.contains("hidden"); }

  function renderArsenalMenu(rigs, activeRigId, weaponIdx, accents, activeAccentHex) {
    el["rig-grid"].innerHTML = rigs.map((r) => `
      <button class="rig-card ${r.id === activeRigId ? "active" : ""}" data-rig="${r.id}">
        <div class="rig-title">${esc(r.name)}</div>
        <div class="rig-perk">${esc(r.perk)}</div>
      </button>`).join("");
    el["rig-grid"].querySelectorAll(".rig-card").forEach((btn) => {
      btn.addEventListener("click", () => callbacks.onSelectRig && callbacks.onSelectRig(btn.dataset.rig));
    });

    const weapons = window.Starfall3D.Weapons.EVA_WEAPONS;
    el["arsenal-weapons"].innerHTML = weapons.map((w, i) => `
      <button class="aw-btn ${i === weaponIdx ? "active" : ""}" data-w="${i}" style="color:${i === weaponIdx ? "#fff" : w.color}">
        ${w.icon} ${esc(w.short)}
      </button>`).join("");
    el["arsenal-weapons"].querySelectorAll(".aw-btn").forEach((btn) => {
      btn.addEventListener("click", () => callbacks.onSelectWeapon && callbacks.onSelectWeapon(parseInt(btn.dataset.w, 10)));
    });

    el["accent-swatches"].innerHTML = accents.map((a) => `
      <button class="swatch-btn ${a.hex === activeAccentHex ? "active" : ""}" title="${esc(a.name)}" data-hex="${a.hex}" style="background:${a.hex}"></button>`).join("");
    el["accent-swatches"].querySelectorAll(".swatch-btn").forEach((btn) => {
      btn.addEventListener("click", () => callbacks.onSelectAccent && callbacks.onSelectAccent(btn.dataset.hex));
    });
  }

  // ---- B: Ping Menu ----
  function showPingMenu(show) { el["ping-menu"].classList.toggle("hidden", !show); }
  function isPingMenuOpen() { return !el["ping-menu"].classList.contains("hidden"); }

  function renderPingMenu(data) {
    el["tab-tracked-count"].textContent = data.tracked.length;
    el["tab-all-count"].textContent = data.all.length;
    el["opt-always-pips"].checked = data.alwaysPips;

    if (data.aimTarget) {
      el["aim-target-label"].textContent = `${data.aimTarget.name} (${data.aimTarget.dist}m)${data.aimTarget.tracked ? " — tracked" : ""}`;
      el["btn-add-aim"].disabled = false;
    } else {
      el["aim-target-label"].textContent = "Aim crosshair at an asteroid, pod, crate, or boss";
      el["btn-add-aim"].disabled = true;
    }

    const items = currentTab === "tracked" ? data.tracked : data.all;
    const list = el["ping-list"];
    list.innerHTML = "";
    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "ping-row" + (item.tracked ? " tracked" : "");
      const btn = item.locked
        ? `<button class="ping-row-btn locked" disabled>ALWAYS ON</button>`
        : item.tracked
        ? `<button class="ping-row-btn remove" data-a="rm">Remove</button>`
        : `<button class="ping-row-btn" data-a="add">+ Add to Ping</button>`;
      row.innerHTML = `
        <div class="ping-badge" style="color:${item.color};border-color:${hexAlpha(item.color,0.5)};background:${hexAlpha(item.color,0.12)}">${item.icon}</div>
        <div class="ping-meta">
          <div class="ping-name">${esc(item.name)} <span class="ping-tag">${esc(item.category)}</span></div>
          <div class="ping-dist">${item.dist}m away${item.extra ? " • " + esc(item.extra) : ""}</div>
        </div>
        ${btn}`;
      const b = row.querySelector("button[data-a]");
      if (b) b.addEventListener("click", () => callbacks.onToggleTrack && callbacks.onToggleTrack(item, b.dataset.a === "add"));
      list.appendChild(row);
    });
  }

  // ---- 2D Overlay Projection (3D Ping markers, off-screen arrows, floating dmg numbers) ----
  const projVec = new THREE.Vector3();
  function drawOverlay(ctx, w, h, state, camera, time) {
    ctx.clearRect(0, 0, w, h);

    // Kinetic speed-lines when ship-boosting, jetpacking hard, or grappling!
    const fast = (state.mode === "ship" && state.ship.boosting) || state.grapple.active;
    if (fast) {
      ctx.save();
      const cx = w / 2, cy = h / 2;
      const count = state.grapple.active ? 22 : 16;
      const col = state.grapple.active ? "rgba(77, 225, 255, 0.24)" : "rgba(255, 200, 108, 0.22)";
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.sin(time * 7 + i) * 0.08;
        const r0 = Math.min(w, h) * (0.28 + ((i * 19 + time * 120) % 14) * 0.014);
        const r1 = r0 + 55 + (i % 3) * 28;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Tactical 3D-projected enemy mini HP & armor bars!
    const camDirE = new THREE.Vector3();
    camera.getWorldDirection(camDirE);
    const entOrigin = state.mode === "ship" ? state.ship : state.player;
    for (const en of state.world.enemies) {
      if (!en.alive || en.type === "boss") continue;
      if (en.hp >= en.maxHp && en.armor < 0.5 && en.stunTimer <= 0) continue;
      const dist = Math.hypot(en.x - entOrigin.x, en.y - entOrigin.y, en.z - entOrigin.z);
      if (dist > 145) continue;
      projVec.set(en.x, en.y + en.r + 3.2, en.z);
      if (projVec.clone().sub(camera.position).dot(camDirE) < 0) continue;
      projVec.project(camera);
      if (projVec.z > 1) continue;
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      const bw = Math.max(32, Math.min(64, 2400 / Math.max(20, dist)));
      ctx.fillStyle = "rgba(4,8,16,0.78)";
      ctx.fillRect(sx - bw / 2, sy, bw, 5);
      ctx.fillStyle = en.stunTimer > 0 ? "#5effb2" : en.armor > 0.5 ? "#ffbe4d" : "#ff5d73";
      ctx.fillRect(sx - bw / 2, sy, bw * Math.max(0, en.hp / en.maxHp), 5);
      if (en.armor > 0.5) {
        ctx.font = "700 9px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#ffbe4d";
        ctx.textAlign = "center";
        ctx.fillText(en.stunTimer > 0 ? "STUNNED" : "ARMORED", sx, sy - 4);
      }
    }

    // Floating damage numbers projected from 3D world!
    ctx.font = "700 13px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    for (const ft of state.floatTexts) {
      projVec.set(ft.x, ft.y, ft.z).project(camera);
      if (projVec.z > 1) continue;
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / 0.45));
      ctx.fillStyle = "#040812";
      ctx.fillText(ft.text, sx + 1, sy + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
    }
    ctx.globalAlpha = 1;

    // Ping markers + off-screen edge directional arrows
    const active = state.pingTimer > 0;
    if (active || state.alwaysShowPips) {
      const origin = state.mode === "ship" ? state.ship : state.player;
      const alpha = active ? Math.min(1, state.pingTimer / 1.4) : 0.45;
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);

      for (const p of state.resolvedPings) {
        if (state.mode === "ship" && p.isShip) continue;
        const dxW = p.x - origin.x;
        const dyW = p.y - origin.y;
        const dzW = p.z - origin.z;
        const distM = Math.round(Math.hypot(dxW, dyW, dzW));

        projVec.set(p.x, p.y + (p.yOff || 0), p.z);
        const behind = projVec.clone().sub(camera.position).dot(camDir) < 0;
        projVec.project(camera);

        let sx = (projVec.x * 0.5 + 0.5) * w;
        let sy = (-projVec.y * 0.5 + 0.5) * h;
        const onScreen = !behind && sx > 52 && sx < w - 52 && sy > 60 && sy < h - 68;

        ctx.save();
        ctx.globalAlpha = alpha;
        if (onScreen) {
          const pulse = 1 + 0.14 * Math.sin(time * 7);
          const rad = 18 * pulse;
          ctx.translate(sx, sy);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = active ? 2.6 : 1.5;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = active ? 14 : 0;
          ctx.beginPath();
          ctx.moveTo(0, -rad);
          ctx.lineTo(rad, 0);
          ctx.lineTo(0, rad);
          ctx.lineTo(-rad, 0);
          ctx.closePath();
          ctx.stroke();

          const label = `${p.icon} ${p.name} • ${distM}m`;
          ctx.font = "700 11px 'JetBrains Mono', monospace";
          const tw = ctx.measureText(label).width + 14;
          ctx.shadowBlur = 0;
          ctx.fillStyle = "rgba(4,10,22,0.86)";
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(-tw / 2, -rad - 28, tw, 21, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = p.color;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, 0, -rad - 17);
        } else {
          // Flip vector if behind the camera!
          if (behind) {
            sx = w - sx;
            sy = h - sy;
          }
          const ang = Math.atan2(sy - h / 2, sx - w / 2);
          const padX = w / 2 - 58, padY = h / 2 - 78;
          const vx = Math.cos(ang), vy = Math.sin(ang);
          const sc = Math.min(Math.abs(padX / (vx || 0.0001)), Math.abs(padY / (vy || 0.0001)));
          const ex = w / 2 + vx * sc, ey = h / 2 + vy * sc;
          ctx.translate(ex, ey);
          ctx.save();
          ctx.rotate(ang);
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = active ? 12 : 0;
          ctx.beginPath();
          ctx.moveTo(15, 0);
          ctx.lineTo(-8, -9);
          ctx.lineTo(-4, 0);
          ctx.lineTo(-8, 9);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          const lbl = `${p.short || p.name} ${distM}m`;
          ctx.font = "700 10.5px 'JetBrains Mono', monospace";
          const tw = ctx.measureText(lbl).width + 12;
          const ox = vx > 0.3 ? -tw / 2 - 14 : vx < -0.3 ? tw / 2 + 14 : 0;
          const oy = vy > 0.4 ? -22 : 22;
          ctx.fillStyle = "rgba(4,10,22,0.88)";
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(ox - tw / 2, oy - 10, tw, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#eff7ff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(lbl, ox, oy);
        }
        ctx.restore();
      }
    }

    drawRadar(state);
  }

  function drawRadar(state) {
    const cv = document.getElementById("radar-canvas");
    if (!cv) return;
    const rc = cv.getContext("2d");
    const sz = cv.width, mid = sz / 2;
    const sc = (sz / 2 - 10) / 390;
    const origin = state.mode === "ship" ? state.ship : state.player;
    rc.clearRect(0, 0, sz, sz);
    rc.strokeStyle = "rgba(77,225,255,0.14)";
    [22, 44, 66].forEach((r) => { rc.beginPath(); rc.arc(mid, mid, r, 0, Math.PI * 2); rc.stroke(); });

    for (const ast of state.world.asteroids) {
      rc.fillStyle = ast.safe ? "rgba(78,255,163,0.58)" : ast.isBoss ? "rgba(255,93,115,0.7)" : ast.cleared ? "rgba(110,210,190,0.38)" : "rgba(150,170,200,0.5)";
      rc.beginPath();
      rc.arc(mid + ast.x * sc, mid + ast.z * sc, Math.max(3.5, ast.rx * sc * 0.9), 0, Math.PI * 2);
      rc.fill();
    }
    for (const p of state.resolvedPings) {
      const rx = mid + p.x * sc, rz = mid + p.z * sc;
      const d = state.pingTimer > 0 ? 4.8 : 2.6;
      rc.fillStyle = p.color;
      rc.beginPath();
      rc.moveTo(rx, rz - d);
      rc.lineTo(rx + d, rz);
      rc.lineTo(rx, rz + d);
      rc.lineTo(rx - d, rz);
      rc.closePath();
      rc.fill();
    }
    rc.fillStyle = "#4de1ff";
    rc.beginPath();
    rc.arc(mid + state.ship.x * sc, mid + state.ship.z * sc, 3, 0, Math.PI * 2);
    rc.fill();
    rc.fillStyle = "#fff";
    rc.beginPath();
    rc.arc(mid + origin.x * sc, mid + origin.z * sc, 2.8, 0, Math.PI * 2);
    rc.fill();
  }

  function hexAlpha(hex, a) {
    const h = hex.replace("#", "");
    return `rgba(${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)},${a})`;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  }

  window.Starfall3D.UI = {
    init, showTitle, setLockHint, triggerHitmarker, pulseRecoil, toast, showEndOverlay,
    updateHUD, showWeaponWheel, renderWeaponWheel, showPingMenu, isPingMenuOpen, renderPingMenu,
    showArsenalMenu, isArsenalMenuOpen, renderArsenalMenu, drawOverlay
  };
})();
