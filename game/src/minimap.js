// minimap.js — the right-hand panel map. Explored corridors ink themselves
// in as the lantern passes; the player is a bright dot, the exit appears
// once seen, chalk and visible wardens show too.

import { cellKey } from "./maze-gen.js";
import { exploredFraction } from "./fog-map.js";
import { VIEW, CELL, cameraFor } from "./render.js";

export const PANEL = { x: 896, w: 384 };
export const MAP_BOX = { x: 916, y: 118, w: 344, h: 322 };

export function drawMinimap(ctx, G, time) {
  const { maze, fog, palette } = G;
  ctx.save();
  ctx.fillStyle = "#0a1120";
  ctx.fillRect(PANEL.x, 64, PANEL.w, 656);
  ctx.strokeStyle = "#2b3d5c";
  ctx.lineWidth = 2;
  ctx.strokeRect(PANEL.x + 1, 65, PANEL.w - 2, 654);

  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 19px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("MAP", MAP_BOX.x, 96);
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "13px Verdana, sans-serif";
  const pct = Math.round(exploredFraction(fog, maze) * 100);
  ctx.fillText("fills as you explore — " + pct + "% inked", MAP_BOX.x + 58, 96);

  const scale = Math.min(MAP_BOX.w / maze.w, MAP_BOX.h / maze.h);
  const mapW = maze.w * scale;
  const mapH = maze.h * scale;
  const ox = MAP_BOX.x + (MAP_BOX.w - mapW) / 2;
  const oy = MAP_BOX.y + (MAP_BOX.h - mapH) / 2;
  ctx.fillStyle = "#05080f";
  ctx.fillRect(ox - 6, oy - 6, mapW + 12, mapH + 12);
  ctx.strokeStyle = "#33486e";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ox - 6, oy - 6, mapW + 12, mapH + 12);

  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      const k = cellKey(x, y);
      if (!fog.explored.has(k)) continue;
      const px = ox + x * scale;
      const py = oy + y * scale;
      ctx.fillStyle = fog.visible.has(k) ? "#2c4468" : "#1a2a44";
      ctx.fillRect(px, py, scale, scale);
      const cell = maze.cells[y][x];
      ctx.strokeStyle = fog.visible.has(k) ? palette.wallTop : "#42597e";
      ctx.lineWidth = Math.max(1.2, scale * 0.16);
      ctx.beginPath();
      if (cell.n) { ctx.moveTo(px, py); ctx.lineTo(px + scale, py); }
      if (cell.s) { ctx.moveTo(px, py + scale); ctx.lineTo(px + scale, py + scale); }
      if (cell.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + scale); }
      if (cell.e) { ctx.moveTo(px + scale, py); ctx.lineTo(px + scale, py + scale); }
      ctx.stroke();
    }
  }

  const dot = (cx, cy, r, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * scale, oy + (cy + 0.5) * scale, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const k of G.items.chalk) {
    const [x, y] = k.split(",").map(Number);
    dot(x, y, Math.max(1.8, scale * 0.16), "#e8f0ff");
  }
  for (const k of G.items.flasks) {
    if (!fog.explored.has(k)) continue;
    const [x, y] = k.split(",").map(Number);
    dot(x, y, Math.max(2, scale * 0.18), "#ffb042");
  }
  for (const [k, open] of G.items.gates) {
    if (!fog.explored.has(k)) continue;
    const [x, y] = k.split(",").map(Number);
    dot(x, y, Math.max(2.4, scale * 0.22), open ? "#8a732e" : "#ffd166");
  }
  if (fog.exitSeen || G.compassT > 0) {
    const pulse = 1 + Math.sin(time * 5) * 0.3;
    dot(maze.exit.x, maze.exit.y, Math.max(3.4, scale * 0.3) * pulse, "#37e0c8");
    ctx.fillStyle = "#a7fff2";
    ctx.font = "bold 10px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", ox + (maze.exit.x + 0.5) * scale, oy + maze.exit.y * scale - 4);
  }
  for (const w of G.wardens) {
    if (fog.visible.has(cellKey(Math.round(w.px), Math.round(w.py)))) {
      dot(w.px, w.py, Math.max(2.6, scale * 0.24), "#ff4040");
    }
  }
  // Viewport outline, so the map and the maze read as one place.
  const cam = cameraFor(G);
  const vw = (VIEW.w / CELL) * scale;
  const vh = (VIEW.h / CELL) * scale;
  ctx.strokeStyle = "rgba(255,209,102,0.5)";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(ox + (cam.x + 0.5) * scale - vw / 2, oy + (cam.y + 0.5) * scale - vh / 2, vw, vh);
  dot(G.player.px, G.player.py, Math.max(3.2, scale * 0.3), "#ffffff");
  dot(G.player.px, G.player.py, Math.max(1.8, scale * 0.17), "#ffb042");
  ctx.restore();
}
