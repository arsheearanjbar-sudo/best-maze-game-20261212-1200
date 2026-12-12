// levels.js — how each depth is sized, stocked, lit and coloured.
// Deeper means bigger, darker, tighter on oil and patrolled by more wardens,
// so every new depth is harder for a stated reason.

export const FINAL_DEPTH = 8;

const PALETTES = [
  { name: "Slate Shallows", floor: "#16233a", floorAlt: "#131e33", wall: "#3d5a80", wallTop: "#6f96c4", glow: "#ffb042", accent: "#37e0c8" },
  { name: "Moss Galleries", floor: "#14261c", floorAlt: "#10201a", wall: "#35604a", wallTop: "#5f9c74", glow: "#ffc857", accent: "#7bf1a8" },
  { name: "Ember Vaults", floor: "#2a1812", floorAlt: "#241410", wall: "#7a4230", wallTop: "#b06a4a", glow: "#ff9a3d", accent: "#ffd166" },
  { name: "Violet Deep", floor: "#1d1533", floorAlt: "#181129", wall: "#4c3a7d", wallTop: "#7c63b8", glow: "#ffb042", accent: "#c39bff" },
  { name: "Frozen Archive", floor: "#12242f", floorAlt: "#0f1e29", wall: "#38657d", wallTop: "#6fa8c4", glow: "#ffd166", accent: "#8be9fd" },
  { name: "Sand Tombs", floor: "#2b2113", floorAlt: "#241b10", wall: "#7d6238", wallTop: "#b08d57", glow: "#ffb042", accent: "#ffe29a" },
  { name: "Crimson Warrens", floor: "#2a1218", floorAlt: "#220f15", wall: "#7d3548", wallTop: "#b05a6e", glow: "#ffc857", accent: "#ff8fa3" },
  { name: "The Lantern Throne", floor: "#101623", floorAlt: "#0c111d", wall: "#54627f", wallTop: "#93a5c9", glow: "#ffd166", accent: "#37e0c8" },
];

export function paletteFor(depth) {
  return PALETTES[(depth - 1) % PALETTES.length];
}

export function levelConfig(depth) {
  const d = Math.max(1, depth);
  return {
    depth: d,
    name: paletteFor(d).name,
    w: Math.min(19 + (d - 1) * 2, 37),
    h: Math.min(13 + (d - 1) * 2, 27),
    braid: Math.max(0.16, 0.42 - d * 0.03),
    wardens: Math.min(Math.max(0, d - 1), 6),
    gates: d < 3 ? 1 : d < 6 ? 2 : 3,
    flasks: 4 + Math.min(d, 5),
    treasures: 2 + Math.min(d, 4),
    traps: Math.min(1 + d, 7),
    // Oil is generous on the first descent and mean by the throne room:
    // a direct route uses roughly a third of it, so detours are the budget.
    oilSeconds: Math.max(82, 158 - d * 9),
    flaskSeconds: 26,
    lanternRadius: Math.max(3.6, 5.0 - d * 0.16),
    wardenSpeed: 2.5 + d * 0.22,
  };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ":" + String(r).padStart(2, "0");
}
