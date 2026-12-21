export const HIGH_SCORE_KEY = "vector-rift.highScore";

function vault() {
  try {
    const store = globalThis.localStorage;
    if (!store || typeof store.getItem !== "function" || typeof store.setItem !== "function") {
      return null;
    }
    return store;
  } catch {
    return null;
  }
}

export function getHighScore() {
  const store = vault();
  if (!store) return 0;
  try {
    const value = Number(store.getItem(HIGH_SCORE_KEY));
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.floor(value);
  } catch {
    return 0;
  }
}

export function recordScore(score) {
  const value = Number(score);
  const earned = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const next = Math.max(getHighScore(), earned);
  const store = vault();
  if (!store) return next;
  try {
    store.setItem(HIGH_SCORE_KEY, String(next));
  } catch {
    return next;
  }
  return next;
}
