/**
 * G0821: Magnet Fighter — Phase 1 Core Loop
 */
(function () {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudLevel = document.getElementById("hud-level");
  const hudScore = document.getElementById("hud-score");
  const hudTimer = document.getElementById("hud-timer");
  const hudHp = document.getElementById("hud-hp");
  const hudHpBar = document.getElementById("hud-hp-bar");
  const hudEnergyBar = document.getElementById("hud-energy-bar");
  const hudEnergyPct = document.getElementById("hud-energy-pct");
  const hudPole = document.getElementById("hud-pole");
  const levelNameEl = document.getElementById("level-name");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayDesc = document.getElementById("overlay-desc");
  const overlayBtn = document.getElementById("overlay-btn");
  const muteBtn = document.getElementById("mute-btn");

  // Lightweight Web Audio API SFX synthesizer
  let audioCtx = null;
  let muted = false;
  function playSfx(type) {
    if (muted) return;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "flip") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(player && player.pole === 1 ? 360 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(player && player.pole === 1 ? 620 : 190, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === "collect") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.14);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === "hit") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.12);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === "ko") {
      osc.type = "square";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.24);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "win") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.08);
      osc.frequency.setValueAtTime(659, now + 0.16);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.35);
    }
  }
  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      muted = !muted;
      muteBtn.textContent = muted ? "🔇" : "🔊";
    });
  }

  const ARENA_W = canvas.width;
  const ARENA_H = canvas.height;
  const POLE_COLOR = {
    1: "#38bdf8",
    "-1": "#fb7185",
    0: "#64748b"
  };

  const keys = new Set();
  const pointer = { x: ARENA_W / 2, y: ARENA_H / 2, active: false };
  let state = "title"; // title | playing | levelComplete | gameover | victory
  let levelIndex = 0;
  let score = 0;
  let elapsedSec = 0;
  let lastTime = 0;
  let hitCooldown = 0;

  let player = null;
  let cores = [];
  let drones = [];
  let pillars = [];
  let objects = [];
  let barriers = [];
  let particles = [];
  let floatingTexts = [];
  let shakeTime = 0;
  let tutorial = { moved: false, pulledMetal: false, hitRobot: false };

  function loadLevel(index) {
    const data = LEVELS[index];
    levelIndex = index;
    player = {
      x: data.playerSpawn.x,
      y: data.playerSpawn.y,
      vx: 0,
      vy: 0,
      radius: 18,
      angle: 0,
      pole: data.playerSpawn.pole,
      pulling: false,
      energy: 100,
      maxEnergy: 100,
      energyLocked: false,
      hp: 100
    };
    cores = data.cores.map((c) => ({ ...c, vx: 0, vy: 0, radius: 13, collected: false }));
    drones = data.drones.map((d, i) => ({
      ...d,
      vx: 0,
      vy: 0,
      radius: 16,
      angle: 0,
      hp: 100,
      maxHp: 100,
      patrolPhase: i * 1.9,
      pulled: false,
      pullRewarded: false
    }));
    pillars = data.pillars.map((p) => ({ ...p }));
    objects = (data.objects || []).map((o) => ({ ...o, vx: 0, vy: 0, pullRewarded: false }));
    barriers = (data.barriers || []).map((b) => ({
      ...b,
      baseX: b.x,
      baseY: b.y
    }));
    particles = [];
    floatingTexts = [];
    shakeTime = 0;
    hitCooldown = 0;
    elapsedSec = 0;
    tutorial = { moved: false, pulledMetal: false, hitRobot: false };
    const objSuffix = data.objective ? ` — ${data.objective}` : "";
    levelNameEl.textContent = `Level ${data.id}: ${data.name}${objSuffix}`;
    updateHud();
  }

  function updateHud() {
    hudLevel.textContent = String(levelIndex + 1);
    hudScore.textContent = String(score);
    const hpVal = Math.max(0, Math.round(player ? player.hp : 100));
    hudHp.textContent = String(hpVal);
    if (hudHpBar) {
      hudHpBar.style.width = `${hpVal}%`;
      hudHpBar.classList.toggle("low", hpVal <= 30);
    }
    if (hudTimer) {
      const limit = LEVELS[levelIndex] && LEVELS[levelIndex].timeLimit;
      const displaySec = limit ? Math.max(0, limit - elapsedSec) : elapsedSec;
      const total = Math.ceil(displaySec);
      const mm = String(Math.floor(total / 60)).padStart(2, "0");
      const ss = String(total % 60).padStart(2, "0");
      hudTimer.textContent = `${mm}:${ss}`;
      hudTimer.style.color = limit && displaySec <= 15 ? "#fb7185" : "";
    }
    if (hudEnergyBar && player) {
      const pct = Math.max(0, Math.min(100, (player.energy / player.maxEnergy) * 100));
      hudEnergyBar.style.width = `${pct}%`;
      hudEnergyBar.classList.toggle("low", pct < 25 || player.energyLocked);
      if (hudEnergyPct) hudEnergyPct.textContent = `${Math.round(pct)}%`;
    }
    const isNorth = !player || player.pole === 1;
    hudPole.textContent = isNorth ? "NORTH" : "SOUTH";
    hudPole.className = `value pole-pill ${isNorth ? "pole-north" : "pole-south"}`;
  }

  function showOverlay(title, desc, btnText) {
    overlayTitle.textContent = title;
    overlayDesc.textContent = desc;
    overlayBtn.textContent = btnText;
    overlay.classList.add("visible");
  }

  function hideOverlay() {
    overlay.classList.remove("visible");
  }

  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color
      });
    }
  }

  function flipPolarity() {
    if (state !== "playing" || !player) return;
    player.pole *= -1;
    playSfx("flip");
    spawnBurst(player.x, player.y, POLE_COLOR[player.pole], 10);
    updateHud();
  }

  function clampToArena(entity) {
    const pad = 16;
    const r = entity.radius + pad;
    if (entity.x < r) {
      entity.x = r;
      entity.vx = Math.abs(entity.vx) * 0.4;
    } else if (entity.x > ARENA_W - r) {
      entity.x = ARENA_W - r;
      entity.vx = -Math.abs(entity.vx) * 0.4;
    }
    if (entity.y < r) {
      entity.y = r;
      entity.vy = Math.abs(entity.vy) * 0.4;
    } else if (entity.y > ARENA_H - r) {
      entity.y = ARENA_H - r;
      entity.vy = -Math.abs(entity.vy) * 0.4;
    }
  }

  function resolvePillarCollision(entity) {
    for (const p of pillars) {
      const dx = entity.x - p.x;
      const dy = entity.y - p.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const minDist = entity.radius + p.radius;
      if (dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        entity.x = p.x + nx * minDist;
        entity.y = p.y + ny * minDist;
        entity.vx += nx * 40;
        entity.vy += ny * 40;
      }
    }
  }

  function resolveBarrierCollision(entity) {
    for (const b of barriers) {
      const halfW = b.w / 2;
      const halfH = b.h / 2;
      const closestX = Math.max(b.x - halfW, Math.min(entity.x, b.x + halfW));
      const closestY = Math.max(b.y - halfH, Math.min(entity.y, b.y + halfH));
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const dist = Math.hypot(dx, dy);
      if (dist < entity.radius) {
        const nx = dist > 0.001 ? dx / dist : (entity.x < b.x ? -1 : 1);
        const ny = dist > 0.001 ? dy / dist : 0;
        const push = entity.radius - dist;
        entity.x += nx * push;
        entity.y += ny * push;
        entity.vx += nx * 45;
        entity.vy += ny * 45;
      }
    }
  }

  function applyMagneticForce(target, source, strength, dt) {
    if (source.pole === 0 || target.pole === 0) return;
    const dx = source.x - target.x;
    const dy = source.y - target.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < 100 || distSq > 260 * 260) return;
    const dist = Math.sqrt(distSq);
    // Opposite poles attract (+1), same poles repel (-1)
    const sign = source.pole * target.pole === -1 ? 1 : -1;
    const force = (strength / Math.max(dist, 42)) * sign;
    target.vx += (dx / dist) * force * dt;
    target.vy += (dy / dist) * force * dt;
  }

  function update(dt) {
    if (state !== "playing") return;

    if (hitCooldown > 0) hitCooldown -= dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    elapsedSec += dt;

    // Countdown timer check for timed levels
    const currentLimit = LEVELS[levelIndex].timeLimit;
    if (currentLimit && elapsedSec >= currentLimit) {
      updateHud();
      state = "gameover";
      showOverlay("Time Expired!", `Final score: ${score}. Watch the moving blockers and grab cores faster!`, "Retry Level");
      return;
    }

    // Update moving non-magnetic barriers (predictable horizontal/vertical patrol)
    for (const b of barriers) {
      const offset = Math.sin(elapsedSec * b.speed + (b.phase || 0)) * b.range;
      if (b.axis === "x") {
        b.x = b.baseX + offset;
      } else {
        b.y = b.baseY + offset;
      }
    }

    // Player input
    let ix = 0;
    let iy = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;

    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len;
      iy /= len;
      player.vx += ix * 920 * dt;
      player.vy += iy * 920 * dt;
    }

    // Magnetic pillars affect player
    for (const p of pillars) {
      applyMagneticForce(player, p, 14000, dt);
    }

    // Player damping, speed cap & motion
    const damp = Math.pow(0.08, dt);
    player.vx *= damp;
    player.vy *= damp;
    const maxSpeed = 320;
    const curSpeed = Math.hypot(player.vx, player.vy);
    if (curSpeed > maxSpeed) {
      player.vx = (player.vx / curSpeed) * maxSpeed;
      player.vy = (player.vy / curSpeed) * maxSpeed;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    resolvePillarCollision(player);
    resolveBarrierCollision(player);
    clampToArena(player);

    // Character facing direction (mouse aim takes priority, else movement vector)
    if (pointer.active) {
      player.angle = Math.atan2(pointer.y - player.y, pointer.x - player.x);
    } else if (Math.hypot(player.vx, player.vy) > 12) {
      player.angle = Math.atan2(player.vy, player.vx);
    }

    // Magnetic pull mechanic (hold Space) with balanced energy drain & regen
    const PULL_RADIUS = 250;
    const wantsPull = keys.has("Space");
    if (wantsPull && !player.energyLocked && player.energy > 0) {
      player.pulling = true;
      player.energy = Math.max(0, player.energy - 32 * dt);
      if (player.energy <= 0) {
        player.energyLocked = true;
        player.pulling = false;
      }
    } else {
      player.pulling = false;
      player.energy = Math.min(player.maxEnergy, player.energy + 24 * dt);
      if (player.energyLocked && player.energy >= 20) {
        player.energyLocked = false;
      }
    }
    updateHud();

    // Track tutorial movement step
    if (levelIndex === 0 && !tutorial.moved) {
      const data = LEVELS[0];
      if (Math.hypot(player.x - data.playerSpawn.x, player.y - data.playerSpawn.y) > 45) {
        tutorial.moved = true;
      }
    }

    // Cores with smooth distance-based magnetic acceleration & stopping
    let remaining = 0;
    const coreDamp = Math.pow(0.06, dt);
    for (const c of cores) {
      if (c.collected) continue;
      remaining++;
      const dx = player.x - c.x;
      const dy = player.y - c.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (player.pulling && dist < PULL_RADIUS) {
        const proximity = Math.max(0, 1 - dist / PULL_RADIUS);
        const accel = 180 + proximity * proximity * 1450;
        c.vx += (dx / dist) * accel * dt;
        c.vy += (dy / dist) * accel * dt;
      } else if (c.pole * player.pole === -1 && dist < 170) {
        const proximity = Math.max(0, 1 - dist / 170);
        const accel = 90 + proximity * 520;
        c.vx += (dx / dist) * accel * dt;
        c.vy += (dy / dist) * accel * dt;
      }

      // Smooth damping & stopping behavior
      c.vx *= coreDamp;
      c.vy *= coreDamp;
      if (Math.hypot(c.vx, c.vy) < 4) {
        c.vx = 0;
        c.vy = 0;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      resolvePillarCollision(c);
      clampToArena(c);

      if (Math.hypot(player.x - c.x, player.y - c.y) < player.radius + c.radius) {
        c.collected = true;
        remaining--;
        score += 100;
        playSfx("collect");
        floatingTexts.push({ x: c.x, y: c.y - 18, text: "+100", color: "#38bdf8", life: 0.7 });
        spawnBurst(c.x, c.y, POLE_COLOR[c.pole], 14);
        updateHud();
      }
    }

    // Movable objects (metallic crates & steel balls respond to magnet; non-metallic stay unaffected)
    const objDamp = Math.pow(0.08, dt);
    for (const o of objects) {
      if (o.metallic && player.pulling) {
        const dx = player.x - o.x;
        const dy = player.y - o.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < PULL_RADIUS && dist > player.radius + o.radius + 4) {
          const proximity = Math.max(0, 1 - dist / PULL_RADIUS);
          const massScale = o.type === "steelBall" ? 1.15 : 0.65;
          const accel = (150 + proximity * proximity * 1200) * massScale;
          o.vx += (dx / dist) * accel * dt;
          o.vy += (dy / dist) * accel * dt;
          if (!o.pullRewarded) {
            o.pullRewarded = true;
            if (levelIndex === 0) tutorial.pulledMetal = true;
            score += 25;
            floatingTexts.push({ x: o.x, y: o.y - 22, text: "+25 PULL", color: "#a78bfa", life: 0.75 });
            updateHud();
          }
        }
      }

      o.vx *= objDamp;
      o.vy *= objDamp;
      if (Math.hypot(o.vx, o.vy) < 3) {
        o.vx = 0;
        o.vy = 0;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      resolvePillarCollision(o);
      resolveBarrierCollision(o);
      clampToArena(o);

      // Keep player from overlapping solid objects
      const pdx = player.x - o.x;
      const pdy = player.y - o.y;
      const pDist = Math.hypot(pdx, pdy) || 0.001;
      const minDist = player.radius + o.radius;
      if (pDist < minDist) {
        const nx = pdx / pDist;
        const ny = pdy / pDist;
        const push = minDist - pDist;
        player.x += nx * push * 0.6;
        player.y += ny * push * 0.6;
        if (o.metallic) {
          o.x -= nx * push * 0.4;
          o.y -= ny * push * 0.4;
        }
      }
    }

    // Robotic enemies (basic patrol/chase movement + magnetic pull attraction)
    const nowSec = performance.now() / 1000;
    for (const d of drones) {
      const dx = player.x - d.x;
      const dy = player.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      d.angle = Math.atan2(dy, dx);

      if (player.pulling && dist < PULL_RADIUS) {
        d.pulled = true;
        if (!d.pullRewarded) {
          d.pullRewarded = true;
          score += 40;
          floatingTexts.push({ x: d.x, y: d.y - 24, text: "+40 PULL", color: "#38bdf8", life: 0.75 });
          updateHud();
        }
        const proximity = Math.max(0, 1 - dist / PULL_RADIUS);
        const pullForce = 180 + proximity * proximity * 820;
        d.vx += (dx / dist) * pullForce * dt;
        d.vy += (dy / dist) * pullForce * dt;
      } else {
        d.pulled = false;
        applyMagneticForce(d, player, 18000, dt);
        // Basic robotic weave/patrol while advancing
        const perpX = -dy / dist;
        const perpY = dx / dist;
        const weave = Math.sin(nowSec * 2.2 + d.patrolPhase) * 35;
        d.vx += ((dx / dist) * d.speed + perpX * weave) * dt;
        d.vy += ((dy / dist) * d.speed + perpY * weave) * dt;
      }
      d.vx *= Math.pow(0.25, dt);
      d.vy *= Math.pow(0.25, dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      clampToArena(d);
      resolvePillarCollision(d);
      resolveBarrierCollision(d);

      if (dist < player.radius + d.radius && hitCooldown <= 0) {
        player.hp -= 20;
        hitCooldown = 0.75;
        shakeTime = 0.22;
        playSfx("hit");
        floatingTexts.push({ x: player.x, y: player.y - 24, text: "-20", color: "#fb7185", life: 0.7 });
        spawnBurst(player.x, player.y, "#fbbf24", 16);
        updateHud();
        if (player.hp <= 0) {
          state = "gameover";
          showOverlay("Hull Breached", `Final score: ${score}. Try pulling metallic objects into enemies!`, "Retry Level");
          return;
        }
      }
    }

    // Object-to-object solid collisions
    for (let i = 0; i < objects.length; i++) {
      for (let j = i + 1; j < objects.length; j++) {
        const a = objects[i];
        const b = objects[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = a.radius + b.radius;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
          const tvx = a.vx;
          const tvy = a.vy;
          a.vx = b.vx * 0.7;
          a.vy = b.vy * 0.7;
          b.vx = tvx * 0.7;
          b.vy = tvy * 0.7;
        }
      }
    }

    // Enemy-to-enemy separation
    for (let i = 0; i < drones.length; i++) {
      for (let j = i + 1; j < drones.length; j++) {
        const a = drones[i];
        const b = drones[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = a.radius + b.radius;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }

    // Metallic object-to-enemy collision damage
    for (let i = drones.length - 1; i >= 0; i--) {
      const d = drones[i];
      for (const o of objects) {
        const dx = d.x - o.x;
        const dy = d.y - o.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = d.radius + o.radius;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          d.x += nx * overlap * 0.7;
          d.y += ny * overlap * 0.7;
          o.x -= nx * overlap * 0.3;
          o.y -= ny * overlap * 0.3;

          const relSpeed = Math.hypot(o.vx - d.vx, o.vy - d.vy);
          if (o.metallic && relSpeed > 45) {
            const dmg = o.type === "steelBall" ? Math.min(60, 22 + relSpeed * 0.14) : Math.min(50, 18 + relSpeed * 0.1);
            d.hp -= dmg;
            d.vx += nx * Math.min(260, relSpeed * 0.8);
            d.vy += ny * Math.min(260, relSpeed * 0.8);
            o.vx *= -0.45;
            o.vy *= -0.45;
            shakeTime = 0.1;
            playSfx("hit");
            floatingTexts.push({ x: d.x, y: d.y - 22, text: `-${Math.round(dmg)}`, color: "#fbbf24", life: 0.65 });
            spawnBurst(d.x, d.y, "#f97316", 12);
            if (d.hp <= 0) {
              score += 150;
              shakeTime = 0.18;
              playSfx("ko");
              floatingTexts.push({ x: d.x, y: d.y - 26, text: "+150 KO", color: "#34d399", life: 0.9 });
              spawnBurst(d.x, d.y, "#fbbf24", 22);
              drones.splice(i, 1);
              updateHud();
              break;
            }
          }
        }
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Floating damage numbers
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 38 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (remaining === 0) {
      playSfx("win");
      if (levelIndex + 1 < LEVELS.length) {
        state = "levelComplete";
        showOverlay("Level Cleared!", `Score: ${score}. Ready for Level ${levelIndex + 2}?`, "Next Level");
      } else {
        state = "victory";
        showOverlay("Arena Conquered!", `You cleared all ${LEVELS.length} levels with ${score} points!`, "Play Again");
      }
    }
  }

  function drawArenaFloor() {
    // Deep metallic base with center spotlight
    const bgGrad = ctx.createRadialGradient(
      ARENA_W / 2, ARENA_H / 2, 40,
      ARENA_W / 2, ARENA_H / 2, ARENA_W * 0.62
    );
    bgGrad.addColorStop(0, "#101b33");
    bgGrad.addColorStop(0.55, "#091122");
    bgGrad.addColorStop(1, "#050914");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // Minor grid flooring
    ctx.strokeStyle = "rgba(56, 189, 248, 0.06)";
    ctx.lineWidth = 1;
    const minor = 24;
    for (let x = minor; x < ARENA_W; x += minor) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_H);
      ctx.stroke();
    }
    for (let y = minor; y < ARENA_H; y += minor) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_W, y);
      ctx.stroke();
    }

    // Major industrial deck plates
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1.5;
    const major = 96;
    for (let x = major; x < ARENA_W; x += major) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_H);
      ctx.stroke();
    }
    for (let y = major; y < ARENA_H; y += major) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_W, y);
      ctx.stroke();
    }

    // Industrial recessed floor vents (left & right)
    const drawVent = (vx, vy, vw, vh) => {
      ctx.fillStyle = "rgba(2, 6, 16, 0.65)";
      ctx.strokeStyle = "rgba(100, 116, 139, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(vx, vy, vw, vh);
      ctx.strokeRect(vx, vy, vw, vh);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.15)";
      for (let i = 8; i < vh; i += 8) {
        ctx.beginPath();
        ctx.moveTo(vx + 6, vy + i);
        ctx.lineTo(vx + vw - 6, vy + i);
        ctx.stroke();
      }
    };
    drawVent(52, 60, 72, 48);
    drawVent(ARENA_W - 124, 60, 72, 48);
    drawVent(52, ARENA_H - 108, 72, 48);
    drawVent(ARENA_W - 124, ARENA_H - 108, 72, 48);

    // Center magnetic induction ring emblem
    const cx = ARENA_W / 2;
    const cy = ARENA_H / 2;
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(251, 113, 133, 0.18)";
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(148, 163, 184, 0.16)";
    ctx.font = "700 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("G0821 // MAG-FIELD", cx, cy);
    ctx.restore();
  }

  function drawArenaBoundaries() {
    const pad = 10;

    // Outer steel frame
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, ARENA_W - 14, ARENA_H - 14);

    // Inner glowing energy rail
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 4, pad + 4, ARENA_W - (pad + 4) * 2, ARENA_H - (pad + 4) * 2);

    // Side magnetic coil emitters
    const emitCoil = (x, y, w, h, color) => {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = color;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    };
    emitCoil(0, ARENA_H / 2 - 42, 8, 84, "rgba(56, 189, 248, 0.7)");
    emitCoil(ARENA_W - 8, ARENA_H / 2 - 42, 8, 84, "rgba(251, 113, 133, 0.7)");
    emitCoil(ARENA_W / 2 - 54, 0, 108, 8, "rgba(167, 139, 250, 0.65)");
    emitCoil(ARENA_W / 2 - 54, ARENA_H - 8, 108, 8, "rgba(167, 139, 250, 0.65)");

    // Industrial corner pylons
    const corners = [
      [14, 14],
      [ARENA_W - 14, 14],
      [14, ARENA_H - 14],
      [ARENA_W - 14, ARENA_H - 14]
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#94a3b8";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, ARENA_W, ARENA_H);
    ctx.save();
    if (shakeTime > 0) {
      const mag = shakeTime * 22;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    drawArenaFloor();
    drawArenaBoundaries();

    if (!player) return;

    // Field ring around player
    const fieldRadius = player.pulling ? 250 : 120;
    ctx.beginPath();
    ctx.arc(player.x, player.y, fieldRadius, 0, Math.PI * 2);
    ctx.strokeStyle = player.pulling
      ? (player.pole === 1 ? "rgba(56, 189, 248, 0.45)" : "rgba(251, 113, 133, 0.45)")
      : (player.pole === 1 ? "rgba(56, 189, 248, 0.14)" : "rgba(251, 113, 133, 0.14)");
    ctx.lineWidth = player.pulling ? 2.5 : 2;
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active magnetic pull tether beams
    if (player.pulling) {
      const emitX = player.x + Math.cos(player.angle) * 24;
      const emitY = player.y + Math.sin(player.angle) * 24;
      const beamColor = player.pole === 1 ? "rgba(56, 189, 248, 0.6)" : "rgba(251, 113, 133, 0.6)";
      ctx.save();
      ctx.strokeStyle = beamColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      for (const c of cores) {
        if (c.collected) continue;
        if (Math.hypot(player.x - c.x, player.y - c.y) < 250) {
          ctx.beginPath();
          ctx.moveTo(emitX, emitY);
          ctx.lineTo(c.x, c.y);
          ctx.stroke();
        }
      }
      for (const d of drones) {
        if (Math.hypot(player.x - d.x, player.y - d.y) < 250) {
          ctx.beginPath();
          ctx.moveTo(emitX, emitY);
          ctx.lineTo(d.x, d.y);
          ctx.stroke();
        }
      }
      for (const o of objects) {
        if (!o.metallic) continue;
        if (Math.hypot(player.x - o.x, player.y - o.y) < 250) {
          ctx.beginPath();
          ctx.moveTo(emitX, emitY);
          ctx.lineTo(o.x, o.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Moving non-magnetic barriers
    for (const b of barriers) {
      const bx = b.x - b.w / 2;
      const by = b.y - b.h / 2;
      ctx.save();
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, b.w, b.h, 5);
      ctx.fill();
      ctx.stroke();

      // Hazard diagonal stripe accent
      ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (b.axis === "y") {
        for (let y = by + 12; y < by + b.h - 6; y += 14) {
          ctx.moveTo(bx + 3, y);
          ctx.lineTo(bx + b.w - 3, y + 6);
        }
      } else {
        for (let x = bx + 12; x < bx + b.w - 6; x += 14) {
          ctx.moveTo(x, by + 3);
          ctx.lineTo(x + 6, by + b.h - 3);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // Pillars
    for (const p of pillars) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#1e293b";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = POLE_COLOR[p.pole];
      ctx.stroke();
      if (p.pole !== 0) {
        ctx.fillStyle = POLE_COLOR[p.pole];
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.pole === 1 ? "N" : "S", p.x, p.y);
      }
    }

    // Movable objects (steel balls, metallic crates, non-metallic crates)
    for (const o of objects) {
      if (o.type === "steelBall") {
        const g = ctx.createRadialGradient(o.x - 4, o.y - 4, 2, o.x, o.y, o.radius);
        g.addColorStop(0, "#f8fafc");
        g.addColorStop(0.5, "#94a3b8");
        g.addColorStop(1, "#334155");
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#cbd5e1";
        ctx.stroke();
      } else if (o.type === "metalCrate") {
        const s = o.radius * 1.9;
        ctx.fillStyle = "#475569";
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2;
        ctx.fillRect(o.x - s / 2, o.y - s / 2, s, s);
        ctx.strokeRect(o.x - s / 2, o.y - s / 2, s, s);
        ctx.strokeStyle = "#1e293b";
        ctx.beginPath();
        ctx.moveTo(o.x - s / 2 + 4, o.y - s / 2 + 4);
        ctx.lineTo(o.x + s / 2 - 4, o.y + s / 2 - 4);
        ctx.moveTo(o.x + s / 2 - 4, o.y - s / 2 + 4);
        ctx.lineTo(o.x - s / 2 + 4, o.y + s / 2 - 4);
        ctx.stroke();
      } else {
        // Non-metallic wooden/composite crate
        const s = o.radius * 1.9;
        ctx.fillStyle = "#78350f";
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 2;
        ctx.fillRect(o.x - s / 2, o.y - s / 2, s, s);
        ctx.strokeRect(o.x - s / 2, o.y - s / 2, s, s);
        ctx.strokeStyle = "#451a03";
        ctx.beginPath();
        ctx.moveTo(o.x - s / 2 + 4, o.y);
        ctx.lineTo(o.x + s / 2 - 4, o.y);
        ctx.stroke();
      }
    }

    // Cores
    for (const c of cores) {
      if (c.collected) continue;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.fillStyle = POLE_COLOR[c.pole];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#f8fafc";
      ctx.stroke();
    }

    // Robotic enemies
    for (const d of drones) {
      const pColor = POLE_COLOR[d.pole];
      ctx.save();
      ctx.translate(d.x, d.y);

      // Lock-on ring when magnetically pulled
      if (d.pulled) {
        ctx.beginPath();
        ctx.arc(0, 0, d.radius + 7, 0, Math.PI * 2);
        ctx.strokeStyle = POLE_COLOR[player.pole];
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.rotate(d.angle);

      // Side metallic thruster pods
      ctx.fillStyle = "#334155";
      ctx.fillRect(-12, -16, 14, 6);
      ctx.fillRect(-12, 10, 14, 6);

      // Robotic armored body
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = pColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-14, -12, 26, 24, 6);
      ctx.fill();
      ctx.stroke();

      // Glowing optical sensor eye facing player
      ctx.beginPath();
      ctx.arc(7, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = d.pulled ? "#fbbf24" : pColor;
      ctx.fill();

      // Polarity core stripe
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(d.pole === 1 ? "N" : "S", -4, 0);

      ctx.restore();

      // Compact HP bar above damaged robotic enemies
      if (d.hp < d.maxHp) {
        const bw = 30;
        const bh = 4;
        const bx = d.x - bw / 2;
        const by = d.y - d.radius - 11;
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = d.hp > 40 ? "#34d399" : "#fb7185";
        ctx.fillRect(bx, by, bw * Math.max(0, d.hp / d.maxHp), bh);
      }
    }

    // Player futuristic fighter sprite with magnetic attack device
    drawPlayer();

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating damage text feedback
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 1.6));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    // Interactive Level 1 tutorial banner & magnetic target highlights
    if (state === "playing" && levelIndex === 0) {
      drawTutorialOverlay();
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawTutorialOverlay() {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 220);
    let stepLabel = "STEP 1/3";
    let promptText = "Press [W A S D] or [Arrow Keys] to move your fighter";
    let highlightTarget = null;

    if (!tutorial.moved) {
      stepLabel = "STEP 1/3 • MOVEMENT";
      promptText = "Press [WASD] or [Arrows] to move across the arena";
    } else if (!tutorial.pulledMetal) {
      stepLabel = "STEP 2/3 • MAGNETIC PULL";
      promptText = "Hold [SPACE] near a highlighted metallic object to pull it";
      highlightTarget = objects.find((o) => o.metallic) || null;
    } else {
      stepLabel = "STEP 3/3 • COMBAT & CORES";
      promptText = "Ram metallic objects into bots or collect all cores to finish!";
      highlightTarget = drones[0] || cores.find((c) => !c.collected) || null;
    }

    // Highlight current magnetic target on canvas
    if (highlightTarget) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(highlightTarget.x, highlightTarget.y, highlightTarget.radius + 10 + pulse * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + pulse * 0.45})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("TARGET", highlightTarget.x, highlightTarget.y - highlightTarget.radius - 16);
      ctx.restore();
    }

    // Contextual instruction pill near top-center
    const bw = 540;
    const bh = 40;
    const bx = (ARENA_W - bw) / 2;
    const by = 24;
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(stepLabel, ARENA_W / 2, by + 14);

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "600 12px sans-serif";
    ctx.fillText(promptText, ARENA_W / 2, by + 30);
    ctx.restore();
  }

  function drawPlayer() {
    const poleColor = POLE_COLOR[player.pole];
    const speed = Math.hypot(player.vx, player.vy);

    ctx.save();
    ctx.translate(player.x, player.y);

    // Soft ground hover shadow
    ctx.beginPath();
    ctx.ellipse(0, 10, 18, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fill();

    // Rotate sprite to face character direction
    ctx.rotate(player.angle);

    // Rear thruster flame when moving
    if (speed > 20) {
      const flicker = 6 + Math.min(speed / 28, 12) + Math.random() * 4;
      ctx.beginPath();
      ctx.moveTo(-16, -6);
      ctx.lineTo(-16 - flicker, 0);
      ctx.lineTo(-16, 6);
      ctx.closePath();
      ctx.fillStyle = player.pole === 1 ? "rgba(56, 189, 248, 0.85)" : "rgba(251, 113, 133, 0.85)";
      ctx.fill();
    }

    // Dual-prong magnetic attack device mounted forward
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.fillRect(10, -10, 18, 5);
    ctx.strokeRect(10, -10, 18, 5);
    ctx.fillRect(10, 5, 18, 5);
    ctx.strokeRect(10, 5, 18, 5);

    // Magnetic emitter core & tip arc
    ctx.beginPath();
    ctx.arc(24, 0, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = poleColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(27, 0, 9, -Math.PI * 0.38, Math.PI * 0.38);
    ctx.strokeStyle = poleColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Armored shoulder pauldrons
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = hitCooldown > 0 ? "#fbbf24" : poleColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-13, -17, 20, 10, 4);
    ctx.roundRect(-13, 7, 20, 10, 4);
    ctx.fill();
    ctx.stroke();

    // Main fighter chassis
    ctx.beginPath();
    ctx.arc(0, 0, player.radius - 2, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = hitCooldown > 0 ? "#fbbf24" : "#f8fafc";
    ctx.stroke();

    // Forward visor helmet
    ctx.beginPath();
    ctx.arc(5, 0, 7, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fillStyle = poleColor;
    ctx.fill();

    // Polarity core indicator on dorsal plate
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(player.pole === 1 ? "N" : "S", -5, 0);

    ctx.restore();
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
    if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
      if (state === "playing") {
        state = "paused";
        keys.clear();
        showOverlay("Paused", "Take a breather. Press P, Esc, or Resume to continue.", "Resume");
      } else if (state === "paused") {
        state = "playing";
        hideOverlay();
      }
    }
    if (e.code === "KeyR" && (state === "playing" || state === "paused")) {
      loadLevel(levelIndex);
      state = "playing";
      hideOverlay();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * ARENA_W;
    pointer.y = ((e.clientY - rect.top) / rect.height) * ARENA_H;
    pointer.active = true;
  });

  canvas.addEventListener("mousedown", () => {
    flipPolarity();
  });

  overlayBtn.addEventListener("click", () => {
    if (state === "paused") {
      state = "playing";
      hideOverlay();
      return;
    }
    if (state === "title" || state === "victory") {
      score = 0;
      loadLevel(0);
    } else if (state === "levelComplete") {
      loadLevel(levelIndex + 1);
    } else if (state === "gameover") {
      loadLevel(levelIndex);
    }
    state = "playing";
    hideOverlay();
  });

  loadLevel(0);
  requestAnimationFrame(loop);
})();
