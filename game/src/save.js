// save.js — best score, deepest descent and unlocked depths, kept locally.

const SAVE_KEY = "lantern-deep-save-v1";

export function loadSave() {
  const fresh = { bestScore: 0, bestDepth: 0, unlocked: 1, muted: false, runs: 0 };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const data = JSON.parse(raw);
    return {
      bestScore: Number(data.bestScore) || 0,
      bestDepth: Number(data.bestDepth) || 0,
      unlocked: Math.max(1, Number(data.unlocked) || 1),
      muted: Boolean(data.muted),
      runs: Number(data.runs) || 0,
    };
  } catch {
    return fresh;
  }
}

export function storeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Private-mode storage may refuse; the run still plays.
  }
}

export function recordRun(save, score, depthCleared) {
  save.runs += 1;
  if (score > save.bestScore) save.bestScore = score;
  if (depthCleared > save.bestDepth) save.bestDepth = depthCleared;
  save.unlocked = Math.max(save.unlocked, Math.min(depthCleared + 1, 99));
  storeSave(save);
  return save;
}
