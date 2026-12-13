/**
 * game.js
 * 2D HTML5 Canvas simulation engine for EARTHQUAKE RESPONSE.
 * Handles rendering, camera, physics/collisions, hazards, cover posture,
 * falling debris, power lines, aftershocks, and level completion logic.
 */

class EarthquakeGameEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.callbacks = callbacks; // { onHudUpdate, onToast, onPrompt, onDecision, onFinish, onSfx }

    this.viewWidth = 960;
    this.viewHeight = 600;
    this.rafId = null;
    this.lastTime = 0;

    this.keys = {};
    this.touchDir = { x: 0, y: 0 };
    this.mouseWorld = { x: -1000, y: -1000 };
    this.clickTarget = null;

    this.level = null;
    this.state = null;
  }

  startLevel(levelDef) {
    this.stop();
    // Deep clone level definition so restarts reset all counters cleanly
    this.level = JSON.parse(JSON.stringify(levelDef));
    const lv = this.level;

    this.state = {
      player: {
        x: lv.playerStart.x,
        y: lv.playerStart.y,
        r: 15,
        speed: 225,
        vx: 0,
        vy: 0,
        facing: 0,
        crouching: false,
        walkCycle: 0
      },
      camera: { x: 0, y: 0 },
      health: 100,
      safety: 100,
      score: 0,
      decisionsCorrect: 0,
      decisionsTotal: 0,
      hazardHits: 0,
      elapsed: 0,
      timeRemaining: lv.timeLimit > 0 ? lv.timeLimit : 0,
      paused: false,
      modalOpen: false,
      ended: false,
      won: false,
      shakeOffset: { x: 0, y: 0 },
      dustParticles: this._createDust(45),
      confetti: [],
      fallingHazards: [],
      spawnTimer: 1.5,
      zoneDamageCooldown: 0,
      coverBonusTimer: 0,
      aftershockTimer: 11,
      aftershockPhase: "none", // "none" | "warning" | "active"
      aftershockDuration: 0,
      aftershockBonusAwarded: false,
      triggeredTimedIds: new Set(),
      completedInteractiveIds: new Set(),
      nearestInteractive: null,
      inCoverSpot: null,
      l1TableInspected: false
    };

    this.clickTarget = null;
    this.keys = {};
    this._updateCamera();
    this._emitHud();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setPaused(paused) {
    if (!this.state || this.state.ended) return;
    this.state.paused = paused;
  }

  setModalOpen(open) {
    if (!this.state) return;
    this.state.modalOpen = open;
    if (open) {
      this.keys = {};
      this.clickTarget = null;
    }
  }

  setTouchDirection(x, y) {
    this.touchDir.x = x;
    this.touchDir.y = y;
    if (x !== 0 || y !== 0) this.clickTarget = null;
  }

  handleKeyDown(code) {
    this.keys[code] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      this.clickTarget = null;
    }
    if (!this.state || this.state.paused || this.state.modalOpen || this.state.ended) return;

    if (code === "KeyE" || code === "Space") {
      this.triggerInteract();
    } else if (code === "KeyC") {
      this.toggleCover();
    }
  }

  handleKeyUp(code) {
    this.keys[code] = false;
  }

  handlePointerMove(clientX, clientY) {
    if (!this.state) return;
    const pt = this._clientToWorld(clientX, clientY);
    this.mouseWorld = pt;
  }

  handlePointerClick(clientX, clientY) {
    if (!this.state || this.state.paused || this.state.modalOpen || this.state.ended) return;
    const pt = this._clientToWorld(clientX, clientY);

    // Check if user clicked directly on an interactive object
    const clickedObj = this._findInteractiveAt(pt.x, pt.y, 18);
    if (clickedObj) {
      const dist = this._distToRectCenter(this.state.player.x, this.state.player.y, clickedObj);
      if (dist <= 95) {
        this._interactWith(clickedObj);
        return;
      }
      // Walk to the object and auto-interact when close
      this.clickTarget = {
        x: clickedObj.x + clickedObj.w / 2,
        y: clickedObj.y + clickedObj.h / 2,
        autoObj: clickedObj
      };
      return;
    }

    // Check if Level 2 user clicked a cover spot
    if (this.level.coverSpots) {
      for (const spot of this.level.coverSpots) {
        if (this._pointInRect(pt.x, pt.y, spot, 12)) {
          const dist = this._distToRectCenter(this.state.player.x, this.state.player.y, spot);
          if (dist <= 75) {
            this.toggleCover(true);
            return;
          }
          this.clickTarget = { x: spot.x + spot.w / 2, y: spot.y + spot.h / 2, autoCover: true };
          return;
        }
      }
    }

    // Walk to clicked point
    this.state.player.crouching = false;
    this.clickTarget = { x: pt.x, y: pt.y };
  }

  toggleCover(forceOn = null) {
    if (!this.state || this.state.paused || this.state.modalOpen || this.state.ended) return;
    const p = this.state.player;

    // Level 1: Taking cover under the sturdy table completes the final objective
    if (this.level.id === 1) {
      const table = this.level.interactives.find((o) => o.isFinalCover);
      if (table && this._distToRectCenter(p.x, p.y, table) <= 95) {
        if (!this.state.completedInteractiveIds.has(table.id)) {
          this._interactWith(table);
          return;
        }
        p.crouching = true;
        p.x = table.x + table.w / 2;
        p.y = table.y + table.h / 2;
        this._markObjective("take_cover", 1, true);
        this.callbacks.onSfx("safe");
        this.callbacks.onToast("Drop, Cover, and Hold On under the sturdy table! Safe shelter secured!", "success");
        this._checkLevelCompletion();
        return;
      }
    }

    p.crouching = forceOn !== null ? forceOn : !p.crouching;
    if (p.crouching) {
      this.clickTarget = null;
      this.callbacks.onSfx("click");
      if (this.level.id === 2 && this.state.inCoverSpot) {
        this._markObjective("cover_active", 1, true);
        this.callbacks.onToast("Drop, Cover & Hold On active! Protect your head & neck.", "success");
      } else if (this.level.id === 2) {
        this.callbacks.onToast("Crouched — move under a green Sturdy Desk for full overhead protection!", "info");
      } else if (this.level.id === 4 && this.state.aftershockPhase !== "none") {
        this.callbacks.onToast("Holding steady low position during aftershock!", "success");
      }
    }
  }

  triggerInteract() {
    if (!this.state || this.state.paused || this.state.modalOpen || this.state.ended) return;
    if (this.state.nearestInteractive) {
      const obj = this.state.nearestInteractive;
      if (this.level.id === 1 && obj.isFinalCover && this.state.completedInteractiveIds.has(obj.id)) {
        this.toggleCover(true);
        return;
      }
      this._interactWith(obj);
    } else if (this.level.id === 2 && this.state.inCoverSpot) {
      this.toggleCover();
    }
  }

  _interactWith(obj) {
    if (this.state.completedInteractiveIds.has(obj.id)) {
      if (this.level.id === 1 && obj.isFinalCover) {
        this.toggleCover(true);
      } else {
        this.callbacks.onToast(`${obj.title} already evaluated.`, "info");
      }
      return;
    }

    this.setModalOpen(true);
    this.callbacks.onSfx("prompt");
    this.callbacks.onDecision(obj.decision, (isCorrect) => {
      this.setModalOpen(false);
      this.state.decisionsTotal += 1;
      this.state.completedInteractiveIds.add(obj.id);

      if (isCorrect) {
        this.state.decisionsCorrect += 1;
        this.state.score += 150;
        this.state.safety = Math.min(100, this.state.safety + 5);
        this.callbacks.onSfx("safe");
        this.callbacks.onToast(`+150 pts — ${obj.title} handled safely!`, "success");
      } else {
        this.state.hazardHits += 1;
        this.state.safety = Math.max(0, this.state.safety - 15);
        this.state.health = Math.max(0, this.state.health - 12);
        this.callbacks.onSfx("danger");
        this.callbacks.onToast(`Unsafe decision at ${obj.title}! (-12 HP, -15 Safety)`, "danger");
      }

      if (obj.objectiveKey) {
        this._incrementObjective(obj.objectiveKey);
      }
      if (obj.isFinalCover) {
        this.state.l1TableInspected = true;
      }

      this._emitHud();
      if (this.state.health <= 0) {
        this._finishLevel(false, "Health depleted from unsafe emergency actions.");
      } else {
        this._checkLevelCompletion();
      }
    });
  }

  _loop(ts) {
    const dt = Math.min(0.05, (ts - this.lastTime) / 1000);
    this.lastTime = ts;

    if (this.state && !this.state.paused && !this.state.modalOpen && !this.state.ended) {
      this._update(dt);
    } else if (this.state && this.state.ended && this.state.won) {
      this._updateConfetti(dt);
    }

    this._render();
    this.rafId = requestAnimationFrame((nextTs) => this._loop(nextTs));
  }

  _update(dt) {
    const s = this.state;
    const lv = this.level;
    s.elapsed += dt;

    // Timer update
    if (lv.timeLimit > 0) {
      s.timeRemaining = Math.max(0, s.timeRemaining - dt);
      if (lv.id === 2) {
        this._markObjective("survive_timer", Math.floor(s.elapsed), s.timeRemaining <= 0);
      }
      if (s.timeRemaining <= 0) {
        if (lv.id === 2) {
          const coverDone = lv.objectives.find((o) => o.id === "cover_active")?.done;
          if (!coverDone) {
            this._finishLevel(false, "You survived the timer, but never performed Drop, Cover, and Hold On under a sturdy desk!");
          } else {
            this._finishLevel(true, "You survived the strong earthquake using Drop, Cover, and Hold On!");
          }
          return;
        } else if (lv.id === 4) {
          this._finishLevel(false, "Evacuation time expired before reaching the Safe Assembly Point.");
          return;
        }
      }
    }

    // Cooldowns
    if (s.zoneDamageCooldown > 0) s.zoneDamageCooldown -= dt;

    // Movement
    this._updatePlayerMovement(dt);
    this._updateCamera();
    this._updateNearestInteractive();

    // Dust particles
    for (const d of s.dustParticles) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y > lv.worldHeight) d.y = 0;
      if (d.x > lv.worldWidth) d.x = 0;
      if (d.x < 0) d.x = lv.worldWidth;
    }

    // Level-specific logic
    if (lv.id === 1) {
      this._updateShake(lv.shakeIntensity * (0.4 + 0.6 * Math.abs(Math.sin(s.elapsed * 1.4))));
    } else if (lv.id === 2) {
      this._updateLevel2(dt);
    } else if (lv.id === 3) {
      this._updateLevel3(dt);
    } else if (lv.id === 4) {
      this._updateLevel4(dt);
    }

    this._emitHud();
  }

  _updatePlayerMovement(dt) {
    const p = this.state.player;
    let dx = this.touchDir.x;
    let dy = this.touchDir.y;

    if (this.keys["KeyW"] || this.keys["ArrowUp"]) dy -= 1;
    if (this.keys["KeyS"] || this.keys["ArrowDown"]) dy += 1;
    if (this.keys["KeyA"] || this.keys["ArrowLeft"]) dx -= 1;
    if (this.keys["KeyD"] || this.keys["ArrowRight"]) dx += 1;

    if (dx === 0 && dy === 0 && this.clickTarget) {
      const tx = this.clickTarget.x - p.x;
      const ty = this.clickTarget.y - p.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 10) {
        dx = tx / dist;
        dy = ty / dist;
      } else {
        const target = this.clickTarget;
        this.clickTarget = null;
        if (target.autoObj) {
          this._interactWith(target.autoObj);
        } else if (target.autoCover) {
          this.toggleCover(true);
        }
      }
    }

    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len;
      dy /= len;
      // Moving stands up from crouch unless in Level 2 inside cover spot and barely nudged
      if (p.crouching && (this.level.id !== 2 || !this.state.inCoverSpot)) {
        p.crouching = false;
      }
      const speedMult = p.crouching ? 0.45 : 1;
      const stepX = dx * p.speed * speedMult * dt;
      const stepY = dy * p.speed * speedMult * dt;

      this._moveWithCollisions(stepX, stepY);
      p.facing = Math.atan2(dy, dx);
      p.walkCycle += dt * 10;
    }
  }

  _moveWithCollisions(stepX, stepY) {
    const p = this.state.player;
    const colliders = this._getSolidColliders();

    p.x += stepX;
    for (const c of colliders) {
      if (this._circleRectCollide(p.x, p.y, p.r, c)) {
        p.x -= stepX;
        break;
      }
    }

    p.y += stepY;
    for (const c of colliders) {
      if (this._circleRectCollide(p.x, p.y, p.r, c)) {
        p.y -= stepY;
        break;
      }
    }

    p.x = Math.max(p.r, Math.min(this.level.worldWidth - p.r, p.x));
    p.y = Math.max(p.r, Math.min(this.level.worldHeight - p.r, p.y));
  }

  _getSolidColliders() {
    const lv = this.level;
    const list = [...(lv.walls || []), ...(lv.furniture || []), ...(lv.debrisObstacles || [])];
    if (lv.unstableBuildings) {
      for (const b of lv.unstableBuildings) {
        list.push(b);
      }
    }
    if (lv.responders) {
      for (const r of lv.responders) {
        list.push(r);
      }
    }
    return list;
  }

  _updateCamera() {
    const p = this.state.player;
    const lv = this.level;
    const targetX = p.x - this.viewWidth / 2;
    const targetY = p.y - this.viewHeight / 2;
    this.state.camera.x = Math.max(0, Math.min(lv.worldWidth - this.viewWidth, targetX));
    this.state.camera.y = Math.max(0, Math.min(lv.worldHeight - this.viewHeight, targetY));
  }

  _updateNearestInteractive() {
    const p = this.state.player;
    let best = null;
    let bestDist = 96;

    for (const obj of this.level.interactives || []) {
      const d = this._distToRectCenter(p.x, p.y, obj);
      if (d < bestDist) {
        bestDist = d;
        best = obj;
      }
    }
    this.state.nearestInteractive = best;

    // Cover spot proximity for Level 2
    let cover = null;
    if (this.level.coverSpots) {
      for (const spot of this.level.coverSpots) {
        if (this._pointInRect(p.x, p.y, spot, 20)) {
          cover = spot;
          break;
        }
      }
    }
    this.state.inCoverSpot = cover;

    if (best && !this.state.completedInteractiveIds.has(best.id)) {
      this.callbacks.onPrompt(`Press E or Click: ${best.hint}`);
    } else if (this.level.id === 1 && best && best.isFinalCover) {
      this.callbacks.onPrompt("Press C or E: Drop, Cover & Hold On under Sturdy Table");
    } else if (this.level.id === 2 && cover && !p.crouching) {
      this.callbacks.onPrompt("Press C or Tap COVER: Drop, Cover & Hold On!");
    } else {
      this.callbacks.onPrompt(null);
    }
  }

  _updateLevel2(dt) {
    const s = this.state;
    const lv = this.level;
    const p = s.player;

    // Wave shaking intensity
    const wave = 0.65 + 0.55 * Math.sin(s.elapsed * 2.2);
    this._updateShake(lv.shakeIntensity * wave);

    // Check window / cabinet danger zones
    for (const dz of lv.dangerZones || []) {
      if (this._circleRectCollide(p.x, p.y, p.r, dz) && s.zoneDamageCooldown <= 0) {
        s.zoneDamageCooldown = 1.6;
        this._applyDamage(12, 12,
          dz.type === "glass"
            ? "Shattering glass near windows! Move to a sturdy desk!"
            : "Unstable tall cabinets shaking! Stay clear!");
      }
    }

    // Cover survival points
    if (p.crouching && s.inCoverSpot) {
      s.coverBonusTimer += dt;
      if (s.coverBonusTimer >= 1.0) {
        s.coverBonusTimer = 0;
        s.score += 12;
      }
    }

    // Spawn falling debris
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0) {
      s.spawnTimer = 1.35;
      const fx = 140 + Math.random() * 680;
      const fy = 90 + Math.random() * 430;
      const kinds = ["Ceiling Tile", "Light Fixture", "Books"];
      s.fallingHazards.push({
        x: fx,
        y: fy,
        r: 30,
        timer: 1.45,
        maxTimer: 1.45,
        kind: kinds[Math.floor(Math.random() * kinds.length)]
      });
    }

    for (let i = s.fallingHazards.length - 1; i >= 0; i--) {
      const h = s.fallingHazards[i];
      h.timer -= dt;
      if (h.timer <= 0) {
        const dist = Math.hypot(p.x - h.x, p.y - h.y);
        if (dist <= h.r + p.r) {
          if (p.crouching && s.inCoverSpot) {
            s.score += 25;
            this.callbacks.onSfx("safe");
            this.callbacks.onToast(`Sturdy desk blocked falling ${h.kind}! +25 pts`, "success");
          } else {
            this._applyDamage(18, 14, `Hit by falling ${h.kind}! Take cover under a sturdy desk!`);
          }
        }
        s.fallingHazards.splice(i, 1);
      }
    }

    // Timed mid-quake decision challenges
    for (const tc of lv.timedChallenges || []) {
      if (s.elapsed >= tc.triggerElapsed && !s.triggeredTimedIds.has(tc.title)) {
        s.triggeredTimedIds.add(tc.title);
        this.setModalOpen(true);
        this.callbacks.onSfx("prompt");
        this.callbacks.onDecision(tc, (isCorrect) => {
          this.setModalOpen(false);
          s.decisionsTotal += 1;
          if (isCorrect) {
            s.decisionsCorrect += 1;
            s.score += 150;
            this.callbacks.onSfx("safe");
            this.callbacks.onToast("+150 pts — Right survival procedure!", "success");
          } else {
            this._applyDamage(12, 15, "Unsafe survival choice!");
          }
          this._incrementObjective("survival_checks");
        });
        break;
      }
    }
  }

  _updateLevel3(dt) {
    const s = this.state;
    const p = this.state.player;
    this._updateShake(this.level.shakeIntensity * 0.45);

    // Check unstable building danger perimeter (DO NOT ENTER)
    for (const b of this.level.unstableBuildings || []) {
      const pad = b.dangerPad || 24;
      const dangerRect = {
        x: b.x - pad,
        y: b.y - pad,
        w: b.w + pad * 2,
        h: b.h + pad * 2
      };
      if (this._circleRectCollide(p.x, p.y, p.r, dangerRect) && s.zoneDamageCooldown <= 0) {
        s.zoneDamageCooldown = 1.9;
        this._applyDamage(
          15,
          16,
          "DANGER! Do not enter unstable buildings — contact trained emergency responders!"
        );
      }
    }
  }

  _updateLevel4(dt) {
    const s = this.state;
    const lv = this.level;
    const p = s.player;

    // Aftershock cycle
    if (s.aftershockPhase === "none") {
      s.aftershockTimer -= dt;
      if (s.aftershockTimer <= 0) {
        s.aftershockPhase = "warning";
        s.aftershockDuration = 3.0;
        s.aftershockBonusAwarded = false;
        this.callbacks.onSfx("alert");
        this.callbacks.onToast("AFTERSHOCK WARNING! Stay away from buildings & power lines!", "danger");
      }
    } else if (s.aftershockPhase === "warning") {
      s.aftershockDuration -= dt;
      this._updateShake(1.2);
      if (s.aftershockDuration <= 0) {
        s.aftershockPhase = "active";
        s.aftershockDuration = 3.4;
        this.callbacks.onSfx("rumble");
      }
    } else if (s.aftershockPhase === "active") {
      s.aftershockDuration -= dt;
      this._updateShake(5.5);
      // Award safety bonus once if player holds steady / crouches away from hazards
      if (!s.aftershockBonusAwarded && p.crouching) {
        s.aftershockBonusAwarded = true;
        s.score += 50;
        this.callbacks.onSfx("safe");
        this.callbacks.onToast("Smart aftershock response! +50 pts", "success");
      }
      if (s.aftershockDuration <= 0) {
        s.aftershockPhase = "none";
        s.aftershockTimer = 14;
        s.shakeOffset = { x: 0, y: 0 };
      }
    }

    // Unstable building perimeters
    for (const b of lv.unstableBuildings || []) {
      const pad = b.dangerPad || 22;
      const dangerRect = { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
      if (this._circleRectCollide(p.x, p.y, p.r, dangerRect) && s.zoneDamageCooldown <= 0) {
        s.zoneDamageCooldown = 1.6;
        const dmg = s.aftershockPhase === "active" ? 22 : 14;
        this._applyDamage(dmg, 15, "Too close to damaged structure! Stay clear of falling masonry!");
      }
    }

    // Downed power lines
    for (const pl of lv.powerLines || []) {
      const dist = Math.hypot(p.x - pl.x, p.y - pl.y);
      if (dist < pl.r + p.r && s.zoneDamageCooldown <= 0) {
        s.zoneDamageCooldown = 1.5;
        this._applyDamage(25, 20, "HIGH VOLTAGE! Stay far away from downed electrical wires!");
        // Knock player safely back out of electric arc
        const angle = Math.atan2(p.y - pl.y, p.x - pl.x);
        p.x = pl.x + Math.cos(angle) * (pl.r + p.r + 12);
        p.y = pl.y + Math.sin(angle) * (pl.r + p.r + 12);
      }
    }

    // Check Safe Assembly Point arrival
    if (lv.assemblyZone && this._circleRectCollide(p.x, p.y, p.r, lv.assemblyZone)) {
      const evacObj = lv.objectives.find((o) => o.id === "evac_decisions");
      if (evacObj && !evacObj.done) {
        if (s.zoneDamageCooldown <= 0) {
          s.zoneDamageCooldown = 2.0;
          this.callbacks.onToast("Complete all evacuation route & warden checkpoints before assembly!", "info");
        }
      } else {
        this._markObjective("reach_assembly", 1, true);
        this._finishLevel(true, "You navigated all hazards and reached the Designated Safe Assembly Point!");
      }
    }
  }

  _applyDamage(hpLoss, safetyLoss, msg) {
    const s = this.state;
    s.hazardHits += 1;
    s.health = Math.max(0, s.health - hpLoss);
    s.safety = Math.max(0, s.safety - safetyLoss);
    this.callbacks.onSfx("danger");
    this.callbacks.onToast(`${msg} (-${hpLoss} HP)`, "danger");
    if (s.health <= 0) {
      this._finishLevel(false, "Injured by earthquake hazards. Review safety guidelines and try again.");
    }
  }

  _updateShake(intensity) {
    this.state.shakeOffset.x = (Math.random() - 0.5) * intensity * 2;
    this.state.shakeOffset.y = (Math.random() - 0.5) * intensity * 2;
  }

  _incrementObjective(key) {
    const obj = this.level.objectives.find((o) => o.id === key);
    if (!obj) return;
    obj.count = Math.min(obj.target, obj.count + 1);
    obj.done = obj.count >= obj.target;
    // Update label counter if it ends with (x/y)
    obj.label = obj.label.replace(/\(\d+\/\d+\)/, `(${obj.count}/${obj.target})`);
  }

  _markObjective(key, countVal, done) {
    const obj = this.level.objectives.find((o) => o.id === key);
    if (!obj) return;
    obj.count = countVal;
    obj.done = done;
  }

  _checkLevelCompletion() {
    if (this.state.ended) return;
    const allDone = this.level.objectives.every((o) => o.done);
    if (allDone && (this.level.id === 1 || this.level.id === 3)) {
      const msg =
        this.level.id === 1
          ? "All household hazards identified and safe cover secured!"
          : "All citizens assisted safely, emergency services dispatched, and rescue route marked!";
      this._finishLevel(true, msg);
    }
  }

  _finishLevel(won, message) {
    if (this.state.ended) return;
    const s = this.state;
    const lv = this.level;
    s.ended = true;
    s.won = won;
    s.shakeOffset = { x: 0, y: 0 };

    // Calculate completion %
    let completionPct = 0;
    if (won) {
      completionPct = 100;
    } else {
      const totalTargets = lv.objectives.reduce((acc, o) => acc + o.target, 0);
      const doneTargets = lv.objectives.reduce((acc, o) => acc + Math.min(o.count, o.target), 0);
      completionPct = totalTargets > 0 ? Math.round((doneTargets / totalTargets) * 100) : 0;
    }

    // Score bonuses on win
    const safetyBonus = won ? Math.round(s.safety * 3 + s.health * 2) : 0;
    const timeBonus = won
      ? lv.timeLimit > 0
        ? lv.id === 2
          ? Math.round(s.health * 2)
          : Math.round(s.timeRemaining * 6)
        : Math.max(0, Math.round((lv.targetParTime - s.elapsed) * 4))
      : 0;

    const totalScore = s.score + safetyBonus + timeBonus;

    // Safety performance grade
    const avgSafety = (s.safety + s.health) / 2;
    let grade = "Needs Practice";
    if (won) {
      if (avgSafety >= 90 && s.hazardHits === 0) grade = "S — Exemplary";
      else if (avgSafety >= 75) grade = "A — Very Safe";
      else if (avgSafety >= 55) grade = "B — Safe";
      else grade = "C — Survived";
    }

    if (won) {
      this._spawnConfetti();
      this.callbacks.onSfx("victory");
    } else {
      this.callbacks.onSfx("fail");
    }

    this._emitHud();
    this.callbacks.onFinish({
      won,
      message,
      levelId: lv.id,
      decisionScore: s.score,
      safetyBonus,
      timeBonus,
      totalScore,
      completionPct,
      grade,
      takeaway: lv.takeaway
    });
  }

  _emitHud() {
    if (!this.state || !this.level) return;
    const s = this.state;
    const lv = this.level;

    const totalTargets = lv.objectives.reduce((acc, o) => acc + o.target, 0);
    const doneTargets = lv.objectives.reduce((acc, o) => acc + Math.min(o.count, o.target), 0);
    const completionPct = s.won ? 100 : totalTargets > 0 ? Math.round((doneTargets / totalTargets) * 100) : 0;

    this.callbacks.onHudUpdate({
      health: Math.round(s.health),
      safety: Math.round(s.safety),
      score: s.score,
      completionPct,
      elapsed: s.elapsed,
      timeRemaining: s.timeRemaining,
      timeLimit: lv.timeLimit,
      objectives: lv.objectives
    });
  }

  // ==================== RENDERING ====================
  _render() {
    if (!this.state || !this.level) return;
    const ctx = this.ctx;
    const s = this.state;
    const lv = this.level;

    ctx.clearRect(0, 0, this.viewWidth, this.viewHeight);
    ctx.save();
    ctx.translate(-s.camera.x + s.shakeOffset.x, -s.camera.y + s.shakeOffset.y);

    // Rooms / Floor
    for (const r of lv.rooms || []) {
      ctx.fillStyle = r.color;
      ctx.fillRect(r.x, r.y, r.w, r.h);

      // Subtle floor grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
      ctx.lineWidth = 1;
      for (let gx = r.x; gx < r.x + r.w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, r.y);
        ctx.lineTo(gx, r.y + r.h);
        ctx.stroke();
      }
      for (let gy = r.y; gy < r.y + r.h; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(r.x, gy);
        ctx.lineTo(r.x + r.w, gy);
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
      ctx.font = "700 13px Segoe UI, sans-serif";
      ctx.fillText(r.name, r.x + 16, r.y + 26);
    }

    // Roads (Levels 3 & 4)
    for (const road of lv.roads || []) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(road.x, road.y, road.w, road.h);
      ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 14]);
      if (road.w > road.h) {
        ctx.beginPath();
        ctx.moveTo(road.x, road.y + road.h / 2);
        ctx.lineTo(road.x + road.w, road.y + road.h / 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(road.x + road.w / 2, road.y);
        ctx.lineTo(road.x + road.w / 2, road.y + road.h);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Evacuation Signs (Level 4)
    for (const sign of lv.evacSigns || []) {
      ctx.fillStyle = "rgba(34, 197, 94, 0.16)";
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sign.x - 44, sign.y - 16, 114, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#86efac";
      ctx.font = "800 11px Segoe UI, sans-serif";
      ctx.fillText(sign.label, sign.x - 36, sign.y + 2);
    }

    // Safe Assembly Zone (Level 4)
    if (lv.assemblyZone) {
      const az = lv.assemblyZone;
      const pulse = 0.2 + 0.12 * Math.sin(s.elapsed * 4);
      ctx.fillStyle = `rgba(34, 197, 94, ${pulse})`;
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 3;
      ctx.fillRect(az.x, az.y, az.w, az.h);
      ctx.strokeRect(az.x, az.y, az.w, az.h);
      ctx.fillStyle = "#dcfce7";
      ctx.font = "800 14px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SAFE ASSEMBLY", az.x + az.w / 2, az.y + az.h / 2 - 8);
      ctx.fillText("POINT", az.x + az.w / 2, az.y + az.h / 2 + 12);
      ctx.textAlign = "left";
    }

    // Danger zones (Level 2 glass/cabinets)
    for (const dz of lv.dangerZones || []) {
      ctx.fillStyle = "rgba(239, 68, 68, 0.14)";
      ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.fillRect(dz.x, dz.y, dz.w, dz.h);
      ctx.strokeRect(dz.x, dz.y, dz.w, dz.h);
      ctx.setLineDash([]);
      ctx.fillStyle = "#fca5a5";
      ctx.font = "800 10px Segoe UI, sans-serif";
      ctx.fillText(dz.label, dz.x + 6, dz.y + dz.h - 10);
    }

    // Cover spots (Level 2 sturdy desks)
    for (const spot of lv.coverSpots || []) {
      const active = s.inCoverSpot && s.inCoverSpot.id === spot.id && s.player.crouching;
      ctx.fillStyle = active ? "rgba(34, 197, 94, 0.32)" : "rgba(34, 197, 94, 0.14)";
      ctx.strokeStyle = active ? "#4ade80" : "rgba(74, 222, 128, 0.7)";
      ctx.lineWidth = active ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(spot.x - 8, spot.y - 8, spot.w + 16, spot.h + 16, 10);
      ctx.fill();
      ctx.stroke();

      // Desk top
      ctx.fillStyle = "#7c4a2d";
      ctx.fillRect(spot.x, spot.y, spot.w, spot.h);
      ctx.strokeStyle = "#b47b56";
      ctx.lineWidth = 2;
      ctx.strokeRect(spot.x, spot.y, spot.w, spot.h);

      ctx.fillStyle = "#bbf7d0";
      ctx.font = "700 11px Segoe UI, sans-serif";
      ctx.fillText(spot.label, spot.x + 8, spot.y + 20);
    }

    // Unstable Buildings (Levels 3 & 4)
    for (const b of lv.unstableBuildings || []) {
      const pad = b.dangerPad || 24;
      ctx.fillStyle = "rgba(239, 68, 68, 0.14)";
      ctx.strokeStyle = "rgba(239, 68, 68, 0.75)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.fillRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
      ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
      ctx.setLineDash([]);

      // Building body with cracks
      ctx.fillStyle = "#2b1d24";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + 25, b.y + 10);
      ctx.lineTo(b.x + 65, b.y + 55);
      ctx.lineTo(b.x + 48, b.y + 95);
      ctx.moveTo(b.x + b.w - 30, b.y + 20);
      ctx.lineTo(b.x + b.w - 75, b.y + 75);
      ctx.stroke();

      ctx.fillStyle = "#fecaca";
      ctx.font = "800 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
      ctx.textAlign = "left";
    }

    // Debris Obstacles
    for (const d of lv.debrisObstacles || []) {
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.roundRect(d.x, d.y, d.w, d.h, 8);
      ctx.fill();
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#fed7aa";
      ctx.font = "700 10px Segoe UI, sans-serif";
      ctx.fillText(d.label, d.x + 6, d.y + d.h / 2 + 4);
    }

    // Downed Power Lines (Level 4)
    for (const pl of lv.powerLines || []) {
      const pulse = 0.2 + 0.15 * Math.sin(s.elapsed * 9);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Animated electric spark arcs
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = s.elapsed * 6 + k * 1.25;
        ctx.moveTo(pl.x, pl.y);
        ctx.lineTo(
          pl.x + Math.cos(a) * (pl.r * 0.72),
          pl.y + Math.sin(a) * (pl.r * 0.72)
        );
      }
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = "800 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(pl.label, pl.x, pl.y - pl.r - 6);
      ctx.textAlign = "left";
    }

    // Furniture
    for (const f of lv.furniture || []) {
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.roundRect(f.x, f.y, f.w, f.h, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 10px Segoe UI, sans-serif";
      ctx.fillText(f.label, f.x + 6, f.y + 16);
    }

    // Emergency Responders (Level 3)
    for (const r of lv.responders || []) {
      ctx.fillStyle = r.type === "ambulance" ? "#f8fafc" : "#b91c1c";
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Flashing beacon
      const flash = Math.floor(s.elapsed * 6) % 2 === 0;
      ctx.fillStyle = flash ? "#ef4444" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(r.x + r.w - 14, r.y + 10, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = r.type === "ambulance" ? "#0f172a" : "#ffffff";
      ctx.font = "800 10px Segoe UI, sans-serif";
      ctx.fillText(r.label, r.x + 8, r.y + 27);
    }

    // Walls
    for (const w of lv.walls || []) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    // Interactive Objects
    for (const obj of lv.interactives || []) {
      this._renderInteractive(ctx, obj);
    }

    // Falling Hazards (Level 2)
    for (const h of s.fallingHazards || []) {
      const ratio = 1 - h.timer / h.maxTimer;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.15 + ratio * 0.35})`;
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shrinking impact ring
      ctx.beginPath();
      ctx.arc(h.x, h.y, Math.max(4, h.r * (1 - ratio)), 0, Math.PI * 2);
      ctx.strokeStyle = "#fbbf24";
      ctx.stroke();
    }

    // Click-to-move destination indicator
    if (this.clickTarget) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.clickTarget.x, this.clickTarget.y, 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player
    this._renderPlayer(ctx);

    // Dust particles
    ctx.fillStyle = "rgba(226, 232, 240, 0.25)";
    for (const d of s.dustParticles) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Screen-space overlays
    if (lv.id === 4) {
      this._renderMinimap(ctx);
      if (s.aftershockPhase !== "none") {
        ctx.fillStyle = s.aftershockPhase === "warning" ? "rgba(251, 191, 36, 0.2)" : "rgba(239, 68, 68, 0.22)";
        ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
        ctx.fillStyle = "#fef08a";
        ctx.font = "900 16px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          s.aftershockPhase === "warning"
            ? "⚠ AFTERSHOCK INCOMING — STAY CLEAR OF BUILDINGS & WIRES ⚠"
            : "⚠ AFTERSHOCK ACTIVE — HOLD STEADY IN OPEN ZONE (C) ⚠",
          this.viewWidth / 2,
          56
        );
        ctx.textAlign = "left";
      }
    }

    // Victory confetti
    if (s.ended && s.won) {
      for (const c of s.confetti) {
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
      }
    }
  }

  _renderInteractive(ctx, obj) {
    const done = this.state.completedInteractiveIds.has(obj.id);
    const isNear = this.state.nearestInteractive && this.state.nearestInteractive.id === obj.id;
    const pulse = 0.5 + 0.5 * Math.sin(this.state.elapsed * 5);

    // Glow halo
    ctx.save();
    if (!done) {
      ctx.strokeStyle = isNear ? "#ff853d" : `rgba(56, 189, 248, ${0.4 + 0.4 * pulse})`;
      ctx.lineWidth = isNear ? 3.5 : 2;
      ctx.beginPath();
      ctx.roundRect(obj.x - 5, obj.y - 5, obj.w + 10, obj.h + 10, 9);
      ctx.stroke();
    } else {
      ctx.strokeStyle = obj.type === "hazard" ? "rgba(239, 68, 68, 0.65)" : "rgba(34, 197, 94, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obj.x - 3, obj.y - 3, obj.w + 6, obj.h + 6, 8);
      ctx.stroke();
    }

    // Object shape fill
    const fillMap = {
      window: "#0ea5e9",
      mirror: "#7dd3fc",
      cupboard: "#78350f",
      stove: "#475569",
      elevator: "#64748b",
      tv: "#1e293b",
      table: "#92400e",
      victim_injured: "#ef4444",
      victim_stranded: "#f59e0b",
      victim_call: "#dc2626",
      radio: "#0284c7",
      beacon: done ? "#22c55e" : "#f97316",
      signpost: "#16a34a",
      gas: "#eab308",
      warden: "#2563eb"
    };

    ctx.fillStyle = fillMap[obj.shape] || "#475569";
    ctx.beginPath();
    ctx.roundRect(obj.x, obj.y, obj.w, obj.h, 6);
    ctx.fill();

    // Label tag
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    const cx = obj.x + obj.w / 2;
    const cy = obj.y - 9;
    ctx.fillText(done ? `✓ ${obj.title}` : obj.title, cx, Math.max(14, cy));
    ctx.restore();
  }

  _renderPlayer(ctx) {
    const p = this.state.player;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Protective shield ring when crouching
    if (p.crouching) {
      ctx.fillStyle = "rgba(34, 197, 94, 0.22)";
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Body / emergency vest
    ctx.fillStyle = "#ff6b1a";
    ctx.beginPath();
    ctx.arc(0, 0, p.crouching ? p.r * 0.85 : p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Helmet / visor direction
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(Math.cos(p.facing) * 5, Math.sin(p.facing) * 5, 6, 0, Math.PI * 2);
    ctx.fill();

    if (p.crouching) {
      ctx.fillStyle = "#bbf7d0";
      ctx.font = "800 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("COVER", 0, -p.r - 12);
    }
    ctx.restore();
  }

  _renderMinimap(ctx) {
    const lv = this.level;
    const mw = 170;
    const mh = 110;
    const mx = 14;
    const my = 14;
    const sx = mw / lv.worldWidth;
    const sy = mh / lv.worldHeight;

    ctx.save();
    ctx.fillStyle = "rgba(6, 13, 27, 0.86)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    // Roads
    ctx.fillStyle = "#334155";
    for (const r of lv.roads || []) {
      ctx.fillRect(mx + r.x * sx, my + r.y * sy, r.w * sx, r.h * sy);
    }

    // Power lines
    ctx.fillStyle = "#ef4444";
    for (const pl of lv.powerLines || []) {
      ctx.beginPath();
      ctx.arc(mx + pl.x * sx, my + pl.y * sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Assembly zone
    if (lv.assemblyZone) {
      const az = lv.assemblyZone;
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(mx + az.x * sx, my + az.y * sy, az.w * sx, az.h * sy);
    }

    // Player dot
    ctx.fillStyle = "#ff853d";
    ctx.beginPath();
    ctx.arc(mx + this.state.player.x * sx, my + this.state.player.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ==================== HELPERS ====================
  _createDust(count) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: Math.random() * this.level.worldWidth,
        y: Math.random() * this.level.worldHeight,
        vx: (Math.random() - 0.5) * 14,
        vy: 8 + Math.random() * 14,
        r: 1 + Math.random() * 2
      });
    }
    return arr;
  }

  _spawnConfetti() {
    const colors = ["#ff6b1a", "#22c55e", "#38bdf8", "#fbbf24", "#f43f5e"];
    for (let i = 0; i < 85; i++) {
      this.state.confetti.push({
        x: Math.random() * this.viewWidth,
        y: -20 - Math.random() * 200,
        vx: (Math.random() - 0.5) * 110,
        vy: 90 + Math.random() * 140,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length]
      });
    }
  }

  _updateConfetti(dt) {
    for (const c of this.state.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.y > this.viewHeight) {
        c.y = -10;
        c.x = Math.random() * this.viewWidth;
      }
    }
  }

  _clientToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.viewWidth / rect.width;
    const scaleY = this.viewHeight / rect.height;
    return {
      x: (clientX - rect.left) * scaleX + this.state.camera.x,
      y: (clientY - rect.top) * scaleY + this.state.camera.y
    };
  }

  _findInteractiveAt(wx, wy, pad) {
    for (const obj of this.level.interactives || []) {
      if (this._pointInRect(wx, wy, obj, pad)) return obj;
    }
    return null;
  }

  _pointInRect(px, py, r, pad = 0) {
    return px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
  }

  _distToRectCenter(px, py, r) {
    return Math.hypot(px - (r.x + r.w / 2), py - (r.y + r.h / 2));
  }

  _circleRectCollide(cx, cy, cr, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }
}

window.EarthquakeGameEngine = EarthquakeGameEngine;
