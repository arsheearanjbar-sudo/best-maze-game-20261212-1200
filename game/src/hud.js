// hud.js — the top bar (depth, clock, steps, score, oil) and the panel
// under the map (stamina, keys, compass, legend, controls). Big, plain
// numbers: a run is timed and counted, and it should read at a glance.

import { formatClock } from "./levels.js";
import { roundRect } from "./render.js";
import { PANEL } from "./minimap.js";

export function drawHud(ctx, G, time) {
  ctx.save();
  ctx.fillStyle = "#0a1120";
  ctx.fillRect(0, 0, 1280, 64);
  ctx.strokeStyle = "#2b3d5c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(1280, 64);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 23px Georgia, serif";
  ctx.fillText("LANTERN DEEP", 18, 41);

  stat(ctx, 252, "DEPTH", String(G.depth) + " · " + G.config.name.split(" ")[0].toUpperCase());
  stat(ctx, 452, "TIME", formatClock(G.time));
  stat(ctx, 562, "STEPS", String(G.steps));
  stat(ctx, 682, "SCORE", String(G.score));

  // Oil: the run's real clock.
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.fillText("LANTERN OIL", 812, 22);
  const oilFrac = Math.max(0, Math.min(1, G.oil / G.oilMax));
  ctx.fillStyle = "#1a2a44";
  roundRect(ctx, 812, 28, 300, 17, 8);
  ctx.fill();
  const oilColour = G.oil < 22 ? (Math.sin(time * 7) > 0 ? "#ff5a5a" : "#c93a3a") : "#ffb042";
  ctx.fillStyle = oilColour;
  if (oilFrac > 0.01) {
    roundRect(ctx, 814, 30, 296 * oilFrac, 13, 6);
    ctx.fill();
  }
  ctx.strokeStyle = "#42597e";
  ctx.lineWidth = 1.5;
  roundRect(ctx, 812, 28, 300, 17, 8);
  ctx.stroke();
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 14px Verdana, sans-serif";
  ctx.fillText(Math.ceil(G.oil) + "s", 1122, 42);

  // Keys held.
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.fillText("KEYS", 1186, 22);
  for (let i = 0; i < Math.max(1, G.keysHeld); i++) {
    ctx.strokeStyle = i < G.keysHeld ? "#ffd166" : "#33486e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1194 + i * 26, 36, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1198 + i * 26, 40);
    ctx.lineTo(1206 + i * 26, 48);
    ctx.stroke();
  }
  ctx.restore();
}

function stat(ctx, x, label, value) {
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x, 22);
  ctx.fillStyle = "#f2f6ff";
  ctx.font = "bold 21px Verdana, sans-serif";
  ctx.fillText(value, x, 47);
}

export function drawPanelInfo(ctx, G, time) {
  const x = PANEL.x + 20;
  let y = 472;
  ctx.save();
  ctx.textAlign = "left";

  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.fillText("SPRINT STAMINA  (SHIFT)", x, y);
  ctx.fillStyle = "#1a2a44";
  roundRect(ctx, x, y + 7, 344, 11, 5);
  ctx.fill();
  ctx.fillStyle = G.player.stamina > 0.25 ? "#7bf1a8" : "#ff9a3d";
  if (G.player.stamina > 0.02) {
    roundRect(ctx, x + 2, y + 9, 340 * G.player.stamina, 7, 3);
    ctx.fill();
  }
  y += 42;

  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.fillText("COMPASS  (SPACE)", x, y);
  ctx.fillStyle = "#f2f6ff";
  ctx.font = "bold 14px Verdana, sans-serif";
  const compassText = G.compassT > 0
    ? "pointing to EXIT…"
    : G.compassCd > 0
      ? "recharging " + Math.ceil(G.compassCd) + "s"
      : "ready — ask the way out";
  ctx.fillStyle = G.compassCd > 0 && G.compassT <= 0 ? "#7d92b8" : "#37e0c8";
  ctx.fillText(compassText, x + 132, y);
  y += 30;

  ctx.font = "13px Verdana, sans-serif";
  const legend = [
    ["#37e0c8", "EXIT gate — reach it before the oil dies"],
    ["#ffb042", "oil flask  +26s      "],
    ["#ffd166", "brass key opens a LOCKED gate"],
    ["#ff4040", "warden — a touch costs oil and score"],
    ["#e8f0ff", "your chalk mark (click a corridor)"],
  ];
  for (const [colour, text] of legend) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + 6, y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c9d8f2";
    ctx.fillText(text, x + 20, y);
    y += 21;
  }
  y += 8;
  ctx.fillStyle = "#7d92b8";
  ctx.font = "12.5px Verdana, sans-serif";
  ctx.fillText("WASD / arrows move · Shift sprint · Space compass", x, y);
  ctx.fillText("Click chalk · P pause · M mute · Enter confirm", x, y + 19);
  ctx.restore();

  if (G.message && G.messageT > 0) drawToast(ctx, G);
}

function drawToast(ctx, G) {
  ctx.save();
  ctx.font = "bold 17px Verdana, sans-serif";
  const w = ctx.measureText(G.message).width + 44;
  const x = 448 - w / 2;
  const y = 664;
  ctx.globalAlpha = Math.min(1, G.messageT);
  ctx.fillStyle = "rgba(8,14,28,0.92)";
  roundRect(ctx, x, y, w, 38, 10);
  ctx.fill();
  ctx.strokeStyle = "#ffb042";
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, 38, 10);
  ctx.stroke();
  ctx.fillStyle = "#fff3d6";
  ctx.textAlign = "center";
  ctx.fillText(G.message, 448, y + 25);
  ctx.restore();
}
