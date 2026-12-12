// player.js — the lantern-bearer. Smooth interpolated grid movement with a
// buffered turn, so a key pressed a hair early still takes the corner.

import { DIRS, cellKey } from "./maze-gen.js";

export function createPlayer(start) {
  return {
    gx: start.x,
    gy: start.y,
    px: start.x,
    py: start.y,
    fromX: start.x,
    fromY: start.y,
    toX: start.x,
    toY: start.y,
    moveT: 1,
    facing: "e",
    moving: false,
    buffered: null,
    stamina: 1,
    sprinting: false,
    stepPhase: 0,
  };
}

const dirByName = (name) => DIRS.find((d) => d.name === name);

// Can the player enter the neighbouring cell? Returns "open", "wall",
// "gate" (locked shortcut) so main can answer with sound and messages.
export function probeMove(maze, items, x, y, dirName) {
  const d = dirByName(dirName);
  if (maze.cells[y][x][dirName]) return "wall";
  const nx = x + d.dx;
  const ny = y + d.dy;
  const gate = items.gates.get(cellKey(nx, ny));
  if (gate === false) return "gate";
  return "open";
}

// Advances movement; returns events main reacts to (entered cell, bumped...).
export function updatePlayer(player, maze, items, heldDir, wantSprint, dt) {
  const events = [];
  player.sprinting = Boolean(wantSprint && player.stamina > 0.02 && player.moving);
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - dt * 0.34);
  else player.stamina = Math.min(1, player.stamina + dt * 0.22);

  if (heldDir) player.buffered = heldDir;

  if (!player.moving) {
    const dir = player.buffered;
    if (dir) {
      player.facing = dir;
      const probe = probeMove(maze, items, player.gx, player.gy, dir);
      if (probe === "open") {
        const d = dirByName(dir);
        player.fromX = player.gx;
        player.fromY = player.gy;
        player.toX = player.gx + d.dx;
        player.toY = player.gy + d.dy;
        player.moveT = 0;
        player.moving = true;
        player.buffered = null;
      } else {
        events.push({ type: probe === "gate" ? "gateBlocked" : "bump", dir });
        player.buffered = null;
      }
    }
  }

  if (player.moving) {
    const speed = player.sprinting ? 8.4 : 5.4; // cells per second
    player.moveT += dt * speed;
    player.stepPhase += dt * speed * 2;
    const t = Math.min(1, player.moveT);
    const eased = t * t * (3 - 2 * t) * 0.25 + t * 0.75;
    player.px = player.fromX + (player.toX - player.fromX) * eased;
    player.py = player.fromY + (player.toY - player.fromY) * eased;
    if (player.moveT >= 1) {
      player.gx = player.toX;
      player.gy = player.toY;
      player.px = player.gx;
      player.py = player.gy;
      player.moving = false;
      events.push({ type: "entered", x: player.gx, y: player.gy });
      // Chain straight into a buffered or still-held direction: no dead stop.
      if (heldDir || player.buffered) {
        const next = updatePlayer(player, maze, items, heldDir, wantSprint, 0);
        events.push(...next);
      }
    }
  }
  return events;
}

export function teleportPlayer(player, x, y) {
  player.gx = player.px = player.fromX = player.toX = x;
  player.gy = player.py = player.fromY = player.toY = y;
  player.moving = false;
  player.moveT = 1;
}
