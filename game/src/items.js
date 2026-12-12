// items.js — what waits in the dark: oil flasks, brass keys, locked shortcut
// gates, dead-end treasure and spike traps. Placement keeps the maze honest:
// every gate's key sits in ground reachable without opening that gate, and
// treasure and traps reward (or punish) exploring dead ends.

import { bfsDistances, cellKey, deadEnds, mulberry32, shuffled } from "./maze-gen.js";

export function placeItems(maze, config, seed) {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const items = {
    flasks: new Set(),
    keys: new Set(),
    treasures: new Set(),
    traps: new Set(),
    gates: new Map(), // "x,y" -> true once opened
    chalk: new Set(),
  };
  const taken = new Set([cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y)]);
  const solutionSet = new Set(maze.solution.map((c) => cellKey(c.x, c.y)));

  placeGatesAndKeys(maze, config, rand, items, taken, solutionSet);

  const ends = shuffled(
    deadEnds(maze).filter((c) => !taken.has(cellKey(c.x, c.y))),
    rand,
  );
  for (const cell of ends) {
    if (items.treasures.size < config.treasures) {
      items.treasures.add(cellKey(cell.x, cell.y));
      taken.add(cellKey(cell.x, cell.y));
    } else if (items.traps.size < config.traps && rand() < 0.75) {
      items.traps.add(cellKey(cell.x, cell.y));
      taken.add(cellKey(cell.x, cell.y));
    }
  }

  const dist = bfsDistances(maze.cells, maze.w, maze.h, maze.start, null);
  const spread = shuffled(
    [...dist.entries()]
      .filter(([k, d]) => d > 5 && !taken.has(k))
      .map(([k]) => k),
    rand,
  );
  for (const k of spread) {
    if (items.flasks.size >= config.flasks) break;
    if (tooClose(items.flasks, k, 4)) continue;
    items.flasks.add(k);
    taken.add(k);
  }
  // Any traps still owed go on ordinary corridor cells off the solution.
  for (const k of spread) {
    if (items.traps.size >= config.traps) break;
    if (taken.has(k) || solutionSet.has(k)) continue;
    items.traps.add(k);
    taken.add(k);
  }
  return items;
}

function placeGatesAndKeys(maze, config, rand, items, taken, solutionSet) {
  const sol = maze.solution;
  for (let g = 0; g < config.gates; g++) {
    // Gates sit on the solution route: opening one is the short way through,
    // walking round the long way is always possible but burns oil.
    const at = Math.floor(sol.length * (0.45 + g * 0.18));
    let gateCell = null;
    for (let i = at; i < sol.length - 2 && !gateCell; i++) {
      const k = cellKey(sol[i].x, sol[i].y);
      if (!taken.has(k)) gateCell = sol[i];
    }
    if (!gateCell) continue;
    const gateKey = cellKey(gateCell.x, gateCell.y);
    items.gates.set(gateKey, false);
    taken.add(gateKey);

    // The key must be reachable with every gate so far still locked.
    const locked = new Set([...items.gates.entries()].filter(([, open]) => !open).map(([k]) => k));
    const reach = bfsDistances(maze.cells, maze.w, maze.h, maze.start, locked);
    const keySpots = shuffled(
      [...reach.entries()]
        .filter(([k, d]) => d > 4 && !taken.has(k) && !solutionSet.has(k))
        .map(([k]) => k),
      rand,
    );
    const fallback = shuffled(
      [...reach.entries()].filter(([k, d]) => d > 3 && !taken.has(k)).map(([k]) => k),
      rand,
    );
    const spot = keySpots[0] || fallback[0];
    if (spot) {
      items.keys.add(spot);
      taken.add(spot);
    } else {
      // No honest key spot: leave the gate open rather than seal the maze.
      items.gates.set(gateKey, true);
    }
  }
}

function tooClose(set, key, minDist) {
  const [x, y] = key.split(",").map(Number);
  for (const k of set) {
    const [ox, oy] = k.split(",").map(Number);
    if (Math.abs(ox - x) + Math.abs(oy - y) < minDist) return true;
  }
  return false;
}

export function closedGateCells(items) {
  const out = new Set();
  for (const [k, open] of items.gates) if (!open) out.add(k);
  return out;
}

export function toggleChalk(items, x, y, limit) {
  const k = cellKey(x, y);
  if (items.chalk.has(k)) {
    items.chalk.delete(k);
    return "erased";
  }
  if (items.chalk.size >= limit) return "full";
  items.chalk.add(k);
  return "marked";
}
