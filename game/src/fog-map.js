// fog-map.js — lantern light and memory. Light floods through open passages
// (so it bends a little round corners and stops at walls); every cell ever
// lit stays on the map dimly, which is how the map fills as you go.

import { DIRS, cellKey } from "./maze-gen.js";

export function createFog() {
  return { explored: new Set(), visible: new Set(), exitSeen: false };
}

// Dijkstra flood from the lantern: straight steps cost 1, the light budget is
// the lantern radius, so corridors around a corner glow faintly at the edge.
export function revealAround(fog, maze, cx, cy, radius) {
  fog.visible.clear();
  const budget = radius + 0.55;
  const cost = new Map([[cellKey(cx, cy), 0]]);
  const queue = [{ x: cx, y: cy, c: 0 }];
  while (queue.length) {
    let bi = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].c < queue[bi].c) bi = i;
    const cur = queue.splice(bi, 1)[0];
    const k = cellKey(cur.x, cur.y);
    if (cur.c > (cost.get(k) ?? Infinity)) continue;
    const straight = Math.hypot(cur.x - cx, cur.y - cy);
    if (straight <= radius + 0.4) {
      fog.visible.add(k);
      fog.explored.add(k);
    }
    for (const d of DIRS) {
      if (maze.cells[cur.y][cur.x][d.name]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const nc = cur.c + 1;
      if (nc > budget) continue;
      const nk = cellKey(nx, ny);
      if (nc < (cost.get(nk) ?? Infinity)) {
        cost.set(nk, nc);
        queue.push({ x: nx, y: ny, c: nc });
      }
    }
  }
  if (fog.explored.has(cellKey(maze.exit.x, maze.exit.y))) fog.exitSeen = true;
  return fog.visible.size;
}

export function exploredFraction(fog, maze) {
  return fog.explored.size / (maze.w * maze.h);
}

export function isVisible(fog, x, y) {
  return fog.visible.has(cellKey(x, y));
}

export function isExplored(fog, x, y) {
  return fog.explored.has(cellKey(x, y));
}
