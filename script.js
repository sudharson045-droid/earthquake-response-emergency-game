/**
 * script.js
 * Coordinates SoundManager (Web Audio API SFX + music), ProgressStore (localStorage),
 * animated main-menu emergency background, UI screens, HUD, modals, and inputs.
 */

(function () {
  "use strict";

  const STORAGE_KEY = "earthquake_response_save_v1";

  /* ==================== PROGRESS STORE (localStorage) ==================== */
  const ProgressStore = {
    load() {
      const defaults = {
        unlockedLevel: 1,
        completedLevels: {},
        soundEnabled: true,
        musicEnabled: true
      };
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Math.min(4, Number(parsed.unlockedLevel) || 1)),
          completedLevels: parsed.completedLevels && typeof parsed.completedLevels === "object" ? parsed.completedLevels : {},
          soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
          musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : true
        };
      } catch (_err) {
        return defaults;
      }
    },

    save(data) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (_err) {
        // Ignore storage quota errors cleanly
      }
    },

    reset() {
      const fresh = {
        unlockedLevel: 1,
        completedLevels: {},
        soundEnabled: true,
        musicEnabled: true
      };
      this.save(fresh);
      return fresh;
    }
  };

  /* ==================== SOUND & MUSIC ENGINE (Web Audio API) ==================== */
  class SoundManager {
    constructor(soundEnabled, musicEnabled) {
      this.soundEnabled = soundEnabled;
      this.musicEnabled = musicEnabled;
      this.ctx = null;
      this.musicInterval = null;
      this.musicStep = 0;
    }

    _ensureCtx() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      this._ensureCtx();
      if (this.soundEnabled && this.musicEnabled && !this.musicInterval) {
        this.startMusic();
      }
    }

    setSoundEnabled(val) {
      this.soundEnabled = val;
      if (!val) {
        this.stopMusic();
      } else if (this.musicEnabled) {
        this.startMusic();
      }
    }

    setMusicEnabled(val) {
      this.musicEnabled = val;
      if (!val || !this.soundEnabled) {
        this.stopMusic();
      } else {
        this.startMusic();
      }
    }

    play(kind) {
      if (!this.soundEnabled) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;

      const now = ctx.currentTime;
      const tone = (freq, dur, type = "sine", gainVal = 0.12, startOffset = 0, endFreq = null) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + startOffset + dur);
        }
        gain.gain.setValueAtTime(gainVal, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur);
      };

      switch (kind) {
        case "click":
          tone(520, 0.06, "triangle", 0.08);
          break;
        case "prompt":
          tone(660, 0.08, "sine", 0.09, 0);
          tone(880, 0.1, "sine", 0.09, 0.07);
          break;
        case "safe":
          tone(523.25, 0.11, "triangle", 0.11, 0);
          tone(659.25, 0.12, "triangle", 0.11, 0.08);
          tone(783.99, 0.18, "triangle", 0.12, 0.16);
          break;
        case "danger":
          tone(190, 0.16, "sawtooth", 0.11, 0, 130);
          tone(150, 0.2, "sawtooth", 0.11, 0.14, 95);
          break;
        case "alert":
          tone(740, 0.16, "square", 0.08, 0);
          tone(560, 0.16, "square", 0.08, 0.18);
          tone(740, 0.18, "square", 0.08, 0.36);
          break;
        case "rumble":
          tone(72, 0.55, "sawtooth", 0.12, 0, 48);
          break;
        case "victory":
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            tone(f, 0.22, "triangle", 0.12, idx * 0.1);
          });
          break;
        case "fail":
          tone(340, 0.18, "sawtooth", 0.1, 0, 260);
          tone(240, 0.28, "sawtooth", 0.1, 0.18, 140);
          break;
        default:
          break;
      }
    }

    startMusic() {
      if (!this.soundEnabled || !this.musicEnabled || this.musicInterval) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;

      const notes = [196, 220, 261.63, 220, 174.61, 196, 246.94, 196];
      this.musicInterval = setInterval(() => {
        if (!this.soundEnabled || !this.musicEnabled || !this.ctx) return;
        if (this.ctx.state !== "running") return;
        const now = this.ctx.currentTime;
        const freq = notes[this.musicStep % notes.length];
        this.musicStep += 1;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.025, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.55);
      }, 620);
    }

    stopMusic() {
      if (this.musicInterval) {
        clearInterval(this.musicInterval);
        this.musicInterval = null;
      }
    }
  }

  /* ==================== MENU ANIMATED EMERGENCY BACKGROUND ==================== */
  class MenuBackgroundAnimator {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.time = 0;
      this.active = true;
      this.vehicles = [
        { x: 80, speed: 68, type: "ambulance", laneY: 0.79 },
        { x: 640, speed: -54, type: "firetruck", laneY: 0.85 }
      ];
      this.buildings = this._generateBuildings();
      this._resize();
      window.addEventListener("resize", () => this._resize());
      this._loop();
    }

    _resize() {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }

    _generateBuildings() {
      const arr = [];
      for (let i = 0; i < 16; i++) {
        arr.push({
          xRatio: i / 15,
          w: 58 + (i % 4) * 24,
          h: 120 + ((i * 53) % 180),
          damaged: i % 5 === 2,
          phase: i * 0.7
        });
      }
      return arr;
    }

    _loop() {
      if (this.active) {
        this.time += 0.016;
        this._draw();
      }
      requestAnimationFrame(() => this._loop());
    }

    _draw() {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#050c1a");
      grad.addColorStop(0.65, "#0d1b36");
      grad.addColorStop(1, "#162442");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle seismic pulse wave in sky/horizon
      ctx.strokeStyle = "rgba(255, 107, 26, 0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const waveY = h * 0.56;
      for (let x = 0; x <= w; x += 10) {
        const amp = Math.sin(x * 0.015 - this.time * 2.5) * 10 * (0.4 + 0.6 * Math.sin(x * 0.004));
        const y = waveY + amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const roadTop = h * 0.74;

      // City buildings with gentle tremor sway
      for (const b of this.buildings) {
        const sway = Math.sin(this.time * 5 + b.phase) * 1.4;
        const bx = b.xRatio * w + sway;
        const by = roadTop - b.h;
        ctx.fillStyle = b.damaged ? "#1f2437" : "#111f3b";
        ctx.fillRect(bx, by, b.w, b.h);
        ctx.strokeStyle = b.damaged ? "rgba(239, 68, 68, 0.35)" : "rgba(56, 189, 248, 0.16)";
        ctx.strokeRect(bx, by, b.w, b.h);

        // Windows
        for (let wy = by + 16; wy < roadTop - 22; wy += 24) {
          for (let wx = bx + 10; wx < bx + b.w - 14; wx += 18) {
            const lit = (Math.floor(wx + wy) % 3) !== 0;
            ctx.fillStyle = lit ? "rgba(251, 191, 36, 0.25)" : "rgba(15, 23, 42, 0.6)";
            ctx.fillRect(wx, wy, 9, 12);
          }
        }
      }

      // Road
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, roadTop, w, h - roadTop);
      ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
      ctx.setLineDash([28, 22]);
      ctx.beginPath();
      ctx.moveTo(0, roadTop + (h - roadTop) * 0.45);
      ctx.lineTo(w, roadTop + (h - roadTop) * 0.45);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rescue workers standing near roadside beacons
      [0.24, 0.72].forEach((rx) => {
        const px = w * rx;
        const py = roadTop - 12;
        ctx.fillStyle = "#ff6b1a";
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(px, py - 8, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Moving Emergency Vehicles with flashing lights
      for (const v of this.vehicles) {
        v.x += v.speed * 0.016;
        if (v.x > w + 90) v.x = -90;
        if (v.x < -90) v.x = w + 90;
        const vy = h * v.laneY;
        ctx.fillStyle = v.type === "ambulance" ? "#e2e8f0" : "#dc2626";
        ctx.beginPath();
        ctx.roundRect(v.x, vy, 66, 26, 5);
        ctx.fill();

        const flashRed = Math.floor(this.time * 8) % 2 === 0;
        ctx.fillStyle = flashRed ? "#ef4444" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(v.x + 33, vy + 4, 5, 0, Math.PI * 2);
        ctx.fill();

        // Glow
        ctx.fillStyle = flashRed ? "rgba(239, 68, 68, 0.18)" : "rgba(56, 189, 248, 0.18)";
        ctx.beginPath();
        ctx.arc(v.x + 33, vy + 4, 24, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /* ==================== APP CONTROLLER ==================== */
  class AppController {
    constructor() {
      this.saveData = ProgressStore.load();
      this.sound = new SoundManager(this.saveData.soundEnabled, this.saveData.musicEnabled);
      this.currentLevelId = 1;
      this.toastTimer = null;

      this.screens = {
        menu: document.getElementById("screen-menu"),
        levels: document.getElementById("screen-levels"),
        howto: document.getElementById("screen-howto"),
        safety: document.getElementById("screen-safety"),
        game: document.getElementById("screen-game")
      };

      this.modals = {
        decision: document.getElementById("modal-decision"),
        pause: document.getElementById("modal-pause"),
        result: document.getElementById("modal-result")
      };

      this.bgAnimator = new MenuBackgroundAnimator(document.getElementById("menu-bg-canvas"));
      this.engine = new EarthquakeGameEngine(document.getElementById("game-canvas"), {
        onHudUpdate: (hud) => this.updateHud(hud),
        onToast: (msg, type) => this.showToast(msg, type),
        onPrompt: (text) => this.updatePrompt(text),
        onDecision: (decision, doneCb) => this.openDecisionModal(decision, doneCb),
        onFinish: (result) => this.openResultModal(result),
        onSfx: (kind) => this.sound.play(kind)
      });

      this._bindEvents();
      this._syncAudioButtons();
      this._refreshMenuStats();
      this.renderLevelCards();
    }

    _bindEvents() {
      const unlockAudio = () => this.sound.unlock();
      window.addEventListener("pointerdown", unlockAudio, { once: true });
      window.addEventListener("keydown", unlockAudio, { once: true });

      // Menu buttons
      document.getElementById("btn-start-game").addEventListener("click", () => {
        this.sound.play("click");
        this.startLevel(this.saveData.unlockedLevel);
      });

      document.getElementById("btn-level-select").addEventListener("click", () => {
        this.sound.play("click");
        this.renderLevelCards();
        this.showScreen("levels");
      });

      document.getElementById("btn-how-to-play").addEventListener("click", () => {
        this.sound.play("click");
        this.showScreen("howto");
      });

      document.getElementById("btn-safety-info").addEventListener("click", () => {
        this.sound.play("click");
        this.showScreen("safety");
      });

      document.getElementById("btn-howto-start").addEventListener("click", () => {
        this.sound.play("click");
        this.startLevel(this.saveData.unlockedLevel);
      });

      document.getElementById("btn-safety-start").addEventListener("click", () => {
        this.sound.play("click");
        this.startLevel(this.saveData.unlockedLevel);
      });

      document.querySelectorAll(".back-to-menu").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.sound.play("click");
          this.showScreen("menu");
        });
      });

      document.getElementById("btn-reset-progress").addEventListener("click", () => {
        if (window.confirm("Reset all saved level progress and best scores?")) {
          this.saveData = ProgressStore.reset();
          this.sound.setSoundEnabled(this.saveData.soundEnabled);
          this.sound.setMusicEnabled(this.saveData.musicEnabled);
          this._syncAudioButtons();
          this._refreshMenuStats();
          this.renderLevelCards();
        }
      });

      // Audio toggles
      const toggleSound = () => {
        this.saveData.soundEnabled = !this.saveData.soundEnabled;
        this.sound.setSoundEnabled(this.saveData.soundEnabled);
        ProgressStore.save(this.saveData);
        this._syncAudioButtons();
        if (this.saveData.soundEnabled) this.sound.play("click");
      };

      const toggleMusic = () => {
        this.saveData.musicEnabled = !this.saveData.musicEnabled;
        this.sound.setMusicEnabled(this.saveData.musicEnabled);
        ProgressStore.save(this.saveData);
        this._syncAudioButtons();
        this.sound.play("click");
      };

      document.getElementById("btn-menu-sound").addEventListener("click", toggleSound);
      document.getElementById("btn-hud-sound").addEventListener("click", toggleSound);
      document.getElementById("btn-menu-music").addEventListener("click", toggleMusic);
      document.getElementById("btn-hud-music").addEventListener("click", toggleMusic);

      // HUD controls
      document.getElementById("btn-hud-menu").addEventListener("click", () => {
        this.sound.play("click");
        this.exitToScreen("menu");
      });

      document.getElementById("btn-hud-restart").addEventListener("click", () => {
        this.sound.play("click");
        this.startLevel(this.currentLevelId);
      });

      document.getElementById("btn-hud-pause").addEventListener("click", () => {
        this.sound.play("click");
        this.togglePause();
      });

      document.getElementById("btn-toggle-mission").addEventListener("click", () => {
        const body = document.getElementById("mission-panel-body");
        const btn = document.getElementById("btn-toggle-mission");
        const collapsed = body.classList.toggle("hidden");
        btn.textContent = collapsed ? "+" : "−";
      });

      // Pause Modal buttons
      document.getElementById("btn-pause-resume").addEventListener("click", () => {
        this.sound.play("click");
        this.togglePause(false);
      });

      document.getElementById("btn-pause-restart").addEventListener("click", () => {
        this.sound.play("click");
        this.modals.pause.classList.add("hidden");
        this.startLevel(this.currentLevelId);
      });

      document.getElementById("btn-pause-levels").addEventListener("click", () => {
        this.sound.play("click");
        this.exitToScreen("levels");
      });

      document.getElementById("btn-pause-menu").addEventListener("click", () => {
        this.sound.play("click");
        this.exitToScreen("menu");
      });

      // Result Modal buttons
      document.getElementById("btn-res-next").addEventListener("click", () => {
        this.sound.play("click");
        this.modals.result.classList.add("hidden");
        if (this.currentLevelId < window.LEVELS.length) {
          this.startLevel(this.currentLevelId + 1);
        } else {
          this.exitToScreen("levels");
        }
      });

      document.getElementById("btn-res-replay").addEventListener("click", () => {
        this.sound.play("click");
        this.modals.result.classList.add("hidden");
        this.startLevel(this.currentLevelId);
      });

      document.getElementById("btn-res-levels").addEventListener("click", () => {
        this.sound.play("click");
        this.exitToScreen("levels");
      });

      document.getElementById("btn-res-menu").addEventListener("click", () => {
        this.sound.play("click");
        this.exitToScreen("menu");
      });

      // Canvas mouse controls
      const canvas = document.getElementById("game-canvas");
      canvas.addEventListener("mousemove", (e) => this.engine.handlePointerMove(e.clientX, e.clientY));
      canvas.addEventListener("click", (e) => this.engine.handlePointerClick(e.clientX, e.clientY));

      // Keyboard controls
      window.addEventListener("keydown", (e) => {
        if (!this.screens.game.classList.contains("active")) return;
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === "KeyP" || e.code === "Escape") {
          if (this.modals.decision.classList.contains("hidden") && this.modals.result.classList.contains("hidden")) {
            this.togglePause();
          }
          return;
        }
        if (e.code === "KeyR") {
          if (this.modals.decision.classList.contains("hidden")) {
            this.modals.pause.classList.add("hidden");
            this.modals.result.classList.add("hidden");
            this.startLevel(this.currentLevelId);
          }
          return;
        }
        this.engine.handleKeyDown(e.code);
      });

      window.addEventListener("keyup", (e) => {
        this.engine.handleKeyUp(e.code);
      });

      // Mobile / Touch D-pad & action buttons
      const dirMap = {
        up: [0, -1],
        down: [0, 1],
        left: [-1, 0],
        right: [1, 0]
      };
      document.querySelectorAll(".dpad-btn").forEach((btn) => {
        const [dx, dy] = dirMap[btn.dataset.dir];
        const startMove = (e) => {
          e.preventDefault();
          this.engine.setTouchDirection(dx, dy);
        };
        const stopMove = (e) => {
          e.preventDefault();
          this.engine.setTouchDirection(0, 0);
        };
        btn.addEventListener("pointerdown", startMove);
        btn.addEventListener("pointerup", stopMove);
        btn.addEventListener("pointerleave", stopMove);
        btn.addEventListener("pointercancel", stopMove);
      });

      document.getElementById("btn-touch-interact").addEventListener("click", () => {
        this.engine.triggerInteract();
      });

      document.getElementById("btn-touch-cover").addEventListener("click", () => {
        this.engine.toggleCover();
      });
    }

    showScreen(name) {
      Object.values(this.screens).forEach((el) => el.classList.remove("active"));
      this.screens[name].classList.add("active");
      this.bgAnimator.active = name !== "game";
      if (name === "menu") this._refreshMenuStats();
      if (name === "levels") this.renderLevelCards();
    }

    exitToScreen(screenName) {
      this.engine.stop();
      Object.values(this.modals).forEach((m) => m.classList.add("hidden"));
      this.showScreen(screenName);
    }

    startLevel(levelId) {
      const def = window.LEVELS.find((l) => l.id === levelId) || window.LEVELS[0];
      this.currentLevelId = def.id;
      Object.values(this.modals).forEach((m) => m.classList.add("hidden"));
      this.showScreen("game");

      document.getElementById("hud-level-badge").textContent = `LEVEL ${def.number}`;
      document.getElementById("hud-level-title").textContent = def.title;
      document.getElementById("mission-brief").textContent = def.brief;
      document.getElementById("mission-panel-body").classList.remove("hidden");
      document.getElementById("btn-toggle-mission").textContent = "−";

      const best = this.saveData.completedLevels[def.id]?.bestScore || 0;
      document.getElementById("hud-best-val").textContent = String(best);

      this.engine.startLevel(def);
      this.showToast(`Level ${def.number}: ${def.title} — Mission Started!`, "info");
    }

    togglePause(forceState = null) {
      if (!this.engine.state || this.engine.state.ended) return;
      const nextPaused = forceState !== null ? forceState : !this.engine.state.paused;
      this.engine.setPaused(nextPaused);
      this.modals.pause.classList.toggle("hidden", !nextPaused);
    }

    renderLevelCards() {
      const grid = document.getElementById("levels-grid");
      grid.innerHTML = "";

      window.LEVELS.forEach((lv) => {
        const unlocked = lv.id <= this.saveData.unlockedLevel;
        const record = this.saveData.completedLevels[lv.id];
        const completed = Boolean(record && record.completed);

        const card = document.createElement("article");
        card.className = `card level-card ${unlocked ? "" : "locked"} ${completed ? "completed" : ""}`;
        card.innerHTML = `
          <div class="level-top">
            <span class="level-num">LEVEL ${lv.number}</span>
            <span class="badge ${lv.badgeClass}">${lv.difficulty}</span>
          </div>
          <h3 class="level-title">${lv.title}</h3>
          <p class="level-desc">${lv.brief}</p>
          <div class="level-meta">
            <div><span>Best Score</span><strong>${record ? record.bestScore : 0}</strong></div>
            <div><span>Completion</span><strong>${record ? record.bestCompletion : 0}%</strong></div>
            <div><span>Safety Grade</span><strong>${record ? record.grade.split(" ")[0] : "—"}</strong></div>
          </div>
          <div class="level-card-footer">
            <span class="status-pill ${completed ? "status-done" : unlocked ? "status-open" : "status-locked"}">
              ${completed ? "✓ Completed" : unlocked ? "Unlocked" : "🔒 Locked"}
            </span>
            <button class="btn ${unlocked ? "btn-primary" : "btn-outline"} btn-sm" ${unlocked ? "" : "disabled"}>
              ${completed ? "Replay Level" : unlocked ? "Play Mission" : "Locked"}
            </button>
          </div>
        `;

        if (unlocked) {
          card.querySelector("button").addEventListener("click", () => {
            this.sound.play("click");
            this.startLevel(lv.id);
          });
        }
        grid.appendChild(card);
      });
    }

    _refreshMenuStats() {
      const completedCount = Object.values(this.saveData.completedLevels).filter((r) => r.completed).length;
      const totalBest = Object.values(this.saveData.completedLevels).reduce((sum, r) => sum + (r.bestScore || 0), 0);
      document.getElementById("menu-cleared-count").textContent = `${completedCount} / ${window.LEVELS.length}`;
      document.getElementById("menu-total-score").textContent = String(totalBest);
      document.getElementById("menu-next-level").textContent = `Level ${this.saveData.unlockedLevel}`;
    }

    _syncAudioButtons() {
      const sOn = this.saveData.soundEnabled;
      const mOn = this.saveData.musicEnabled && sOn;

      document.getElementById("menu-sound-label").textContent = `Sound: ${sOn ? "ON" : "OFF"}`;
      document.getElementById("menu-sound-icon").innerHTML = sOn ? "&#128266;" : "&#128263;";
      document.getElementById("btn-menu-sound").setAttribute("aria-pressed", String(sOn));

      document.getElementById("menu-music-label").textContent = `Music: ${mOn ? "ON" : "OFF"}`;
      document.getElementById("btn-menu-music").setAttribute("aria-pressed", String(mOn));

      const hudSound = document.getElementById("btn-hud-sound");
      hudSound.innerHTML = sOn ? "&#128266;" : "&#128263;";
      hudSound.classList.toggle("muted", !sOn);

      const hudMusic = document.getElementById("btn-hud-music");
      hudMusic.classList.toggle("muted", !mOn);
    }

    updateHud(hud) {
      document.getElementById("hud-health-bar").style.width = `${hud.health}%`;
      document.getElementById("hud-health-val").textContent = `${hud.health}%`;
      document.getElementById("hud-safety-bar").style.width = `${hud.safety}%`;
      document.getElementById("hud-safety-val").textContent = `${hud.safety}%`;
      document.getElementById("hud-progress-bar").style.width = `${hud.completionPct}%`;
      document.getElementById("hud-progress-val").textContent = `${hud.completionPct}%`;
      document.getElementById("hud-score-val").textContent = String(hud.score);

      const timerLabel = document.getElementById("hud-timer-label");
      const timerVal = document.getElementById("hud-timer-val");
      const secs = hud.timeLimit > 0 ? Math.ceil(hud.timeRemaining) : Math.floor(hud.elapsed);
      timerLabel.textContent = hud.timeLimit > 0 ? "Countdown" : "Elapsed";
      timerVal.textContent = this._formatTime(secs);

      const list = document.getElementById("objectives-list");
      list.innerHTML = "";
      for (const obj of hud.objectives) {
        const li = document.createElement("li");
        if (obj.done) li.className = "done";
        li.innerHTML = `<span class="obj-check">${obj.done ? "✓" : "•"}</span><span>${obj.label}</span>`;
        list.appendChild(li);
      }
    }

    updatePrompt(text) {
      const box = document.getElementById("interact-prompt");
      if (!text) {
        box.classList.add("hidden");
      } else {
        document.getElementById("interact-prompt-text").textContent = text;
        box.classList.remove("hidden");
      }
    }

    showToast(msg, type = "info") {
      const toast = document.getElementById("feedback-toast");
      toast.textContent = msg;
      toast.className = `feedback-toast ${type}`;
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        toast.classList.add("hidden");
      }, 3400);
    }

    openDecisionModal(decision, onComplete) {
      const modal = this.modals.decision;
      document.getElementById("decision-category").textContent = decision.category;
      document.getElementById("decision-title").textContent = decision.title;
      document.getElementById("decision-prompt").textContent = decision.prompt;

      const optionsBox = document.getElementById("decision-options");
      const feedbackBox = document.getElementById("decision-feedback");
      const continueRow = document.getElementById("decision-continue-row");
      const continueBtn = document.getElementById("btn-decision-continue");

      optionsBox.innerHTML = "";
      feedbackBox.className = "decision-feedback hidden";
      continueRow.classList.add("hidden");

      let chosenCorrect = false;

      decision.options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.className = "option-btn";
        btn.textContent = opt.text;
        btn.addEventListener("click", () => {
          chosenCorrect = opt.correct;
          optionsBox.querySelectorAll("button").forEach((b) => {
            b.disabled = true;
          });
          btn.classList.add(opt.correct ? "correct" : "wrong");
          feedbackBox.textContent = opt.feedback;
          feedbackBox.className = `decision-feedback ${opt.correct ? "success" : "danger"}`;
          continueRow.classList.remove("hidden");
          this.sound.play(opt.correct ? "safe" : "danger");
        });
        optionsBox.appendChild(btn);
      });

      continueBtn.onclick = () => {
        this.sound.play("click");
        modal.classList.add("hidden");
        onComplete(chosenCorrect);
      };

      modal.classList.remove("hidden");
    }

    openResultModal(result) {
      const prev = this.saveData.completedLevels[result.levelId] || {
        completed: false,
        bestScore: 0,
        bestCompletion: 0,
        grade: "—"
      };

      const bestScore = Math.max(prev.bestScore, result.totalScore);
      const bestCompletion = Math.max(prev.bestCompletion, result.completionPct);

      if (result.won) {
        this.saveData.completedLevels[result.levelId] = {
          completed: true,
          bestScore,
          bestCompletion: 100,
          grade: result.totalScore >= prev.bestScore ? result.grade : prev.grade
        };
        if (result.levelId >= this.saveData.unlockedLevel && result.levelId < window.LEVELS.length) {
          this.saveData.unlockedLevel = result.levelId + 1;
        }
      } else {
        this.saveData.completedLevels[result.levelId] = {
          completed: prev.completed,
          bestScore,
          bestCompletion,
          grade: prev.completed ? prev.grade : result.grade
        };
      }
      ProgressStore.save(this.saveData);
      this._refreshMenuStats();

      const badge = document.getElementById("result-badge");
      badge.textContent = result.won ? "MISSION ACCOMPLISHED" : "MISSION FAILED";
      badge.className = `result-badge ${result.won ? "win" : "fail"}`;

      document.getElementById("result-title").textContent = result.won
        ? result.levelId === 4
          ? "All Emergency Missions Completed!"
          : `Level ${result.levelId} Cleared!`
        : `Level ${result.levelId} Unsuccessful`;

      document.getElementById("result-subtitle").textContent = result.message;
      document.getElementById("res-score").textContent = String(result.totalScore);
      document.getElementById("res-best").textContent = String(bestScore);
      document.getElementById("res-completion").textContent = `${result.completionPct}%`;
      document.getElementById("res-safety").textContent = result.grade;

      document.getElementById("result-breakdown").innerHTML = `
        <strong>Score Breakdown:</strong> Decisions & Actions: <strong>${result.decisionScore}</strong> &bull;
        Safety & Health Bonus: <strong>+${result.safetyBonus}</strong> &bull;
        Time Bonus: <strong>+${result.timeBonus}</strong>
      `;
      document.getElementById("result-takeaway").innerHTML = `<strong>Key Safety Takeaway:</strong> ${result.takeaway}`;

      const nextBtn = document.getElementById("btn-res-next");
      if (result.won && result.levelId < window.LEVELS.length) {
        nextBtn.classList.remove("hidden");
        nextBtn.textContent = `Next: Level ${result.levelId + 1} ▶`;
      } else {
        nextBtn.classList.add("hidden");
      }

      this.modals.result.classList.remove("hidden");
    }

    _formatTime(totalSec) {
      const m = Math.floor(totalSec / 60);
      const s = Math.floor(totalSec % 60);
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.appController = new AppController();
  });
})();
