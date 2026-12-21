import { difficultyForLevel, normalizeLevel } from "./difficulty.js";
import { makeRng } from "./rng.js";

export const VIEW_W = 960;
export const VIEW_H = 540;
export const PLAY_TOP = 72;
export const PLAY_BOTTOM = 488;
export const PLAYER = Object.freeze({
  screenX: 176,
  w: 26,
  h: 16,
  vy: 460,
});
export const SECTOR_LENGTH = 4600;
export const BASE_SCROLL = 340;
export const ORB_R = 8;
export const COL_W = 44;

const WARMUP = 640;
const MIN_GAP = 108;
const WIDE_GAP = 228;
const BASE_SPACING = 340;

export function normalizeSeed(seed) {
  const text = String(seed ?? "").trim();
  if (!text) return "RIFT";
  return text.slice(0, 32);
}

function gapForDensity(density) {
  const tight = 1 - Math.exp(-0.48 * density);
  return MIN_GAP + (WIDE_GAP - MIN_GAP) * (1 - tight);
}

function spacingFor(spawnRate, speed) {
  const wanted = BASE_SPACING / spawnRate;
  // The ship needs the column, its own width, and open air to change lanes.
  const structural = COL_W + PLAYER.w + 96;
  const readable = Math.max(structural, speed * 0.17);
  return Math.max(readable, wanted);
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

export function generateLevel(seed, level) {
  const lv = normalizeLevel(level);
  const seedStr = normalizeSeed(seed);
  const diff = difficultyForLevel(lv);
  const speed = BASE_SCROLL * diff.speedMultiplier;
  const rng = makeRng(seedStr + "|" + lv);
  const gap = gapForDensity(diff.obstacleDensity);
  const spacing = spacingFor(diff.spawnRate, speed);
  const mid = (PLAY_TOP + PLAY_BOTTOM) / 2;
  const gateX = SECTOR_LENGTH - 100;
  const lastX = gateX - 200;
  let center = mid;
  let openingIndex = 0;
  const obstacles = [];
  const path = [];
  const orbs = [
    { x: 260, y: mid },
    { x: 400, y: mid },
    { x: 520, y: mid },
  ];
  const boosts = [{ x: 548, y: mid + 42, w: 60, h: 14 }];

  for (let x = WARMUP; x <= lastX; x += spacing) {
    const free = spacing - COL_W - PLAYER.w;
    const gapTime = Math.max(0.001, free / speed);
    // Half the free-gap time, so one slow frame still reaches the next opening.
    let reachable = PLAYER.vy * gapTime * 0.5;
    if (openingIndex === 0) {
      const warmupTime = Math.max(0, (x - PLAYER.w / 2 - PLAYER.screenX) / speed);
      reachable = Math.min(reachable, PLAYER.vy * warmupTime * 0.5);
    }
    openingIndex += 1;
    const maxShift = Math.max(0, Math.min(gap * 0.45, reachable));
    center += rng.range(-maxShift, maxShift);
    center = clamp(center, PLAY_TOP + gap / 2, PLAY_BOTTOM - gap / 2);
    if (lv === 1) {
      const limit = gap / 2 - PLAYER.h / 2 - 12;
      center = clamp(center, mid - limit, mid + limit);
    }
    const gapTop = center - gap / 2;
    const gapBot = center + gap / 2;
    const type = rng.pick(["spike", "bar", "wall"]);
    const topH = gapTop - PLAY_TOP;
    const botH = PLAY_BOTTOM - gapBot;
    if (topH >= 8) {
      obstacles.push({ x, y: PLAY_TOP, w: COL_W, h: topH, type, side: "top" });
    }
    if (botH >= 8) {
      obstacles.push({ x, y: gapBot, w: COL_W, h: botH, type, side: "bottom" });
    }
    path.push({ x, y: center, gap, span: COL_W });
    if (rng.next() < 0.7) orbs.push({ x: x + COL_W / 2, y: center });
    if (rng.next() < 0.4) {
      const padH = 14;
      const padY = gapBot - padH - 10;
      if (padY > gapTop + ORB_R * 2) {
        boosts.push({ x: x + 6, y: padY, w: COL_W - 12, h: padH });
      }
    }
  }

  return {
    seed: seedStr,
    level: lv,
    length: SECTOR_LENGTH,
    speed,
    playTop: PLAY_TOP,
    playBottom: PLAY_BOTTOM,
    obstacles,
    orbs,
    boosts,
    gate: { x: gateX, y: PLAY_TOP, w: 22, h: PLAY_BOTTOM - PLAY_TOP },
    path,
  };
}
