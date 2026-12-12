// wardens.js — the tall things that patrol the deep. A warden wanders its
// beat until the lantern comes within earshot, then it hunts along real
// shortest paths; touching one costs oil and score, never the whole run.

import { bfsDistances, cellKey, mulberry32, pathBetween } from "./maze-gen.js";
import { closedGateCells } from "./items.js";

export function createWardens(maze, config, seed) {
  const rand = mulberry32(seed ^ 0x51ab3);
  const dist = bfsDistances(maze.cells, maze.w, maze.h, maze.start, null);
  const far = [...dist.entries()]
    .filter(([, d]) => d > maze.solution.length * 0.45)
    .map(([k]) => k);
  const wardens = [];
  for (let i = 0; i < config.wardens && far.length; i++) {
    const k = far[Math.floor(rand() * far.length)];
    const [x, y] = k.split(",").map(Number);
    wardens.push({
      gx: x, gy: y, px: x, py: y,
      fromX: x, fromY: y, toX: x, toY: y,
      moveT: 1, moving: false,
      state: "patrol", path: [], stun: 0, phase: rand() * 6.28,
    });
  }
  return wardens;
}

export function updateWardens(wardens, maze, items, player, config, dt, rand) {
  const blocked = closedGateCells(items);
  for (const w of wardens) {
    w.phase += dt * 3;
    if (w.stun > 0) {
      w.stun -= dt;
      continue;
    }
    if (!w.moving) {
      const distToPlayer = pathBetween(
        maze.cells, maze.w, maze.h, { x: w.gx, y: w.gy },
        { x: player.gx, y: player.gy }, blocked,
      );
      const hunting = distToPlayer && distToPlayer.length - 1 <= 6;
      w.state = hunting ? "chase" : "patrol";
      let path = null;
      if (hunting) {
        path = distToPlayer;
      } else if (!w.path.length) {
        const tx = Math.floor(rand() * maze.w);
        const ty = Math.floor(rand() * maze.h);
        path = pathBetween(maze.cells, maze.w, maze.h, { x: w.gx, y: w.gy }, { x: tx, y: ty }, blocked);
        if (path) w.path = path.slice(1);
      }
      const next = hunting && path ? path[1] : w.path.shift();
      if (next) {
        w.fromX = w.gx;
        w.fromY = w.gy;
        w.toX = next.x;
        w.toY = next.y;
        w.moveT = 0;
        w.moving = true;
      }
    }
    if (w.moving) {
      const speed = config.wardenSpeed * (w.state === "chase" ? 1.35 : 0.8);
      w.moveT += dt * speed;
      const t = Math.min(1, w.moveT);
      w.px = w.fromX + (w.toX - w.fromX) * t;
      w.py = w.fromY + (w.toY - w.fromY) * t;
      if (w.moveT >= 1) {
        w.gx = w.toX;
        w.gy = w.toY;
        w.px = w.gx;
        w.py = w.gy;
        w.moving = false;
      }
    }
  }
}

export function wardenTouching(wardens, player) {
  for (const w of wardens) {
    if (w.stun > 0) continue;
    if (Math.hypot(w.px - player.px, w.py - player.py) < 0.55) return w;
  }
  return null;
}

export function stunWarden(warden, seconds) {
  warden.stun = seconds;
  warden.moving = false;
  warden.gx = Math.round(warden.px);
  warden.gy = Math.round(warden.py);
  warden.px = warden.gx;
  warden.py = warden.gy;
  warden.path = [];
  warden.state = "patrol";
}

export { cellKey };
