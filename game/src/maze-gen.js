// maze-gen.js — seeded procedural mazes: recursive backtracker, braided loops,
// breadth-first distances and solution paths. Pure data, no drawing.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { name: "n", dx: 0, dy: -1, opp: "s" },
  { name: "e", dx: 1, dy: 0, opp: "w" },
  { name: "s", dx: 0, dy: 1, opp: "n" },
  { name: "w", dx: -1, dy: 0, opp: "e" },
];

export const cellKey = (x, y) => x + "," + y;
export const parseKey = (k) => k.split(",").map(Number);

function blankCells(w, h) {
  const cells = [];
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) row.push({ n: true, e: true, s: true, w: true });
    cells.push(row);
  }
  return cells;
}

// Recursive backtracker carves a perfect maze, then braiding knocks out extra
// walls at dead ends so loops exist: wrong turns cost oil, not the whole run.
export function generateMaze(w, h, seed, braidChance) {
  const rand = mulberry32(seed);
  const cells = blankCells(w, h);
  const seen = new Set([cellKey(0, 0)]);
  const stack = [{ x: 0, y: 0 }];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen.has(cellKey(nx, ny));
    });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rand() * options.length)];
    const nx = cur.x + d.dx;
    const ny = cur.y + d.dy;
    cells[cur.y][cur.x][d.name] = false;
    cells[ny][nx][d.opp] = false;
    seen.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
  braid(cells, w, h, rand, braidChance);
  const start = { x: 0, y: h - 1 };
  const dist = bfsDistances(cells, w, h, start, null);
  const exit = farthestCell(dist, w, h);
  const solution = pathBetween(cells, w, h, start, exit, null);
  return { w, h, cells, start, exit, solution, seed };
}

function braid(cells, w, h, rand, chance) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const open = DIRS.filter((d) => !cells[y][x][d.name]).length;
      if (open !== 1 || rand() > chance) continue;
      const closed = DIRS.filter((d) => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        return cells[y][x][d.name] && nx >= 0 && ny >= 0 && nx < w && ny < h;
      });
      if (!closed.length) continue;
      const d = closed[Math.floor(rand() * closed.length)];
      cells[y][x][d.name] = false;
      cells[y + d.dy][x + d.dx][d.opp] = false;
    }
  }
}

// blocked: optional Set of "x,y" cells that may not be entered (locked gates).
export function bfsDistances(cells, w, h, from, blocked) {
  const dist = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d0 = dist.get(cellKey(cur.x, cur.y));
    for (const d of DIRS) {
      if (cells[cur.y][cur.x][d.name]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const k = cellKey(nx, ny);
      if (dist.has(k) || (blocked && blocked.has(k))) continue;
      dist.set(k, d0 + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function pathBetween(cells, w, h, from, to, blocked) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const prev = new Map([[cellKey(from.x, from.y), null]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const d of DIRS) {
      if (cells[cur.y][cur.x][d.name]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const k = cellKey(nx, ny);
      if (prev.has(k) || (blocked && blocked.has(k))) continue;
      prev.set(k, cur);
      if (nx === to.x && ny === to.y) {
        const path = [{ x: nx, y: ny }];
        let p = cur;
        while (p) {
          path.unshift({ x: p.x, y: p.y });
          p = prev.get(cellKey(p.x, p.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function farthestCell(dist, w, h) {
  let best = { x: w - 1, y: 0 };
  let bestD = -1;
  for (const [k, d] of dist) {
    if (d > bestD) {
      bestD = d;
      const [x, y] = parseKey(k);
      best = { x, y };
    }
  }
  return best;
}

export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      const open = DIRS.filter((d) => !maze.cells[y][x][d.name]).length;
      if (open === 1) out.push({ x, y });
    }
  }
  return out;
}

export function shuffled(list, rand) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Stable per-cell hash for decoration (cracks, stones) without storing state.
export function cellHash(x, y, seed) {
  let n = (x * 374761393 + y * 668265263 + seed * 974634211) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
