const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const badgeLevelEl = document.getElementById("badge-level");
const levelTitleEl = document.getElementById("level-title");
const survivorCountEl = document.getElementById("survivor-count");
const timerValueEl = document.getElementById("timer-value");
const scoreValueEl = document.getElementById("score-value");
const healthFillEl = document.getElementById("health-fill");
const safetyBannerEl = document.getElementById("safety-banner");
const levelCompleteTagEl = document.getElementById("level-complete-tag");
const levelCompleteDescEl = document.getElementById("level-complete-desc");
const level1StatsEl = document.getElementById("level1-stats");
const winStatsEl = document.getElementById("win-stats");
const gameoverTitleEl = document.getElementById("gameover-title");
const gameoverDescEl = document.getElementById("gameover-desc");

const overlayStart = document.getElementById("overlay-start");
const overlayInstructions = document.getElementById("overlay-instructions");
const overlayPause = document.getElementById("overlay-pause");
const overlayLevelComplete = document.getElementById("overlay-level-complete");
const overlayWin = document.getElementById("overlay-win");
const overlayGameOver = document.getElementById("overlay-gameover");

const btnStart = document.getElementById("btn-start");
const btnInstructions = document.getElementById("btn-instructions");
const btnBackStart = document.getElementById("btn-back-start");
const btnResume = document.getElementById("btn-resume");
const btnRestartPause = document.getElementById("btn-restart-pause");
const btnExitMenu = document.getElementById("btn-exit-menu");
const btnNextLevel = document.getElementById("btn-next-level");
const btnReplayWin = document.getElementById("btn-replay-win");
const btnReplayFail = document.getElementById("btn-replay-fail");
const btnMute = document.getElementById("btn-mute");
const btnRescue = document.getElementById("btn-rescue");
const btnFirstAid = document.getElementById("btn-firstaid");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const RESCUE_RADIUS = 46;

// --- Web Audio API Sound & Music ---
let audioCtx = null;
let isMuted = false;
let bgmInterval = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playTone(freq, duration, type = "sine", vol = 0.12) {
  if (isMuted || !audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playRescueSound() {
  playTone(523.25, 0.12, "triangle", 0.15);
  setTimeout(() => playTone(659.25, 0.14, "triangle", 0.15), 80);
  setTimeout(() => playTone(783.99, 0.2, "triangle", 0.15), 160);
}

function playHitSound() {
  playTone(130, 0.22, "sawtooth", 0.18);
  setTimeout(() => playTone(90, 0.25, "square", 0.14), 70);
}

function playWinSound() {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => playTone(f, 0.22, "triangle", 0.15), i * 110);
  });
}

function playFootstepSound() {
  playTone(110, 0.04, "triangle", 0.03);
}

function playSirenSound() {
  playTone(660, 0.18, "sine", 0.07);
  setTimeout(() => playTone(880, 0.22, "sine", 0.07), 180);
}

function startBGM() {
  if (bgmInterval) clearInterval(bgmInterval);
  const notes = [220, 261.63, 293.66, 261.63, 196, 246.94, 261.63, 220];
  let step = 0;
  bgmInterval = setInterval(() => {
    if (state === "playing" && !isMuted && audioCtx) {
      playTone(notes[step % notes.length], 0.28, "sine", 0.035);
      step++;
    }
  }, 420);
}

btnMute.addEventListener("click", () => {
  isMuted = !isMuted;
  btnMute.textContent = isMuted ? "🔇" : "🔊";
});

// --- Level Definitions ---
const LEVELS = {
  1: {
    name: "Basic Earthquake Response",
    timeLimit: 120, // Generous 2-minute countdown for Level 1
    safetyTip:
      "Safety Tip: Locate all 2 survivors with Spacebar, then head to the green SAFE ZONE!",
    playerStart: { x: 95, y: HEIGHT - 60 },
    safeZone: { x: 35, y: HEIGHT - 105, w: 120, h: 75 },
    walls: [
      { x: 0, y: 0, w: WIDTH, h: 20 },
      { x: 0, y: 0, w: 20, h: HEIGHT },
      { x: WIDTH - 20, y: 0, w: 20, h: HEIGHT },
      { x: 0, y: HEIGHT - 20, w: WIDTH, h: 20 },
      // Interior rooms
      { x: 260, y: 20, w: 18, h: 170 },
      { x: 260, y: 260, w: 18, h: 130 },
      { x: 260, y: 390, w: 200, h: 18 },
      { x: 540, y: 20, w: 18, h: 220 },
      { x: 540, y: 310, w: 18, h: 120 },
      // Damaged buildings, fallen walls, rocks & blocked roads
      { x: 120, y: 140, w: 56, h: 36, type: "damagedBuilding" },
      { x: 380, y: 150, w: 64, h: 36, type: "fallenWall" },
      { x: 640, y: 200, w: 52, h: 40, type: "damagedBuilding" },
      { x: 200, y: 215, w: 34, h: 46, type: "blockedRoad" },
      { x: 155, y: 345, w: 38, h: 32, type: "rock" },
      { x: 560, y: 350, w: 42, h: 34, type: "rock" },
    ],
    movingWalls: [],
    survivors: [
      { x: 135, y: 75 },
      { x: 690, y: 90 },
    ],
    debrisRate: 2.3,
    quakeInterval: 999,
  },
  2: {
    name: "Advanced Emergency Response",
    timeLimit: 75,
    safetyTip:
      "Warning: Shifting walls & falling debris! Rescue all 3 survivors and reach the SAFE ZONE before time runs out!",
    playerStart: { x: 80, y: HEIGHT - 60 },
    safeZone: { x: 30, y: HEIGHT - 105, w: 110, h: 75 },
    walls: [
      { x: 0, y: 0, w: WIDTH, h: 20 },
      { x: 0, y: 0, w: 20, h: HEIGHT },
      { x: WIDTH - 20, y: 0, w: 20, h: HEIGHT },
      { x: 0, y: HEIGHT - 20, w: WIDTH, h: 20 },
      // Interior structure
      { x: 220, y: 20, w: 18, h: 150 },
      { x: 220, y: 250, w: 18, h: 160 },
      { x: 420, y: 130, w: 18, h: 240 },
      { x: 420, y: 440, w: 18, h: 80 },
      { x: 600, y: 20, w: 18, h: 190 },
      { x: 600, y: 300, w: 18, h: 120 },
      // Damaged buildings, fallen walls, rocks & blocked roads
      { x: 100, y: 180, w: 50, h: 36, type: "damagedBuilding" },
      { x: 300, y: 90, w: 56, h: 36, type: "fallenWall" },
      { x: 300, y: 340, w: 56, h: 36, type: "damagedBuilding" },
      { x: 500, y: 212, w: 48, h: 52, type: "blockedRoad" },
      { x: 680, y: 160, w: 54, h: 36, type: "fallenWall" },
      { x: 140, y: 320, w: 38, h: 32, type: "rock" },
      { x: 630, y: 360, w: 44, h: 34, type: "rock" },
    ],
    movingWalls: [
      // Shifting stage geometry
      { x: 220, y: 170, w: 18, h: 80, axis: "y", base: 170, range: 45, speed: 1.8 },
      { x: 460, y: 370, w: 90, h: 18, axis: "x", base: 460, range: 65, speed: 2.1 },
    ],
    survivors: [
      { x: 120, y: 75 },
      { x: 330, y: 220 },
      { x: 710, y: 80 },
    ],
    debrisRate: 1.25,
    quakeInterval: 7.5,
  },
  3: {
    name: "Multiple Rescue Missions",
    timeLimit: 65,
    safetyTip:
      "CRITICAL: 5 survivors trapped! Watch for shifting walls, falling debris & tremors before time runs out!",
    playerStart: { x: 80, y: HEIGHT - 60 },
    safeZone: { x: 30, y: HEIGHT - 105, w: 110, h: 75 },
    walls: [
      { x: 0, y: 0, w: WIDTH, h: 20 },
      { x: 0, y: 0, w: 20, h: HEIGHT },
      { x: WIDTH - 20, y: 0, w: 20, h: HEIGHT },
      { x: 0, y: HEIGHT - 20, w: WIDTH, h: 20 },
      { x: 200, y: 20, w: 18, h: 140 },
      { x: 200, y: 260, w: 18, h: 150 },
      { x: 390, y: 120, w: 18, h: 220 },
      { x: 390, y: 420, w: 18, h: 100 },
      { x: 580, y: 20, w: 18, h: 180 },
      { x: 580, y: 290, w: 18, h: 140 },
      { x: 95, y: 170, w: 50, h: 36, type: "damagedBuilding" },
      { x: 270, y: 80, w: 56, h: 36, type: "fallenWall" },
      { x: 270, y: 340, w: 56, h: 36, type: "damagedBuilding" },
      { x: 470, y: 212, w: 48, h: 52, type: "blockedRoad" },
      { x: 660, y: 150, w: 54, h: 36, type: "fallenWall" },
      { x: 130, y: 320, w: 38, h: 32, type: "rock" },
      { x: 640, y: 370, w: 44, h: 34, type: "rock" },
      { x: 460, y: 80, w: 42, h: 32, type: "rock" },
    ],
    movingWalls: [
      { x: 200, y: 160, w: 18, h: 80, axis: "y", base: 160, range: 45, speed: 2.0 },
      { x: 430, y: 360, w: 90, h: 18, axis: "x", base: 430, range: 65, speed: 2.3 },
      { x: 580, y: 200, w: 18, h: 75, axis: "y", base: 200, range: 40, speed: 2.2 },
    ],
    survivors: [
      { x: 110, y: 70 },
      { x: 300, y: 200 },
      { x: 495, y: 145 },
      { x: 705, y: 75 },
      { x: 710, y: 450 },
    ],
    debrisRate: 0.9,
    quakeInterval: 5.5,
  },
  4: {
    name: "Advanced Disaster Zone",
    timeLimit: 60,
    safetyTip:
      "EXTREME: Unstable structures & blocked pathways! Rescue all 6 survivors and reach the SAFE ZONE!",
    playerStart: { x: 80, y: HEIGHT - 60 },
    safeZone: { x: 30, y: HEIGHT - 105, w: 110, h: 75 },
    walls: [
      { x: 0, y: 0, w: WIDTH, h: 20 },
      { x: 0, y: 0, w: 20, h: HEIGHT },
      { x: WIDTH - 20, y: 0, w: 20, h: HEIGHT },
      { x: 0, y: HEIGHT - 20, w: WIDTH, h: 20 },
      // Complex disaster zone partitions
      { x: 185, y: 20, w: 18, h: 150 },
      { x: 185, y: 265, w: 18, h: 155 },
      { x: 365, y: 110, w: 18, h: 210 },
      { x: 365, y: 410, w: 18, h: 110 },
      { x: 545, y: 20, w: 18, h: 170 },
      { x: 545, y: 280, w: 18, h: 150 },
      { x: 690, y: 160, w: 18, h: 160 },
      // Blocked pathways & unstable debris
      { x: 85, y: 165, w: 50, h: 36, type: "damagedBuilding" },
      { x: 245, y: 75, w: 56, h: 36, type: "fallenWall" },
      { x: 245, y: 345, w: 56, h: 36, type: "damagedBuilding" },
      { x: 435, y: 210, w: 52, h: 56, type: "blockedRoad" },
      { x: 130, y: 212, w: 36, h: 50, type: "blockedRoad" },
      { x: 605, y: 145, w: 54, h: 36, type: "fallenWall" },
      { x: 120, y: 325, w: 38, h: 32, type: "rock" },
      { x: 610, y: 375, w: 44, h: 34, type: "rock" },
      { x: 435, y: 75, w: 42, h: 32, type: "rock" },
    ],
    movingWalls: [
      { x: 185, y: 170, w: 18, h: 75, axis: "y", base: 170, range: 45, speed: 2.3 },
      { x: 415, y: 355, w: 90, h: 18, axis: "x", base: 415, range: 65, speed: 2.5 },
      { x: 545, y: 190, w: 18, h: 75, axis: "y", base: 190, range: 45, speed: 2.4 },
      { x: 610, y: 280, w: 70, h: 18, axis: "x", base: 610, range: 45, speed: 2.2 },
    ],
    survivors: [
      { x: 105, y: 65 },
      { x: 280, y: 195 },
      { x: 465, y: 140 },
      { x: 635, y: 70 },
      { x: 745, y: 240 },
      { x: 735, y: 460 },
    ],
    debrisRate: 0.7,
    quakeInterval: 4.0,
  },
  5: {
    name: "Final Rescue Mission",
    timeLimit: 60,
    safetyTip:
      "FINAL MISSION: Rescue all 7 survivors through extreme tremors, shifting walls & blocked roads!",
    playerStart: { x: 80, y: HEIGHT - 60 },
    safeZone: { x: 30, y: HEIGHT - 105, w: 110, h: 75 },
    walls: [
      { x: 0, y: 0, w: WIDTH, h: 20 },
      { x: 0, y: 0, w: 20, h: HEIGHT },
      { x: WIDTH - 20, y: 0, w: 20, h: HEIGHT },
      { x: 0, y: HEIGHT - 20, w: WIDTH, h: 20 },
      // Complex multi-zone partitions
      { x: 175, y: 20, w: 18, h: 140 },
      { x: 175, y: 260, w: 18, h: 160 },
      { x: 350, y: 100, w: 18, h: 210 },
      { x: 350, y: 400, w: 18, h: 120 },
      { x: 525, y: 20, w: 18, h: 165 },
      { x: 525, y: 275, w: 18, h: 155 },
      { x: 685, y: 140, w: 18, h: 170 },
      // Dense obstacles & blocked pathways
      { x: 80, y: 160, w: 50, h: 36, type: "damagedBuilding" },
      { x: 235, y: 70, w: 56, h: 36, type: "fallenWall" },
      { x: 235, y: 345, w: 56, h: 36, type: "damagedBuilding" },
      { x: 420, y: 210, w: 52, h: 56, type: "blockedRoad" },
      { x: 125, y: 212, w: 36, h: 50, type: "blockedRoad" },
      { x: 590, y: 140, w: 54, h: 36, type: "fallenWall" },
      { x: 115, y: 325, w: 38, h: 32, type: "rock" },
      { x: 600, y: 380, w: 44, h: 34, type: "rock" },
      { x: 420, y: 70, w: 42, h: 32, type: "rock" },
      { x: 720, y: 350, w: 42, h: 34, type: "damagedBuilding" },
    ],
    movingWalls: [
      { x: 175, y: 160, w: 18, h: 80, axis: "y", base: 160, range: 45, speed: 2.5 },
      { x: 405, y: 350, w: 90, h: 18, axis: "x", base: 405, range: 65, speed: 2.7 },
      { x: 525, y: 185, w: 18, h: 75, axis: "y", base: 185, range: 45, speed: 2.6 },
      { x: 595, y: 275, w: 70, h: 18, axis: "x", base: 595, range: 45, speed: 2.4 },
      { x: 685, y: 310, w: 18, h: 70, axis: "y", base: 310, range: 40, speed: 2.5 },
    ],
    survivors: [
      { x: 100, y: 65 },
      { x: 265, y: 195 },
      { x: 445, y: 135 },
      { x: 615, y: 65 },
      { x: 745, y: 220 },
      { x: 740, y: 465 },
      { x: 450, y: 460 },
    ],
    debrisRate: 0.55,
    quakeInterval: 3.2,
  },
};

const CRACKS = [
  { x: 90, y: 410, len: 45, angle: 0.4 },
  { x: 200, y: 200, len: 55, angle: -0.5 },
  { x: 340, y: 90, len: 40, angle: 0.8 },
  { x: 470, y: 330, len: 50, angle: -0.3 },
  { x: 660, y: 110, len: 45, angle: 0.6 },
  { x: 690, y: 340, len: 50, angle: -0.7 },
];

const keys = {};
let state = "start"; // "start" | "playing" | "paused" | "levelcomplete" | "win" | "gameover"
let currentLevel = 1;
let score = 0;
let lastDisplayedTime = -1;
let timeRemaining = null;
let spawnTimer = 0;
let quakeTimer = 0;
let shakeTimer = 0;
let moveTime = 0;
let stepSoundTimer = 0;
let sirenPlayed = false;

let player;
let survivors;
let walls;
let movingWalls;
let safeZone;
let fallingObjects;
let floatingTexts;

function loadLevel(lvlNum) {
  currentLevel = lvlNum;
  const cfg = LEVELS[lvlNum];

  badgeLevelEl.textContent = `LEVEL ${lvlNum}`;
  levelTitleEl.textContent = cfg.name;
  safetyBannerEl.innerHTML = cfg.safetyTip;

  player = {
    x: cfg.playerStart.x,
    y: cfg.playerStart.y,
    radius: 14,
    speed: 215,
    health: 100,
    maxHealth: 100,
    invulnTimer: 0,
    facing: "right",
    walkCycle: 0,
    isMoving: false,
  };

  walls = cfg.walls.map((w) => ({ ...w }));
  movingWalls = cfg.movingWalls.map((mw) => ({ ...mw }));
  safeZone = { ...cfg.safeZone };
  const survivorStyles = [
    { shirt: "#38bdf8", hair: "#1e293b", label: "Maya" },
    { shirt: "#a855f7", hair: "#78350f", label: "Liam" },
    { shirt: "#ec4899", hair: "#0f172a", label: "Noah" },
    { shirt: "#f43f5e", hair: "#451a03", label: "Ava" },
    { shirt: "#14b8a6", hair: "#1e293b", label: "Ethan" },
    { shirt: "#eab308", hair: "#78350f", label: "Zoe" },
    { shirt: "#06b6d4", hair: "#0f172a", label: "Leo" },
  ];
  survivors = cfg.survivors.map((s, idx) => {
    const style = survivorStyles[idx % survivorStyles.length];
    return {
      id: idx + 1,
      x: s.x,
      y: s.y,
      radius: 14,
      rescued: false,
      treated: false,
      pulse: idx * 1.2,
      shirt: style.shirt,
      hair: style.hair,
      label: style.label,
    };
  });

  fallingObjects = [];
  floatingTexts = [];
  timeRemaining = cfg.timeLimit;
  spawnTimer = 1.2;
  quakeTimer = cfg.quakeInterval;
  shakeTimer = 0;
  moveTime = 0;
  stepSoundTimer = 0;
  sirenPlayed = false;

  updateHUD();
}

function updateHUD() {
  const rescuedCount = survivors.filter((s) => s.rescued).length;
  survivorCountEl.textContent = `${rescuedCount} / ${survivors.length}`;
  scoreValueEl.textContent = score;

  if (timeRemaining === null) {
    timerValueEl.textContent = "∞";
    timerValueEl.style.color = "#38bdf8";
  } else {
    const ceilTime = Math.ceil(timeRemaining);
    if (ceilTime !== lastDisplayedTime) {
      lastDisplayedTime = ceilTime;
      timerValueEl.textContent = `${ceilTime}s`;
      timerValueEl.style.color = ceilTime <= 15 ? "#f87171" : "#fbbf24";
    }
  }

  const pct = Math.max(0, (player.health / player.maxHealth) * 100);
  healthFillEl.style.width = `${pct}%`;
  healthFillEl.style.backgroundColor =
    pct > 50 ? "#22c55e" : pct > 25 ? "#f59e0b" : "#ef4444";
}

function showOverlay(target) {
  [
    overlayStart,
    overlayInstructions,
    overlayPause,
    overlayLevelComplete,
    overlayWin,
    overlayGameOver,
  ].forEach((el) => el.classList.remove("active"));
  if (target) target.classList.add("active");
}

function startGame(lvl = 1) {
  initAudio();
  startBGM();
  if (lvl === 1) score = 0;
  loadLevel(lvl);
  state = "playing";
  showOverlay(null);
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    showOverlay(overlayPause);
  } else if (state === "paused") {
    state = "playing";
    showOverlay(null);
  }
}

function circleRectCollide(cx, cy, cr, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < cr * cr;
}

function allObstacles() {
  return [...walls, ...movingWalls];
}

function movePlayer(dt) {
  let dx = 0;
  let dy = 0;

  if (keys["KeyW"] || keys["ArrowUp"]) dy -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) dy += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) dx -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) dx += 1;

  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    player.isMoving = true;
    player.walkCycle += dt * 12;
    if (Math.abs(dx) >= Math.abs(dy)) {
      player.facing = dx > 0 ? "right" : "left";
    } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      player.facing = dy > 0 ? "down" : "up";
    }
  } else {
    player.isMoving = false;
    player.walkCycle = 0;
  }

  const obstacles = allObstacles();

  const nextX = player.x + dx * player.speed * dt;
  if (!obstacles.some((w) => circleRectCollide(nextX, player.y, player.radius, w))) {
    player.x = Math.max(player.radius, Math.min(WIDTH - player.radius, nextX));
  }

  const nextY = player.y + dy * player.speed * dt;
  if (!obstacles.some((w) => circleRectCollide(player.x, nextY, player.radius, w))) {
    player.y = Math.max(player.radius, Math.min(HEIGHT - player.radius, nextY));
  }
}

function spawnFallingObject() {
  const obstacles = allObstacles();
  for (let attempt = 0; attempt < 15; attempt++) {
    const x = 45 + Math.random() * (WIDTH - 90);
    const y = 45 + Math.random() * (HEIGHT - 90);
    const radius = 16 + Math.random() * 8;
    const blocked = obstacles.some((w) => circleRectCollide(x, y, radius, w));
    if (!blocked) {
      fallingObjects.push({
        x,
        y,
        radius,
        warningTime: currentLevel === 1 ? 1.25 : 0.95,
        timer: currentLevel === 1 ? 1.25 : 0.95,
        impacted: false,
        fadeTimer: 0.35,
      });
      return;
    }
  }
}

function tryRescue() {
  if (state !== "playing") return;

  for (const s of survivors) {
    if (!s.rescued) {
      const dist = Math.hypot(player.x - s.x, player.y - s.y);
      if (dist <= RESCUE_RADIUS) {
        s.rescued = true;
        score += 100;
        playRescueSound();
        floatingTexts.push({
          x: s.x,
          y: s.y - 20,
          text: "+100 Rescued!",
          color: "#34d399",
          timer: 1.0,
        });
        updateHUD();
        return;
      }
    }
  }
}

function tryFirstAid() {
  if (state !== "playing") return;

  for (const s of survivors) {
    if (s.rescued && !s.treated) {
      const dist = Math.hypot(player.x - s.x, player.y - s.y);
      if (dist <= RESCUE_RADIUS) {
        s.treated = true;
        score += 50;
        player.health = Math.min(player.maxHealth, player.health + 10);
        playRescueSound();
        floatingTexts.push({
          x: s.x,
          y: s.y - 24,
          text: "+50 First Aid!",
          color: "#4ade80",
          timer: 1.0,
        });
        updateHUD();
        return;
      }
    }
  }
}

function triggerGameOver(title, desc) {
  state = "gameover";
  playHitSound();
  gameoverTitleEl.textContent = title;
  gameoverDescEl.textContent = desc;
  showOverlay(overlayGameOver);
}

function update(dt) {
  if (state !== "playing") return;

  const cfg = LEVELS[currentLevel];
  moveTime += dt;

  if (timeRemaining !== null) {
    timeRemaining -= dt;
    if (timeRemaining <= 15 && !sirenPlayed && timeRemaining > 0) {
      sirenPlayed = true;
      playSirenSound();
    }
    if (timeRemaining <= 0) {
      timeRemaining = 0;
      updateHUD();
      triggerGameOver(
        "Time Expired!",
        "The countdown reached zero before you reached the Safe Zone."
      );
      return;
    }
    updateHUD();
  }

  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (shakeTimer > 0) shakeTimer -= dt;

  // Periodic earthquake tremors in Level 2
  quakeTimer -= dt;
  if (quakeTimer <= 0) {
    shakeTimer = 0.6;
    quakeTimer = cfg.quakeInterval;
    playTone(75, 0.35, "sawtooth", 0.08);
  }

  // Update moving walls & gently push player out if overlapped
  for (const mw of movingWalls) {
    const prevX = mw.x;
    const prevY = mw.y;
    const offset = Math.sin(moveTime * mw.speed) * mw.range;
    if (mw.axis === "x") mw.x = mw.base + offset;
    else mw.y = mw.base + offset;

    if (circleRectCollide(player.x, player.y, player.radius, mw)) {
      player.x += mw.x - prevX;
      player.y += mw.y - prevY;
      player.x = Math.max(20 + player.radius, Math.min(WIDTH - 20 - player.radius, player.x));
      player.y = Math.max(20 + player.radius, Math.min(HEIGHT - 20 - player.radius, player.y));
    }
  }

  movePlayer(dt);

  if (player.isMoving) {
    stepSoundTimer -= dt;
    if (stepSoundTimer <= 0) {
      playFootstepSound();
      stepSoundTimer = 0.28;
    }
  } else {
    stepSoundTimer = 0;
  }

  const nearSurvivor = survivors.some(
    (s) => !s.rescued && Math.hypot(player.x - s.x, player.y - s.y) <= RESCUE_RADIUS
  );
  btnRescue.disabled = !nearSurvivor;

  const nearTreatedCandidate = survivors.some(
    (s) =>
      s.rescued &&
      !s.treated &&
      Math.hypot(player.x - s.x, player.y - s.y) <= RESCUE_RADIUS
  );
  btnFirstAid.disabled = !nearTreatedCandidate;

  for (const s of survivors) {
    s.pulse += dt * 4;
  }

  // Check if all survivors rescued AND player reached Safe Zone
  const allRescued = survivors.every((s) => s.rescued);
  if (allRescued && circleRectCollide(player.x, player.y, player.radius, safeZone)) {
    const timeBonus = timeRemaining ? Math.ceil(timeRemaining) * 5 : 50;
    const missionBonus = currentLevel * 200;
    const firstAidBonus = survivors.every((s) => s.treated) ? 150 : 0;
    score += timeBonus + missionBonus + firstAidBonus;

    const bestScore = Math.max(
      score,
      Number(localStorage.getItem("earthquake_best_score") || 0)
    );
    localStorage.setItem("earthquake_best_score", String(bestScore));

    playWinSound();
    updateHUD();

    const bonusText = `Mission +${missionBonus} • Time +${timeBonus}${
      firstAidBonus ? ` • First Aid +${firstAidBonus}` : ""
    }`;

    if (currentLevel < 5) {
      state = "levelcomplete";
      const nextLvl = currentLevel + 1;
      levelCompleteTagEl.textContent = `LEVEL ${currentLevel} COMPLETE`;
      levelCompleteDescEl.innerHTML =
        nextLvl === 2
          ? "Great job! Next up: <strong>Level 2 – Damaged Buildings</strong> with shifting geometry, moving hazards, and a countdown timer."
          : nextLvl === 3
          ? "Awesome! Next up: <strong>Level 3 – Multiple Rescue Missions</strong> with 5 survivors and limited time!"
          : nextLvl === 4
          ? "Incredible! Next up: <strong>Level 4 – Advanced Disaster Zone</strong> with unstable structures, blocked pathways, and 6 survivors!"
          : "Final challenge! <strong>Level 5 – Final Rescue Mission</strong> with 7 survivors and extreme earthquake hazards!";
      btnNextLevel.textContent = `Start Level ${nextLvl}`;
      level1StatsEl.textContent = `Score: ${score} • Health: ${player.health}%`;
      showOverlay(overlayLevelComplete);
    } else {
    } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      state = "win";
      winStatsEl.textContent = `Final Score: ${score} • Remaining Time: ${Math.ceil(timeRemaining)}s`;
      showOverlay(overlayWin);
    }
    return;
  }

  // Spawn falling debris
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnFallingObject();
    spawnTimer = cfg.debrisRate + Math.random() * 0.6;
  }

  // Update falling objects
  for (let i = fallingObjects.length - 1; i >= 0; i--) {
    const obj = fallingObjects[i];
    if (!obj.impacted) {
      obj.timer -= dt;
      if (obj.timer <= 0) {
        obj.impacted = true;
        const dist = Math.hypot(player.x - obj.x, player.y - obj.y);
        if (dist < obj.radius + player.radius - 2 && player.invulnTimer <= 0) {
          player.health = Math.max(0, player.health - 25);
          player.invulnTimer = 0.85;
          shakeTimer = 0.25;
          playHitSound();
          floatingTexts.push({
            x: player.x,
            y: player.y - 22,
            text: "-25 HP",
            color: "#f87171",
            timer: 0.9,
          });
          updateHUD();

          if (player.health <= 0) {
            triggerGameOver(
              "Injured by Debris!",
              "Watch for the red warning circles on the floor before debris drops."
            );
            return;
          }
        }
      }
    } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      obj.fadeTimer -= dt;
      if (obj.fadeTimer <= 0) {
        fallingObjects.splice(i, 1);
      }
    }
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 28 * dt;
    ft.timer -= dt;
    if (ft.timer <= 0) floatingTexts.splice(i, 1);
  }
}

function draw() {
  ctx.save();
  if (shakeTimer > 0) {
    const mag = 6 * Math.min(1, shakeTimer / 0.25);
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // City Ground & Sidewalks
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Asphalt City Roads (horizontal & vertical avenues)
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(20, 210, WIDTH - 40, 56);
  ctx.fillRect(340, 20, 64, HEIGHT - 40);

  // Dashed road lane markings
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 14]);
  ctx.beginPath();
  ctx.moveTo(20, 238);
  ctx.lineTo(WIDTH - 20, 238);
  ctx.moveTo(372, 20);
  ctx.lineTo(372, HEIGHT - 20);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle sidewalk/tile grid
  ctx.strokeStyle = "#263348";
  ctx.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < HEIGHT; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  // Earthquake ground cracks (jagged fault lines)
  ctx.strokeStyle = "#020617";
  ctx.lineWidth = 2.5;
  for (const c of CRACKS) {
    const midX = c.x + Math.cos(c.angle) * (c.len * 0.5) + 4;
    const midY = c.y + Math.sin(c.angle) * (c.len * 0.5) - 4;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(midX, midY);
    ctx.lineTo(
      c.x + Math.cos(c.angle) * c.len,
      c.y + Math.sin(c.angle) * c.len
    );
    ctx.stroke();
  }

  // Safe Zone
  const allRescued = survivors.every((s) => s.rescued);
  ctx.fillStyle = allRescued
    ? "rgba(34, 197, 94, 0.28)"
    : "rgba(34, 197, 94, 0.12)";
  ctx.fillRect(safeZone.x, safeZone.y, safeZone.w, safeZone.h);
  ctx.strokeStyle = allRescued ? "#4ade80" : "#16a34a";
  ctx.lineWidth = allRescued ? 3 : 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(safeZone.x, safeZone.y, safeZone.w, safeZone.h);
  ctx.setLineDash([]);

  ctx.fillStyle = allRescued ? "#4ade80" : "#86efac";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "SAFE ZONE",
    safeZone.x + safeZone.w / 2,
    safeZone.y + safeZone.h / 2 + 4
  );

  // Buildings, Walls, Fallen Walls & Blocked Roads
  for (const w of walls) {
    if (w.type === "damagedBuilding" || w.type === "rubble") {
      ctx.fillStyle = "#7c2d12";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#ea580c";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
      // Roof & crack detail
      ctx.fillStyle = "#475569";
      ctx.fillRect(w.x + 4, w.y + 4, w.w - 8, 6);
      ctx.strokeStyle = "#0f172a";
      ctx.beginPath();
      ctx.moveTo(w.x + 8, w.y + 12);
      ctx.lineTo(w.x + w.w * 0.5, w.y + w.h - 6);
      ctx.stroke();
    } else if (w.type === "fallenWall") {
      ctx.fillStyle = "#57534e";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#a8a29e";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
      // Brick/slab lines
      ctx.fillStyle = "#292524";
      ctx.fillRect(w.x + 6, w.y + 8, w.w - 12, 4);
      ctx.fillRect(w.x + 10, w.y + 18, w.w - 20, 4);
    } else if (w.type === "blockedRoad") {
      ctx.fillStyle = "#991b1b";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
      // Hazard stripes
      ctx.fillStyle = "#facc15";
      ctx.fillRect(w.x + 4, w.y + 6, w.w - 8, 5);
      ctx.fillRect(w.x + 4, w.y + w.h - 11, w.w - 8, 5);
    } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = "#334155";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
  }

  // Moving Walls (Level 2)
  for (const mw of movingWalls) {
    ctx.fillStyle = "#b45309";
    ctx.fillRect(mw.x, mw.y, mw.w, mw.h);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.strokeRect(mw.x, mw.y, mw.w, mw.h);
  }

  // Falling objects
  for (const obj of fallingObjects) {
    if (!obj.impacted) {
      const progress = 1 - obj.timer / obj.warningTime;
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(239, 68, 68, ${0.15 + progress * 0.28})`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ef4444";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius * (1 - progress), 0, Math.PI * 2);
      ctx.strokeStyle = "#fca5a5";
      ctx.stroke();
    } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const alpha = obj.fadeTimer / 0.35;
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(148, 163, 184, ${alpha})`;
      ctx.fill();
    }
  }

  // Survivors (Distinct 2D characters with waving animations & rescue status)
  for (const s of survivors) {
    const bob = Math.sin(s.pulse) * 2;
    const wave = Math.sin(s.pulse * 1.8) * 5;

    if (!s.rescued) {
      const pulseR = s.radius + 7 + Math.sin(s.pulse) * 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(s.x, s.y + bob);

    // Shadow
    ctx.beginPath();
    ctx.ellipse(0, 12 - bob, 10, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.fill();

    // Waving arms
    ctx.strokeStyle = "#fed7aa";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-14, s.rescued ? 4 : -6 + wave);
    ctx.moveTo(8, 0);
    ctx.lineTo(14, s.rescued ? 4 : -6 - wave);
    ctx.stroke();

    // Body (distinct shirt color)
    ctx.beginPath();
    ctx.roundRect(-8, -3, 16, 13, 4);
    ctx.fillStyle = s.rescued ? "#22c55e" : s.shirt;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#f8fafc";
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.arc(0, -8, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#fed7aa";
    ctx.fill();

    // Hair
    ctx.beginPath();
    ctx.arc(0, -10, 7, Math.PI, 0);
    ctx.fillStyle = s.hair;
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-3, -8, 2, 2);
    ctx.fillRect(1, -8, 2, 2);

    ctx.restore();

    // Rescue Status / Prompt
    if (s.rescued) {
      const dist = Math.hypot(player.x - s.x, player.y - s.y);
      if (!s.treated && dist <= RESCUE_RADIUS) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(s.x - 48, s.y - 40, 96, 20);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(s.x - 48, s.y - 40, 96, 20);
        ctx.fillStyle = "#34d399";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("[F] First Aid", s.x, s.y - 26);
      } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
        ctx.fillStyle = "#4ade80";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(s.treated ? "FIRST AID ✓" : "RESCUED ✓", s.x, s.y - 22);
      }
    } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const dist = Math.hypot(player.x - s.x, player.y - s.y);
      if (dist <= RESCUE_RADIUS) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(s.x - 46, s.y - 40, 92, 20);
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(s.x - 46, s.y - 40, 92, 20);
        ctx.fillStyle = "#fbbf24";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("[Space] Rescue", s.x, s.y - 26);
      } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
        ctx.fillStyle = "#bae6fd";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${s.label}: HELP!`, s.x, s.y - 22);
      }
    }
  }

  // Rescue Detection System: directional compass arrows & distance to unrescued survivors
  for (const s of survivors) {
    if (s.rescued) continue;
    const dx = s.x - player.x;
    const dy = s.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > RESCUE_RADIUS) {
      const angle = Math.atan2(dy, dx);
      const indicatorDist = 28;
      const ix = player.x + Math.cos(angle) * indicatorDist;
      const iy = player.y + Math.sin(angle) * indicatorDist;

      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#7dd3fc";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        `${Math.round(dist / 20)}m`,
        player.x + Math.cos(angle) * (indicatorDist + 12),
        player.y + Math.sin(angle) * (indicatorDist + 12) + 3
      );
    }
  }

  // Player (2D Rescue Worker Sprite with directional facing & walk animation)
  const blink =
    player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0;
  if (!blink) {
    const bob = player.isMoving ? Math.sin(player.walkCycle) * 2 : 0;
    const step = player.isMoving ? Math.sin(player.walkCycle) * 3 : 0;

    ctx.save();
    ctx.translate(player.x, player.y + bob);

    // Shadow
    ctx.beginPath();
    ctx.ellipse(0, 12 - bob, 11, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fill();

    // Boots
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-7, 7 + step * 0.5, 5, 5);
    ctx.fillRect(2, 7 - step * 0.5, 5, 5);

    // High-vis rescue jacket
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 14, 5);
    ctx.fillStyle = "#ea580c";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#fed7aa";
    ctx.stroke();

    // Reflective vest stripe
    ctx.fillStyle = "#fde047";
    ctx.fillRect(-9, 1, 18, 3);

    // Head
    ctx.beginPath();
    ctx.arc(0, -8, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#fed7aa";
    ctx.fill();

    // Hard hat / rescue helmet
    ctx.beginPath();
    ctx.arc(0, -10, 9, Math.PI, 0);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#fef08a";
    ctx.stroke();

    // Directional eyes & headlamp
    ctx.fillStyle = "#0f172a";
    if (player.facing === "down") {
      ctx.fillRect(-4, -8, 2, 3);
      ctx.fillRect(2, -8, 2, 3);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(-3, -15, 6, 3);
    } else if (player.facing === "up") {
      ctx.fillStyle = "#eab308";
      ctx.fillRect(-5, -13, 10, 3);
    } else if (player.facing === "left") {
      ctx.fillRect(-5, -8, 2, 3);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(-8, -14, 4, 3);
    } else if (w.type === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.moveTo(w.x + w.w * 0.2, w.y + w.h);
      ctx.lineTo(w.x, w.y + w.h * 0.55);
      ctx.lineTo(w.x + w.w * 0.28, w.y + w.h * 0.1);
      ctx.lineTo(w.x + w.w * 0.72, w.y);
      ctx.lineTo(w.x + w.w, w.y + w.h * 0.45);
      ctx.lineTo(w.x + w.w * 0.85, w.y + w.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.fillRect(3, -8, 2, 3);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(4, -14, 4, 3);
    }

    ctx.restore();
  }

  // Floating texts
  for (const ft of floatingTexts) {
    ctx.fillStyle = ft.color;
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x, ft.y);
  }

  ctx.restore();
}

function loop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
  lastTime = timestamp;

  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;

  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) tryRescue();
  } else if (e.code === "KeyF" && !e.repeat) {
    tryFirstAid();
  } else if (e.code === "KeyP" && !e.repeat) {
    togglePause();
  } else if (e.code === "KeyR" && !e.repeat) {
    if (state === "playing" || state === "paused" || state === "gameover") {
      startGame(currentLevel);
    }
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

btnStart.addEventListener("click", () => startGame(1));
btnInstructions.addEventListener("click", () => showOverlay(overlayInstructions));
btnBackStart.addEventListener("click", () => showOverlay(overlayStart));
btnResume.addEventListener("click", togglePause);
btnRestartPause.addEventListener("click", () => startGame(currentLevel));
btnExitMenu.addEventListener("click", () => {
  state = "start";
  showOverlay(overlayStart);
});
btnNextLevel.addEventListener("click", () => startGame(currentLevel + 1));
btnReplayWin.addEventListener("click", () => startGame(1));
btnReplayFail.addEventListener("click", () => startGame(currentLevel));
btnRescue.addEventListener("click", tryRescue);
btnFirstAid.addEventListener("click", tryFirstAid);

loadLevel(1);
requestAnimationFrame(loop);
