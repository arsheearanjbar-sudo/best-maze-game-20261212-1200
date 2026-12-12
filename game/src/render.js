// render.js — draws the maze world: stone floors, raised walls, fog of war,
// the glowing exit gate, items, chalk, wardens and the lantern-bearer.
// Everything is code-drawn on canvas; there are no image assets.

import { cellHash, cellKey } from "./maze-gen.js";
import { drawParticles } from "./particles.js";

export const VIEW = { x: 0, y: 64, w: 896, h: 656 };
export const CELL = 46;

export function cameraFor(G) {
  const viewW = VIEW.w / CELL;
  const viewH = VIEW.h / CELL;
  let cx = G.cam.x;
  let cy = G.cam.y;
  if (G.maze.w <= viewW) cx = (G.maze.w - 1) / 2;
  else cx = Math.min(Math.max(cx, viewW / 2 - 1.2), G.maze.w - viewW / 2 + 0.2);
  if (G.maze.h <= viewH) cy = (G.maze.h - 1) / 2;
  else cy = Math.min(Math.max(cy, viewH / 2 - 1.2), G.maze.h - viewH / 2 + 0.2);
  return { x: cx, y: cy };
}

export function makeProjector(G) {
  const cam = cameraFor(G);
  const shakeX = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 14 : 0;
  const shakeY = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 14 : 0;
  return {
    cam,
    toScreen(cx, cy) {
      return {
        x: VIEW.x + VIEW.w / 2 + (cx - cam.x) * CELL + shakeX,
        y: VIEW.y + VIEW.h / 2 + (cy - cam.y) * CELL + shakeY,
      };
    },
    toCell(sx, sy) {
      return {
        x: Math.round(cam.x + (sx - VIEW.x - VIEW.w / 2) / CELL),
        y: Math.round(cam.y + (sy - VIEW.y - VIEW.h / 2) / CELL),
      };
    },
  };
}

export function drawWorld(ctx, G, time) {
  const proj = makeProjector(G);
  const { maze, fog, palette } = G;
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.clip();
  ctx.fillStyle = "#04060c";
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  drawUnseenStars(ctx, G, proj);
  drawFloors(ctx, G, proj);
  drawChalkAndItems(ctx, G, proj, time);
  drawExitGate(ctx, G, proj, time);
  drawWalls(ctx, G, proj);
  for (const w of G.wardens) drawWarden(ctx, G, proj, w, time);
  drawPlayer(ctx, G, proj, time);
  drawParticles(ctx, G.particles, proj.toScreen, CELL);
  drawLanternLight(ctx, G, proj, time);
  if (G.compassT > 0) drawCompassArrow(ctx, G, proj, time);
  ctx.restore();
  ctx.strokeStyle = "#2b3d5c";
  ctx.lineWidth = 2;
  ctx.strokeRect(VIEW.x + 1, VIEW.y + 1, VIEW.w - 2, VIEW.h - 2);
  return proj;
}

function cellRange(G, proj) {
  const tl = proj.toCell(VIEW.x, VIEW.y);
  const br = proj.toCell(VIEW.x + VIEW.w, VIEW.y + VIEW.h);
  return {
    x0: Math.max(0, tl.x - 1), y0: Math.max(0, tl.y - 1),
    x1: Math.min(G.maze.w - 1, br.x + 1), y1: Math.min(G.maze.h - 1, br.y + 1),
  };
}

function drawUnseenStars(ctx, G, proj) {
  ctx.fillStyle = "rgba(140,165,210,0.13)";
  const r = cellRange(G, proj);
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      if (G.fog.explored.has(cellKey(x, y))) continue;
      const h = cellHash(x, y, G.maze.seed);
      if (h < 0.55) continue;
      const s = proj.toScreen(x + h - 0.5, y + ((h * 7) % 1) - 0.5);
      ctx.fillRect(s.x, s.y, 2, 2);
    }
  }
}

function drawFloors(ctx, G, proj) {
  const { maze, fog, palette, player } = G;
  const r = cellRange(G, proj);
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      const k = cellKey(x, y);
      if (!fog.explored.has(k)) continue;
      const s = proj.toScreen(x, y);
      const visible = fog.visible.has(k);
      const dist = Math.hypot(x - player.px, y - player.py);
      const warm = visible ? Math.max(0, 1 - dist / (G.lanternRadius + 1)) : 0;
      ctx.fillStyle = (x + y) % 2 === 0 ? palette.floor : palette.floorAlt;
      ctx.fillRect(s.x - CELL / 2, s.y - CELL / 2, CELL, CELL);
      if (warm > 0) {
        ctx.fillStyle = "rgba(255,176,66," + (warm * 0.20).toFixed(3) + ")";
        ctx.fillRect(s.x - CELL / 2, s.y - CELL / 2, CELL, CELL);
      }
      if (!visible) {
        ctx.fillStyle = "rgba(4,8,18,0.52)";
        ctx.fillRect(s.x - CELL / 2, s.y - CELL / 2, CELL, CELL);
      }
      // Deterministic cracks and pebbles so corridors feel hand-worn.
      const h = cellHash(x, y, maze.seed ^ 0x77);
      if (visible && h > 0.62) {
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s.x - 12 + h * 10, s.y + 8);
        ctx.lineTo(s.x - 2, s.y + 2 - h * 6);
        ctx.lineTo(s.x + 10, s.y + 9 - h * 8);
        ctx.stroke();
      }
      if (x === maze.start.x && y === maze.start.y) {
        ctx.strokeStyle = "rgba(255,209,102,0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,209,102,0.9)";
        ctx.font = "bold 9px Verdana, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("START", s.x, s.y + 26);
      }
    }
  }
}

function drawWalls(ctx, G, proj) {
  const { maze, fog, palette } = G;
  const r = cellRange(G, proj);
  const thick = 12;
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      const k = cellKey(x, y);
      if (!fog.explored.has(k)) continue;
      const visible = fog.visible.has(k);
      const cell = maze.cells[y][x];
      const s = proj.toScreen(x, y);
      const segs = [];
      if (cell.n) segs.push([s.x - CELL / 2 - thick / 2, s.y - CELL / 2 - thick / 2, CELL + thick, thick]);
      if (cell.s) segs.push([s.x - CELL / 2 - thick / 2, s.y + CELL / 2 - thick / 2, CELL + thick, thick]);
      if (cell.w) segs.push([s.x - CELL / 2 - thick / 2, s.y - CELL / 2 - thick / 2, thick, CELL + thick]);
      if (cell.e) segs.push([s.x + CELL / 2 - thick / 2, s.y - CELL / 2 - thick / 2, thick, CELL + thick]);
      for (const [wx, wy, ww, wh] of segs) {
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.fillRect(wx, wy + 4, ww, wh);
        ctx.fillStyle = visible ? palette.wall : shade(palette.wall, 0.45);
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = visible ? palette.wallTop : shade(palette.wallTop, 0.4);
        if (ww > wh) ctx.fillRect(wx, wy, ww, 3.5);
        else ctx.fillRect(wx, wy, 3.5, wh);
      }
    }
  }
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return "rgb(" + r + "," + g + "," + b + ")";
}

function drawChalkAndItems(ctx, G, proj, time) {
  const { items, fog } = G;
  const bob = Math.sin(time * 3.2) * 2.2;
  for (const k of items.chalk) {
    const [x, y] = k.split(",").map(Number);
    if (!fog.explored.has(k)) continue;
    const s = proj.toScreen(x, y);
    ctx.strokeStyle = "rgba(240,246,255,0.92)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(s.x - 8, s.y - 8);
    ctx.lineTo(s.x + 8, s.y + 8);
    ctx.moveTo(s.x + 8, s.y - 8);
    ctx.lineTo(s.x - 8, s.y + 8);
    ctx.stroke();
  }
  for (const k of items.flasks) drawItem(ctx, G, proj, k, (s, dim) => {
    glowDot(ctx, s, 17, "rgba(255,176,66,", dim);
    ctx.fillStyle = dim ? "#7a5a28" : "#ffb042";
    roundRect(ctx, s.x - 6, s.y - 4 + bob * 0.4, 12, 15, 5);
    ctx.fill();
    ctx.fillStyle = dim ? "#5c451f" : "#c77f1f";
    ctx.fillRect(s.x - 3, s.y - 11 + bob * 0.4, 6, 8);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillRect(s.x - 4, s.y - 1 + bob * 0.4, 3, 9);
  });
  for (const k of items.keys) drawItem(ctx, G, proj, k, (s, dim) => {
    glowDot(ctx, s, 18, "rgba(255,209,102,", dim);
    ctx.strokeStyle = dim ? "#8a732e" : "#ffd166";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x - 6, s.y - 5 + bob * 0.5, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x - 2, s.y - 1 + bob * 0.5);
    ctx.lineTo(s.x + 11, s.y + 10 + bob * 0.5);
    ctx.moveTo(s.x + 6, s.y + 6 + bob * 0.5);
    ctx.lineTo(s.x + 11, s.y + 2 + bob * 0.5);
    ctx.stroke();
  });
  for (const k of items.treasures) drawItem(ctx, G, proj, k, (s, dim) => {
    glowDot(ctx, s, 20, "rgba(55,224,200,", dim);
    ctx.fillStyle = dim ? "#4a3520" : "#7a4a21";
    roundRect(ctx, s.x - 13, s.y - 4, 26, 15, 3);
    ctx.fill();
    ctx.fillStyle = dim ? "#5c4326" : "#9c6228";
    roundRect(ctx, s.x - 13, s.y - 12 + bob * 0.3, 26, 10, 5);
    ctx.fill();
    ctx.fillStyle = dim ? "#1d6b5f" : "#37e0c8";
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 16 + bob * 0.3);
    ctx.lineTo(s.x + 6, s.y - 7 + bob * 0.3);
    ctx.lineTo(s.x, s.y + 1 + bob * 0.3);
    ctx.lineTo(s.x - 6, s.y - 7 + bob * 0.3);
    ctx.closePath();
    ctx.fill();
  });
  for (const k of items.traps) {
    if (!fog.visible.has(k)) continue;
    const [x, y] = k.split(",").map(Number);
    const s = proj.toScreen(x, y);
    ctx.fillStyle = "rgba(200,215,235,0.85)";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * 11 - 5, s.y + 11);
      ctx.lineTo(s.x + i * 11, s.y - 8);
      ctx.lineTo(s.x + i * 11 + 5, s.y + 11);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,90,90,0.9)";
    ctx.font = "bold 10px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TRAP", s.x, s.y + 24);
  }
  for (const [k, open] of items.gates) {
    if (!fog.explored.has(k)) continue;
    const [x, y] = k.split(",").map(Number);
    const s = proj.toScreen(x, y);
    const dim = !fog.visible.has(k);
    ctx.globalAlpha = dim ? 0.55 : 1;
    if (open) {
      ctx.strokeStyle = "#8a732e";
      ctx.lineWidth = 4;
      ctx.strokeRect(s.x - 17, s.y - 17, 34, 34);
    } else {
      ctx.fillStyle = "#3a2c14";
      ctx.fillRect(s.x - 19, s.y - 19, 38, 38);
      ctx.fillStyle = "#c9973f";
      for (let i = -1; i <= 1; i++) ctx.fillRect(s.x + i * 12 - 2.5, s.y - 19, 5, 38);
      ctx.fillRect(s.x - 19, s.y - 3, 38, 6);
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3a2c14";
      ctx.beginPath();
      ctx.arc(s.x, s.y - 1, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(s.x - 1.4, s.y, 2.8, 5);
      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 9px Verdana, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("LOCKED", s.x, s.y - 24);
    }
    ctx.globalAlpha = 1;
  }
}

function drawItem(ctx, G, proj, k, painter) {
  if (!G.fog.explored.has(k)) return;
  const [x, y] = k.split(",").map(Number);
  painter(proj.toScreen(x, y), !G.fog.visible.has(k));
}

function glowDot(ctx, s, radius, rgbaPrefix, dim) {
  const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, radius);
  grad.addColorStop(0, rgbaPrefix + (dim ? "0.14)" : "0.42)"));
  grad.addColorStop(1, rgbaPrefix + "0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawExitGate(ctx, G, proj, time) {
  const { maze, fog, palette } = G;
  const k = cellKey(maze.exit.x, maze.exit.y);
  if (!fog.explored.has(k)) return;
  const s = proj.toScreen(maze.exit.x, maze.exit.y);
  const dim = !fog.visible.has(k);
  const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;
  ctx.save();
  ctx.globalAlpha = dim ? 0.6 : 1;
  glowDot(ctx, s, 46 * pulse, "rgba(55,224,200,", dim);
  // Stone pillars and lintel.
  ctx.fillStyle = dim ? shade(palette.wall, 0.5) : palette.wall;
  ctx.fillRect(s.x - 20, s.y - 20, 8, 40);
  ctx.fillRect(s.x + 12, s.y - 20, 8, 40);
  ctx.fillRect(s.x - 22, s.y - 26, 44, 9);
  ctx.fillStyle = dim ? shade(palette.wallTop, 0.5) : palette.wallTop;
  ctx.fillRect(s.x - 22, s.y - 26, 44, 3);
  // Portal sheet.
  const grad = ctx.createLinearGradient(s.x, s.y - 18, s.x, s.y + 20);
  grad.addColorStop(0, "#a7fff2");
  grad.addColorStop(0.55, "#37e0c8");
  grad.addColorStop(1, "#0e7d74");
  ctx.fillStyle = grad;
  ctx.globalAlpha = (dim ? 0.5 : 0.92) * pulse;
  roundRect(ctx, s.x - 12, s.y - 17, 24, 37, 10);
  ctx.fill();
  ctx.globalAlpha = dim ? 0.6 : 1;
  ctx.fillStyle = "#063f3a";
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", s.x, s.y + 4);
  // Beacon chevron so the way out reads at a glance.
  ctx.fillStyle = "#37e0c8";
  const bobY = Math.sin(time * 4) * 3;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 34 + bobY);
  ctx.lineTo(s.x - 8, s.y - 44 + bobY);
  ctx.lineTo(s.x + 8, s.y - 44 + bobY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, G, proj, time) {
  const p = G.player;
  const s = proj.toScreen(p.px, p.py);
  const bob = p.moving ? Math.abs(Math.sin(p.stepPhase * 3.1)) * 2.4 : Math.sin(time * 2.2) * 0.8;
  ctx.save();
  if (G.invuln > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 15, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(s.x, s.y - 16, s.x, s.y + 16);
  cloak.addColorStop(0, "#e8b34b");
  cloak.addColorStop(1, "#9c6228");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 17 - bob);
  ctx.quadraticCurveTo(s.x + 14, s.y - 4 - bob, s.x + 12, s.y + 15);
  ctx.quadraticCurveTo(s.x, s.y + 19, s.x - 12, s.y + 15);
  ctx.quadraticCurveTo(s.x - 14, s.y - 4 - bob, s.x, s.y - 17 - bob);
  ctx.fill();
  // Hood and shadowed face.
  ctx.fillStyle = "#6e451a";
  ctx.beginPath();
  ctx.arc(s.x, s.y - 11 - bob, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1c1410";
  ctx.beginPath();
  ctx.arc(s.x, s.y - 10 - bob, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(s.x - 3.4, s.y - 11.4 - bob, 2.2, 2.2);
  ctx.fillRect(s.x + 1.4, s.y - 11.4 - bob, 2.2, 2.2);
  // The lantern itself, swung toward the facing direction.
  const swing = { n: [10, -14], e: [16, -2], s: [10, 8], w: [-16, -2] }[p.facing];
  const lx = s.x + swing[0];
  const ly = s.y + swing[1] - bob + Math.sin(time * 5) * 1.2;
  glowDot(ctx, { x: lx, y: ly }, 30, "rgba(255,176,66,", false);
  ctx.strokeStyle = "#2c1e0e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x + swing[0] * 0.4, s.y - 2 - bob);
  ctx.lineTo(lx, ly - 6);
  ctx.stroke();
  ctx.fillStyle = "#ffb042";
  roundRect(ctx, lx - 4.5, ly - 6, 9, 12, 3);
  ctx.fill();
  ctx.fillStyle = "#fff3d6";
  ctx.fillRect(lx - 2, ly - 3, 4, 6);
  ctx.restore();
}

function drawWarden(ctx, G, proj, w, time) {
  const k = cellKey(Math.round(w.px), Math.round(w.py));
  if (!G.fog.visible.has(k) && Math.hypot(w.px - G.player.px, w.py - G.player.py) > G.lanternRadius) return;
  const s = proj.toScreen(w.px, w.py);
  const sway = Math.sin(w.phase) * 2.4;
  const chase = w.state === "chase" && w.stun <= 0;
  ctx.save();
  if (chase) glowDot(ctx, s, 40, "rgba(255,60,60,", false);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 18, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createLinearGradient(s.x, s.y - 26, s.x, s.y + 20);
  body.addColorStop(0, w.stun > 0 ? "#3d4457" : "#141a2c");
  body.addColorStop(1, "rgba(8,10,20,0.92)");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(s.x + sway * 0.4, s.y - 27);
  ctx.quadraticCurveTo(s.x + 15, s.y - 12, s.x + 12, s.y + 12);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(s.x + 9 - i * 6, s.y + 19 - (i % 2) * 6);
    ctx.lineTo(s.x + 6 - i * 6, s.y + 13);
  }
  ctx.quadraticCurveTo(s.x - 15, s.y - 12, s.x + sway * 0.4, s.y - 27);
  ctx.fill();
  // Long arms.
  ctx.strokeStyle = "#10162a";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(s.x - 10, s.y - 8);
  ctx.quadraticCurveTo(s.x - 19, s.y + 4 + sway, s.x - 16, s.y + 15 + sway);
  ctx.moveTo(s.x + 10, s.y - 8);
  ctx.quadraticCurveTo(s.x + 19, s.y + 4 - sway, s.x + 16, s.y + 15 - sway);
  ctx.stroke();
  // Eyes: the tell that it has seen you.
  const eyeR = chase ? 3.4 : 2.3;
  ctx.fillStyle = chase ? "#ff4040" : "#ff8a5c";
  ctx.beginPath();
  ctx.arc(s.x - 4.6 + sway * 0.4, s.y - 19, eyeR, 0, Math.PI * 2);
  ctx.arc(s.x + 4.6 + sway * 0.4, s.y - 19, eyeR, 0, Math.PI * 2);
  ctx.fill();
  if (chase) {
    ctx.fillStyle = "#ff4040";
    ctx.font = "bold 15px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", s.x, s.y - 36 + Math.sin(time * 6) * 2);
  }
  if (w.stun > 0) {
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 13px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("* * *", s.x, s.y - 34);
  }
  ctx.restore();
}

function drawLanternLight(ctx, G, proj, time) {
  const s = proj.toScreen(G.player.px, G.player.py);
  const flicker = 1 + Math.sin(time * 11) * 0.018 + Math.sin(time * 23.7) * 0.012;
  const radius = (G.lanternRadius + 0.9) * CELL * flicker;
  const dark = ctx.createRadialGradient(s.x, s.y, radius * 0.35, s.x, s.y, radius * 1.55);
  dark.addColorStop(0, "rgba(2,4,10,0)");
  dark.addColorStop(0.62, "rgba(2,4,10,0.18)");
  dark.addColorStop(1, "rgba(2,4,10,0.62)");
  ctx.fillStyle = dark;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const warm = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, radius * 0.8);
  warm.addColorStop(0, "rgba(255,190,90,0.20)");
  warm.addColorStop(1, "rgba(255,190,90,0)");
  ctx.fillStyle = warm;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  if (G.oil < 22 && G.mode === "play") {
    const pulse = 0.10 + Math.sin(time * 5) * 0.06;
    const edge = ctx.createRadialGradient(s.x, s.y, VIEW.h * 0.32, s.x, s.y, VIEW.h * 0.78);
    edge.addColorStop(0, "rgba(255,40,40,0)");
    edge.addColorStop(1, "rgba(255,40,40," + pulse.toFixed(3) + ")");
    ctx.fillStyle = edge;
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  }
}

function drawCompassArrow(ctx, G, proj, time) {
  const s = proj.toScreen(G.player.px, G.player.py);
  const angle = Math.atan2(G.maze.exit.y - G.player.py, G.maze.exit.x - G.player.px);
  const dist = 58 + Math.sin(time * 6) * 4;
  const ax = s.x + Math.cos(angle) * dist;
  const ay = s.y + Math.sin(angle) * dist;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = "#37e0c8";
  ctx.strokeStyle = "#063f3a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#a7fff2";
  ctx.font = "bold 10px Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", ax, ay - 16);
}
