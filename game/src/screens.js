// screens.js — title, pause, depth-cleared, lantern-died and victory cards,
// plus the clickable button rectangles main.js hit-tests against.

import { formatClock, FINAL_DEPTH, paletteFor } from "./levels.js";
import { roundRect } from "./render.js";

export const BUTTONS = {
  start: { x: 490, y: 566, w: 300, h: 56 },
  resume: { x: 490, y: 380, w: 300, h: 52 },
  nextDepth: { x: 440, y: 548, w: 400, h: 56 },
  retry: { x: 490, y: 520, w: 300, h: 56 },
  title: { x: 490, y: 592, w: 300, h: 46 },
  endless: { x: 415, y: 520, w: 450, h: 56 },
};

export function depthChipRect(i) {
  return { x: 316 + i * 82, y: 492, w: 70, h: 46 };
}

export function hitButton(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function dim(ctx, alpha) {
  ctx.fillStyle = "rgba(3,5,11," + alpha + ")";
  ctx.fillRect(0, 0, 1280, 720);
}

function button(ctx, rect, label, hover) {
  ctx.save();
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  grad.addColorStop(0, hover ? "#ffc857" : "#ffb042");
  grad.addColorStop(1, hover ? "#e08a1f" : "#c77f1f");
  ctx.fillStyle = grad;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = "#ffe29a";
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  ctx.fillStyle = "#2c1a05";
  ctx.font = "bold 22px Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 8);
  ctx.restore();
}

function card(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = "rgba(9,15,29,0.96)";
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = "#42597e";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.restore();
}

export function drawTitle(ctx, G, time, mouse) {
  dim(ctx, 0.58);
  ctx.save();
  ctx.textAlign = "center";
  const flicker = 0.85 + Math.sin(time * 9) * 0.06;
  ctx.shadowColor = "rgba(255,176,66," + flicker + ")";
  ctx.shadowBlur = 34;
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 84px Georgia, serif";
  ctx.fillText("LANTERN DEEP", 640, 138);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#a7fff2";
  ctx.font = "italic 21px Georgia, serif";
  ctx.fillText("Eight depths of maze. One lantern. Oil is time — spend it well.", 640, 176);

  card(ctx, 300, 204, 680, 252);
  ctx.fillStyle = "#f2f6ff";
  ctx.font = "bold 19px Verdana, sans-serif";
  ctx.fillText("HOW TO PLAY", 640, 240);
  ctx.font = "16.5px Verdana, sans-serif";
  ctx.fillStyle = "#c9d8f2";
  const lines = [
    "Reach the glowing EXIT gate before your lantern oil runs out.",
    "The map inks in only where your light has been — explore to learn it.",
    "WASD / arrows move · Shift sprints · Space asks the compass",
    "Click a corridor to chalk it. Brass keys open LOCKED shortcut gates.",
    "Oil flasks buy time. Treasure hides in dead ends. So do spike traps.",
    "Wardens hunt by lantern-light: a touch costs oil and score.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 272 + i * 29));

  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 13px Verdana, sans-serif";
  ctx.fillText("CHOOSE YOUR STARTING DEPTH  (unlocked depths stay unlocked)", 640, 482);
  for (let i = 0; i < FINAL_DEPTH; i++) {
    const depth = i + 1;
    const rect = depthChipRect(i);
    const unlocked = depth <= G.save.unlocked;
    const chosen = depth === G.chosenDepth;
    ctx.fillStyle = chosen ? "#ffb042" : unlocked ? "#1a2a44" : "#0d1526";
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = chosen ? "#ffe29a" : unlocked ? paletteFor(depth).wallTop : "#26354f";
    ctx.lineWidth = chosen ? 3 : 1.6;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.stroke();
    ctx.fillStyle = chosen ? "#2c1a05" : unlocked ? "#f2f6ff" : "#54688c";
    ctx.font = "bold 20px Verdana, sans-serif";
    ctx.fillText(unlocked ? String(depth) : "—", rect.x + rect.w / 2, rect.y + 31);
  }

  button(ctx, BUTTONS.start, "▶  DESCEND TO DEPTH " + G.chosenDepth, hitButton(BUTTONS.start, mouse.x, mouse.y));
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "15px Verdana, sans-serif";
  ctx.fillText(
    "Best score " + G.save.bestScore + "   ·   Deepest cleared " + G.save.bestDepth +
      "   ·   Runs " + G.save.runs + "   ·   Press Enter to descend",
    640, 662,
  );
  ctx.restore();
}

export function drawPause(ctx, G, mouse) {
  dim(ctx, 0.66);
  card(ctx, 390, 210, 500, 300);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("PAUSED", 640, 286);
  ctx.fillStyle = "#c9d8f2";
  ctx.font = "17px Verdana, sans-serif";
  ctx.fillText("Depth " + G.depth + " · " + G.config.name + " · oil held at " + Math.ceil(G.oil) + "s", 640, 326);
  button(ctx, BUTTONS.resume, "RESUME  (P)", hitButton(BUTTONS.resume, mouse.x, mouse.y));
  ctx.fillStyle = "#7d92b8";
  ctx.font = "14px Verdana, sans-serif";
  ctx.fillText("M mutes the lantern room", 640, 478);
  ctx.restore();
}

function statRows(ctx, rows, cx, y) {
  ctx.save();
  ctx.font = "18px Verdana, sans-serif";
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = "#9fb4d8";
    ctx.textAlign = "right";
    ctx.fillText(label, cx - 16, y + i * 34);
    ctx.fillStyle = "#f2f6ff";
    ctx.textAlign = "left";
    ctx.font = "bold 18px Verdana, sans-serif";
    ctx.fillText(value, cx + 16, y + i * 34);
    ctx.font = "18px Verdana, sans-serif";
  });
  ctx.restore();
}

export function drawLevelClear(ctx, G, mouse) {
  dim(ctx, 0.5);
  card(ctx, 350, 120, 580, 512);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#37e0c8";
  ctx.font = "bold 52px Georgia, serif";
  ctx.fillText("DEPTH " + G.depth + " CLEARED!", 640, 196);
  ctx.fillStyle = "#a7fff2";
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillText("The gate sighs shut behind you. Deeper, then.", 640, 230);
  const s = G.lastClear;
  statRows(ctx, [
    ["Time", formatClock(s.time)],
    ["Steps", String(s.steps)],
    ["Map inked", s.inked + "%"],
    ["Treasure found", String(s.treasure)],
    ["Oil to spare", Math.ceil(s.oilLeft) + "s  (+" + s.oilBonus + ")"],
    ["Depth bonus", "+" + s.depthBonus],
    ["Score", String(G.score)],
  ], 640, 282);
  const label = G.depth >= FINAL_DEPTH ? "FACE THE THRONE ROOM'S END ▶" : "DESCEND TO DEPTH " + (G.depth + 1) + " ▶";
  button(ctx, BUTTONS.nextDepth, label, hitButton(BUTTONS.nextDepth, mouse.x, mouse.y));
  ctx.restore();
}

export function drawGameOver(ctx, G, mouse) {
  dim(ctx, 0.72);
  card(ctx, 350, 140, 580, 500);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff8a5c";
  ctx.font = "bold 54px Georgia, serif";
  ctx.fillText("THE LANTERN DIES", 640, 224);
  ctx.fillStyle = "#c9d8f2";
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillText("Darkness keeps depth " + G.depth + " — this time.", 640, 262);
  statRows(ctx, [
    ["Survived", formatClock(G.time)],
    ["Steps", String(G.steps)],
    ["Map inked", G.lastClear.inked + "%"],
    ["Score", String(G.score)],
    ["Best score", String(G.save.bestScore)],
  ], 640, 322);
  button(ctx, BUTTONS.retry, "LIGHT IT AGAIN  (Enter)", hitButton(BUTTONS.retry, mouse.x, mouse.y));
  button(ctx, BUTTONS.title, "TITLE SCREEN", hitButton(BUTTONS.title, mouse.x, mouse.y));
  ctx.restore();
}

export function drawVictory(ctx, G, mouse) {
  dim(ctx, 0.55);
  card(ctx, 320, 120, 640, 540);
  ctx.save();
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(55,224,200,0.8)";
  ctx.shadowBlur = 26;
  ctx.fillStyle = "#a7fff2";
  ctx.font = "bold 56px Georgia, serif";
  ctx.fillText("YOU OUTRAN THE DARK", 640, 200);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#c9d8f2";
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillText("All " + FINAL_DEPTH + " depths cleared, lantern still burning.", 640, 238);
  statRows(ctx, [
    ["Total time", formatClock(G.totalTime)],
    ["Total steps", String(G.totalSteps)],
    ["Final score", String(G.score)],
    ["Best score", String(G.save.bestScore)],
  ], 640, 300);
  button(ctx, BUTTONS.endless, "KEEP DESCENDING — ENDLESS DEPTHS ▶", hitButton(BUTTONS.endless, mouse.x, mouse.y));
  button(ctx, BUTTONS.title, "TITLE SCREEN", hitButton(BUTTONS.title, mouse.x, mouse.y));
  ctx.restore();
}
