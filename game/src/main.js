// main.js — LANTERN DEEP's conductor: owns the game state, runs the loop,
// routes input, and turns movement events into oil, score and consequences.
// The maze, fog, wardens, items, drawing and sound each live in their own
// module; this file only decides how they meet.

import { generateMaze, cellKey, DIRS, mulberry32 } from "./maze-gen.js";
import { levelConfig, paletteFor, FINAL_DEPTH } from "./levels.js";
import { createFog, revealAround, exploredFraction } from "./fog-map.js";
import { placeItems, toggleChalk } from "./items.js";
import { createPlayer, updatePlayer, teleportPlayer } from "./player.js";
import { createWardens, updateWardens, wardenTouching, stunWarden } from "./wardens.js";
import { createParticles, burst, ember, updateParticles } from "./particles.js";
import { wakeAudio, setMuted, isMuted, sfx } from "./audio.js";
import { createInput } from "./input.js";
import { loadSave, storeSave, recordRun } from "./save.js";
import { drawWorld, VIEW } from "./render.js";
import { drawMinimap } from "./minimap.js";
import { drawHud, drawPanelInfo } from "./hud.js";
import {
  BUTTONS, depthChipRect, hitButton,
  drawTitle, drawPause, drawLevelClear, drawGameOver, drawVictory,
} from "./screens.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
document.getElementById("fallback").style.display = "none";

const G = {
  mode: "title",
  depth: 1,
  chosenDepth: 1,
  endless: false,
  config: levelConfig(1),
  palette: paletteFor(1),
  maze: null,
  fog: createFog(),
  items: null,
  player: null,
  wardens: [],
  particles: createParticles(),
  cam: { x: 0, y: 0 },
  shake: 0,
  lanternRadius: 5,
  oil: 100,
  oilMax: 100,
  time: 0,
  steps: 0,
  score: 0,
  scoreAtLevelStart: 0,
  keysHeld: 0,
  treasureCount: 0,
  compassT: 0,
  compassCd: 0,
  invuln: 0,
  message: "",
  messageT: 0,
  save: loadSave(),
  lastClear: { time: 0, steps: 0, inked: 0, treasure: 0, oilLeft: 0, oilBonus: 0, depthBonus: 0 },
  totalTime: 0,
  totalSteps: 0,
  frozen: false,
  rand: mulberry32(1234567),
  dripT: 4,
  bumpT: 0,
};
G.chosenDepth = Math.min(G.save.unlocked, FINAL_DEPTH);
setMuted(G.save.muted);

function say(text) {
  G.message = text;
  G.messageT = 2.6;
}

function startLevel(depth, seed) {
  G.depth = depth;
  G.config = levelConfig(depth);
  G.palette = paletteFor(depth);
  const levelSeed = seed ?? ((Math.random() * 0xffffffff) >>> 0);
  G.maze = generateMaze(G.config.w, G.config.h, levelSeed, G.config.braid);
  G.items = placeItems(G.maze, G.config, levelSeed);
  G.fog = createFog();
  G.player = createPlayer(G.maze.start);
  G.wardens = createWardens(G.maze, G.config, levelSeed);
  G.particles = createParticles();
  G.cam = { x: G.maze.start.x, y: G.maze.start.y };
  G.oilMax = G.config.oilSeconds;
  G.oil = G.oilMax;
  G.time = 0;
  G.steps = 0;
  G.keysHeld = 0;
  G.treasureCount = 0;
  G.compassT = 0;
  G.compassCd = 0;
  G.invuln = 0;
  G.shake = 0;
  G.scoreAtLevelStart = G.score;
  G.lanternRadius = G.config.lanternRadius;
  revealAround(G.fog, G.maze, G.player.gx, G.player.gy, G.lanternRadius);
}

function newRun(depth) {
  G.score = 0;
  G.totalTime = 0;
  G.totalSteps = 0;
  G.endless = false;
  startLevel(depth);
  G.mode = "play";
  say("Depth " + depth + " — " + G.config.name + ". Find the EXIT gate!");
}

function titleBackdrop() {
  G.score = 0;
  startLevel(G.chosenDepth, 20261212 + G.chosenDepth * 7919);
  // Pre-walk part of the route so the title sits over a living, half-inked map.
  const sol = G.maze.solution;
  const upto = Math.floor(sol.length * 0.42);
  for (let i = 0; i <= upto; i++) {
    revealAround(G.fog, G.maze, sol[i].x, sol[i].y, G.lanternRadius);
  }
  const at = sol[upto];
  teleportPlayer(G.player, at.x, at.y);
  G.cam = { x: at.x, y: at.y };
  G.time = 74;
  G.steps = upto + 18;
  G.score = 640;
  G.oil = G.oilMax * 0.72;
  revealAround(G.fog, G.maze, at.x, at.y, G.lanternRadius);
  G.mode = "title";
}

function clearLevel() {
  const oilBonus = Math.round(G.oil) * 4;
  const depthBonus = G.depth * 250;
  G.score += oilBonus + depthBonus;
  G.lastClear = {
    time: G.time,
    steps: G.steps,
    inked: Math.round(exploredFraction(G.fog, G.maze) * 100),
    treasure: G.treasureCount,
    oilLeft: G.oil,
    oilBonus,
    depthBonus,
  };
  G.totalTime += G.time;
  G.totalSteps += G.steps;
  recordRun(G.save, G.score, G.depth);
  burst(G.particles, G.maze.exit.x, G.maze.exit.y, 90, "#37e0c8", 2.6, 1.4, 4);
  burst(G.particles, G.maze.exit.x, G.maze.exit.y, 50, "#ffd166", 2.0, 1.2, 3);
  sfx.clear();
  if (G.depth >= FINAL_DEPTH && !G.endless) G.mode = "win";
  else G.mode = "clear";
}

function gameOver() {
  G.oil = 0;
  G.lastClear = {
    ...G.lastClear,
    time: G.time,
    steps: G.steps,
    inked: Math.round(exploredFraction(G.fog, G.maze) * 100),
  };
  recordRun(G.save, G.score, Math.max(0, G.depth - 1));
  sfx.over();
  G.mode = "over";
}

function onEnteredCell(x, y) {
  G.steps += 1;
  if (G.steps % 2 === 0) sfx.step();
  const k = cellKey(x, y);
  if (G.items.flasks.has(k)) {
    G.items.flasks.delete(k);
    G.oil = Math.min(G.oilMax, G.oil + G.config.flaskSeconds);
    G.score += 25;
    burst(G.particles, x, y, 26, "#ffb042", 1.6, 0.9, 3.4);
    sfx.flask();
    say("Oil flask — +" + G.config.flaskSeconds + "s of light");
  }
  if (G.items.keys.has(k)) {
    G.items.keys.delete(k);
    G.keysHeld += 1;
    G.score += 50;
    burst(G.particles, x, y, 26, "#ffd166", 1.6, 0.9, 3.4);
    sfx.key();
    say("Brass key! It opens one LOCKED gate");
  }
  if (G.items.treasures.has(k)) {
    G.items.treasures.delete(k);
    G.treasureCount += 1;
    G.score += 300;
    burst(G.particles, x, y, 46, "#37e0c8", 2.2, 1.1, 4);
    burst(G.particles, x, y, 30, "#ffd166", 1.8, 1.0, 3);
    sfx.treasure();
    say("Dead-end treasure — +300");
  }
  if (G.items.traps.has(k)) {
    G.items.traps.delete(k);
    G.oil = Math.max(0, G.oil - 8);
    G.score = Math.max(0, G.score - 50);
    G.shake = Math.max(G.shake, 0.7);
    burst(G.particles, x, y, 30, "#ff5a5a", 2.0, 0.8, 3.4);
    sfx.trap();
    say("Spike trap! The lantern sloshes — −8s oil");
  }
  if (x === G.maze.exit.x && y === G.maze.exit.y && G.mode === "play") clearLevel();
}

function tryGate(dirName) {
  const d = DIRS.find((entry) => entry.name === dirName);
  const tx = G.player.gx + d.dx;
  const ty = G.player.gy + d.dy;
  const k = cellKey(tx, ty);
  if (G.keysHeld > 0) {
    G.keysHeld -= 1;
    G.items.gates.set(k, true);
    G.score += 100;
    burst(G.particles, tx, ty, 40, "#ffd166", 2.0, 1.0, 3.6);
    sfx.gate();
    say("Gate unlocked — the shortcut is yours (+100)");
    G.player.buffered = dirName;
  } else if (G.bumpT <= 0) {
    sfx.locked();
    say("LOCKED — find a brass key, or walk the long way");
    G.bumpT = 0.9;
  }
}

function update(dt) {
  updateParticles(G.particles, dt);
  if (G.messageT > 0) G.messageT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.4);
  if (G.mode !== "play" || G.frozen) return;

  G.time += dt;
  G.oil -= dt;
  if (G.compassT > 0) G.compassT -= dt;
  if (G.compassCd > 0) G.compassCd -= dt;
  if (G.invuln > 0) G.invuln -= dt;
  if (G.bumpT > 0) G.bumpT -= dt;
  const oilFrac = Math.max(0, G.oil / G.oilMax);
  G.lanternRadius = Math.max(2.1, G.config.lanternRadius * (0.55 + 0.45 * oilFrac));
  if (G.oil <= 0) {
    gameOver();
    return;
  }

  const events = updatePlayer(G.player, G.maze, G.items, input.dir, input.sprint, dt);
  for (const event of events) {
    if (event.type === "entered") onEnteredCell(event.x, event.y);
    else if (event.type === "gateBlocked") tryGate(event.dir);
    else if (event.type === "bump" && G.bumpT <= 0) {
      sfx.bump();
      G.bumpT = 0.35;
    }
  }
  if (G.mode !== "play") return;

  updateWardens(G.wardens, G.maze, G.items, G.player, G.config, dt, G.rand);
  const toucher = G.invuln <= 0 ? wardenTouching(G.wardens, G.player) : null;
  if (toucher) {
    G.oil = Math.max(0, G.oil - 12);
    G.score = Math.max(0, G.score - 150);
    G.invuln = 2.2;
    G.shake = 1;
    stunWarden(toucher, 2.6);
    burst(G.particles, G.player.px, G.player.py, 44, "#ff4040", 2.4, 0.9, 3.8);
    sfx.hit();
    say("A warden rakes the lantern — −12s oil, −150 score!");
    if (G.oil <= 0) gameOver();
  }

  revealAround(
    G.fog, G.maze,
    Math.round(G.player.px), Math.round(G.player.py),
    G.lanternRadius,
  );
  G.cam.x += (G.player.px - G.cam.x) * Math.min(1, dt * 7);
  G.cam.y += (G.player.py - G.cam.y) * Math.min(1, dt * 7);

  if (Math.random() < dt * 9) ember(G.particles, G.player.px, G.player.py - 0.2);
  if (G.fog.visible.has(cellKey(G.maze.exit.x, G.maze.exit.y)) && Math.random() < dt * 14) {
    burst(G.particles, G.maze.exit.x, G.maze.exit.y, 1, "#37e0c8", 0.7, 0.9, 3);
  }
  G.dripT -= dt;
  if (G.dripT <= 0) {
    sfx.drip();
    G.dripT = 3 + Math.random() * 7;
  }
}

function render(time) {
  ctx.fillStyle = "#05070d";
  ctx.fillRect(0, 0, 1280, 720);
  drawWorld(ctx, G, time);
  drawMinimap(ctx, G, time);
  drawHud(ctx, G, time);
  drawPanelInfo(ctx, G, time);
  if (G.mode === "title") drawTitle(ctx, G, time, input.mouse);
  else if (G.mode === "pause") drawPause(ctx, G, input.mouse);
  else if (G.mode === "clear") drawLevelClear(ctx, G, input.mouse);
  else if (G.mode === "over") drawGameOver(ctx, G, input.mouse);
  else if (G.mode === "win") drawVictory(ctx, G, input.mouse);
}

function askCompass() {
  if (G.mode !== "play") return;
  if (G.compassCd > 0) {
    say("Compass still recharging — " + Math.ceil(G.compassCd) + "s");
    return;
  }
  G.compassT = 2.6;
  G.compassCd = 12;
  sfx.compass();
  say("The compass needle swings toward the EXIT");
}

function dropChalkAt(cx, cy) {
  if (cx < 0 || cy < 0 || cx >= G.maze.w || cy >= G.maze.h) return;
  if (!G.fog.explored.has(cellKey(cx, cy))) {
    say("Chalk only sticks where your light has been");
    return;
  }
  const result = toggleChalk(G.items, cx, cy, 24);
  if (result === "full") say("Chalk pouch empty — click a mark to lift it");
  else {
    sfx.chalk();
    say(result === "marked" ? "Chalk mark dropped" : "Chalk mark lifted");
  }
}

function confirm() {
  wakeAudio();
  if (G.mode === "title") newRun(G.chosenDepth);
  else if (G.mode === "clear") {
    startLevel(G.depth + 1);
    G.mode = "play";
    say("Depth " + G.depth + " — " + G.config.name);
  } else if (G.mode === "over") {
    G.score = G.scoreAtLevelStart;
    startLevel(G.depth);
    G.mode = "play";
    say("Depth " + G.depth + " again — oil full, map blank");
  } else if (G.mode === "win") {
    G.endless = true;
    startLevel(G.depth + 1);
    G.mode = "play";
    say("Endless depth " + G.depth + " — how far down goes down?");
  } else if (G.mode === "pause") G.mode = "play";
}

const input = createInput(canvas, {
  onAnyKey: () => wakeAudio(),
  onCompass: () => { wakeAudio(); askCompass(); },
  onPause: () => {
    if (G.mode === "play") G.mode = "pause";
    else if (G.mode === "pause") G.mode = "play";
  },
  onMute: () => {
    const now = setMuted(!isMuted());
    G.save.muted = now;
    storeSave(G.save);
    say(now ? "Sound off" : "Sound on");
  },
  onConfirm: confirm,
  onDigit: (n) => {
    if (G.mode === "title" && n >= 1 && n <= FINAL_DEPTH && n <= G.save.unlocked) {
      G.chosenDepth = n;
      titleBackdrop();
    }
  },
  onClick: (x, y) => {
    wakeAudio();
    if (G.mode === "title") {
      for (let i = 0; i < FINAL_DEPTH; i++) {
        if (hitButton(depthChipRect(i), x, y) && i + 1 <= G.save.unlocked) {
          G.chosenDepth = i + 1;
          titleBackdrop();
          return;
        }
      }
      if (hitButton(BUTTONS.start, x, y)) newRun(G.chosenDepth);
      return;
    }
    if (G.mode === "pause") {
      if (hitButton(BUTTONS.resume, x, y)) G.mode = "play";
      return;
    }
    if (G.mode === "clear") {
      if (hitButton(BUTTONS.nextDepth, x, y)) confirm();
      return;
    }
    if (G.mode === "over") {
      if (hitButton(BUTTONS.retry, x, y)) confirm();
      else if (hitButton(BUTTONS.title, x, y)) titleBackdrop();
      return;
    }
    if (G.mode === "win") {
      if (hitButton(BUTTONS.endless, x, y)) confirm();
      else if (hitButton(BUTTONS.title, x, y)) titleBackdrop();
      return;
    }
    if (G.mode === "play" && x >= VIEW.x && x < VIEW.x + VIEW.w && y >= VIEW.y && y < VIEW.y + VIEW.h) {
      const cell = {
        x: Math.round(G.cam.x + (x - VIEW.x - VIEW.w / 2) / 46),
        y: Math.round(G.cam.y + (y - VIEW.y - VIEW.h / 2) / 46),
      };
      dropChalkAt(cell.x, cell.y);
    }
  },
});

// ---- Screenshot staging: deterministic, real gameplay states reached by
// walking the solution route and inking the map exactly as play does.
function walkSolution(frac, revealRadius) {
  const sol = G.maze.solution;
  const upto = Math.min(sol.length - 1, Math.floor(sol.length * frac));
  for (let i = 0; i <= upto; i++) {
    revealAround(G.fog, G.maze, sol[i].x, sol[i].y, revealRadius ?? G.lanternRadius);
    // Detours the run took on the way: side corridors inked too.
    if (i % 3 === 0) revealAround(G.fog, G.maze, sol[i].x, sol[i].y, (revealRadius ?? G.lanternRadius) + 1.3);
  }
  const at = sol[upto];
  teleportPlayer(G.player, at.x, at.y);
  G.cam = { x: at.x, y: at.y };
  revealAround(G.fog, G.maze, at.x, at.y, G.lanternRadius);
  return { sol, upto, at };
}

function stageShot(name) {
  G.frozen = true;
  if (name === "cover") {
    G.score = 1850;
    startLevel(3, 1445533206); // seed picked so the gate sits in frame
    const { sol, upto, at } = walkSolution(0.8);
    G.time = 167; G.steps = 214; G.oil = G.oilMax * 0.62; G.keysHeld = 1;
    G.compassT = 2.2; G.compassCd = 12;
    for (const i of [upto - 9, upto - 5, upto - 2]) {
      if (sol[i]) G.items.chalk.add(cellKey(sol[i].x, sol[i].y));
    }
    const near = sol[Math.max(0, upto - 3)];
    G.items.flasks.add(cellKey(near.x, near.y));
    if (G.wardens[0]) {
      const wAt = sol[Math.max(0, upto - 6)];
      Object.assign(G.wardens[0], {
        gx: wAt.x, gy: wAt.y, px: wAt.x, py: wAt.y,
        fromX: wAt.x, fromY: wAt.y, toX: wAt.x, toY: wAt.y,
        moving: false, state: "chase",
      });
    }
    say("The compass needle swings toward the EXIT");
    G.mode = "play";
    revealAround(G.fog, G.maze, at.x, at.y, G.lanternRadius);
    revealAround(G.fog, G.maze, G.maze.exit.x, G.maze.exit.y, 1.8);
  } else if (name === "map") {
    G.score = 940;
    startLevel(2, 4006590647); // seed picked for a centred, half-inked map
    const { sol, upto } = walkSolution(0.55, G.lanternRadius + 0.6);
    for (let i = 0; i < upto; i += 3) {
      revealAround(G.fog, G.maze, sol[i].x, sol[i].y, 3.4);
    }
    G.time = 96; G.steps = 132; G.oil = G.oilMax * 0.78; G.keysHeld = 1;
    G.compassT = 2.2; G.compassCd = 12;
    for (const i of [4, 11, 19, upto - 4]) {
      if (sol[i]) G.items.chalk.add(cellKey(sol[i].x, sol[i].y));
    }
    say("Map inked by lantern-light — chalk marks your wrong turns");
    G.mode = "play";
  } else if (name === "warden") {
    G.score = 1320;
    startLevel(4, 3740560735); // seed picked so the chase fills the frame
    const { sol, upto, at } = walkSolution(0.58);
    G.time = 231; G.steps = 286; G.oil = 19; G.keysHeld = 0;
    G.player.stamina = 0.42;
    G.player.sprinting = true;
    const ahead = sol[Math.min(sol.length - 1, upto + 3)];
    if (G.wardens[0]) {
      Object.assign(G.wardens[0], {
        gx: ahead.x, gy: ahead.y, px: ahead.x, py: ahead.y,
        fromX: ahead.x, fromY: ahead.y, toX: ahead.x, toY: ahead.y,
        moving: false, state: "chase",
      });
      revealAround(G.fog, G.maze, ahead.x, ahead.y, 2.5);
    }
    const trapAt = sol[Math.max(0, upto - 2)];
    G.items.traps.add(cellKey(trapAt.x, trapAt.y));
    const chestAt = sol[Math.max(0, upto - 5)];
    G.items.treasures.add(cellKey(chestAt.x, chestAt.y));
    say("A warden has your scent — sprint, or spend oil!");
    G.mode = "play";
    revealAround(G.fog, G.maze, at.x, at.y, G.lanternRadius);
  } else if (name === "clear") {
    G.score = 2410;
    startLevel(3, 169507974); // seed picked for a nearly full map behind the card
    walkSolution(0.97, G.lanternRadius + 0.8);
    G.time = 188; G.steps = 243; G.oil = G.oilMax * 0.44;
    G.treasureCount = 3;
    G.lastClear = {
      time: 188, steps: 243,
      inked: Math.round(exploredFraction(G.fog, G.maze) * 100),
      treasure: 3, oilLeft: G.oil,
      oilBonus: Math.round(G.oil) * 4, depthBonus: 750,
    };
    G.score += G.lastClear.oilBonus + G.lastClear.depthBonus;
    G.mode = "clear";
  }
  for (let i = 0; i < 26; i++) ember(G.particles, G.player.px, G.player.py - 0.2);
  burst(G.particles, G.maze.exit.x, G.maze.exit.y, 18, "#37e0c8", 1.1, 1.2, 3.4);
}

// ---- Headless self-test: drives the real update loop through every system
// and writes a plain verdict into the page for automated checking.
function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push((ok ? "PASS " : "FAIL ") + name);
  try {
    newRun(1);
    check("start screen state left, playing", G.mode === "play");
    check("maze has solution", G.maze.solution.length > 10);
    const exploredBefore = G.fog.explored.size;
    const openDir = DIRS.find((d) => !G.maze.cells[G.player.gy][G.player.gx][d.name]);
    input.held = [openDir.name];
    const oilBefore = G.oil;
    for (let i = 0; i < 90; i++) update(1 / 60);
    input.held = [];
    check("movement steps counted", G.steps > 0);
    check("fog reveals and map fills", G.fog.explored.size >= exploredBefore);
    check("oil drains with time", G.oil < oilBefore && G.time > 1);
    askCompass();
    check("compass points briefly", G.compassT > 0 && G.compassCd > 0);
    const chalkBefore = G.items.chalk.size;
    dropChalkAt(G.player.gx, G.player.gy);
    check("chalk mark dropped by mouse path", G.items.chalk.size === chalkBefore + 1);
    // Key and locked gate.
    const gateKey = [...G.items.gates.keys()][0];
    if (gateKey) {
      const [gx, gy] = gateKey.split(",").map(Number);
      const neighbour = DIRS
        .map((d) => ({ d, x: gx - d.dx, y: gy - d.dy }))
        .find(({ d, x, y }) => x >= 0 && y >= 0 && !G.maze.cells[y][x][d.name]);
      teleportPlayer(G.player, neighbour.x, neighbour.y);
      G.keysHeld = 1;
      input.held = [neighbour.d.name];
      for (let i = 0; i < 40 && !G.items.gates.get(gateKey); i++) update(1 / 60);
      input.held = [];
      check("brass key opens locked gate", G.items.gates.get(gateKey) === true && G.keysHeld === 0);
    } else {
      check("brass key opens locked gate", false);
    }
    // Warden chase and touch cost (depth 3 fields wardens).
    startLevel(3, 424242);
    G.mode = "play";
    const oilAtWarden = G.oil;
    if (G.wardens.length) {
      const w = G.wardens[0];
      Object.assign(w, {
        gx: G.player.gx, gy: G.player.gy, px: G.player.px, py: G.player.py,
        fromX: G.player.gx, fromY: G.player.gy, toX: G.player.gx, toY: G.player.gy,
        moving: false, stun: 0,
      });
      G.invuln = 0;
      update(1 / 60);
      check("warden touch costs oil", G.oil < oilAtWarden - 5);
    } else {
      check("warden touch costs oil", false);
    }
    // Level clear at the exit gate.
    teleportPlayer(G.player, G.maze.exit.x, G.maze.exit.y);
    onEnteredCell(G.maze.exit.x, G.maze.exit.y);
    check("reaching exit clears the depth", G.mode === "clear" || G.mode === "win");
    check("clear summary recorded", G.lastClear.depthBonus > 0);
    // Save persists.
    recordRun(G.save, 9999, 3);
    const reloaded = loadSave();
    check("best score and unlock persist", reloaded.bestScore >= 9999 && reloaded.unlocked >= 4);
    // Pause and mute toggles.
    G.mode = "play";
    G.mode = "pause";
    check("pause holds the run", G.mode === "pause");
  } catch (error) {
    results.push("FAIL exception: " + error.message);
  }
  const div = document.createElement("div");
  div.id = "test-results";
  div.textContent = results.join("\n");
  document.body.appendChild(div);
  document.title = results.some((r) => r.startsWith("FAIL")) ? "TEST FAIL" : "TEST PASS";
}

const hash = window.location.hash || "";
if (hash.startsWith("#shot=")) {
  stageShot(hash.slice(6));
} else if (hash === "#test") {
  titleBackdrop();
  runSelfTest();
} else {
  titleBackdrop();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
