// Level 1 bases. Each later level multiplies by (1 + growth).
// spawnRate +0.45% per level, obstacleDensity +0.50% per level,
// speedMultiplier +0.40% per level. The products are not capped.

export const BASE_SPAWN_RATE = 1;
export const BASE_OBSTACLE_DENSITY = 0.55;
export const BASE_SPEED_MULTIPLIER = 1;

export const SPAWN_GROWTH = 0.0045;
export const DENSITY_GROWTH = 0.005;
export const SPEED_GROWTH = 0.004;

// Above this, (1 + growth) ^ (level - 1) leaves the finite float range.
export const MAX_LEVEL = 9999;

export function normalizeLevel(level) {
  const value = Math.floor(Number(level));
  if (!Number.isFinite(value) || value < 1) return 1;
  if (value > MAX_LEVEL) return MAX_LEVEL;
  return value;
}

export function difficultyForLevel(level) {
  const step = normalizeLevel(level) - 1;
  return {
    spawnRate: BASE_SPAWN_RATE * (1 + SPAWN_GROWTH) ** step,
    obstacleDensity: BASE_OBSTACLE_DENSITY * (1 + DENSITY_GROWTH) ** step,
    speedMultiplier: BASE_SPEED_MULTIPLIER * (1 + SPEED_GROWTH) ** step,
  };
}
