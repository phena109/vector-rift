import { ORB_R, PLAYER, generateLevel } from "./levels.js";

const SLICE_PX = 12;
const CLEAR_BONUS = 500;
const ORB_BONUS = 100;
const BOOST_BONUS = 40;
const DEATH_RESET_MS = 800;
const CLEAR_WAIT_MS = 420;

function pointInRect(px, py, left, top, right, bottom) {
  return px >= left && px <= right && py >= top && py <= bottom;
}

function orient(ax, ay, bx, by, cx, cy) {
  return (ay - by) * (cx - bx) - (ax - bx) * (cy - by);
}

function pointInTri(px, py, ax, ay, bx, by, cx, cy) {
  const ab = orient(ax, ay, bx, by, px, py);
  const bc = orient(bx, by, cx, cy, px, py);
  const ca = orient(cx, cy, ax, ay, px, py);
  const hasNeg = ab < 0 || bc < 0 || ca < 0;
  const hasPos = ab > 0 || bc > 0 || ca > 0;
  return !(hasNeg && hasPos);
}

function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const ab1 = orient(ax, ay, bx, by, cx, cy);
  const ab2 = orient(ax, ay, bx, by, dx, dy);
  const cd1 = orient(cx, cy, dx, dy, ax, ay);
  const cd2 = orient(cx, cy, dx, dy, bx, by);
  return ab1 * ab2 < 0 && cd1 * cd2 < 0;
}

function spikeVerts(obstacle) {
  const mid = obstacle.x + obstacle.w / 2;
  if (obstacle.side === "top") {
    return [obstacle.x, obstacle.y, obstacle.x + obstacle.w, obstacle.y, mid, obstacle.y + obstacle.h];
  }
  return [obstacle.x, obstacle.y + obstacle.h, obstacle.x + obstacle.w, obstacle.y + obstacle.h, mid, obstacle.y];
}

function triangleHitsRect(obstacle, left, top, right, bottom) {
  const [ax, ay, bx, by, cx, cy] = spikeVerts(obstacle);
  const points = [
    [left, top],
    [right, top],
    [left, bottom],
    [right, bottom],
    [(left + right) / 2, (top + bottom) / 2],
  ];
  for (const [px, py] of points) {
    if (pointInTri(px, py, ax, ay, bx, by, cx, cy)) return true;
  }
  if (pointInRect(ax, ay, left, top, right, bottom)) return true;
  if (pointInRect(bx, by, left, top, right, bottom)) return true;
  if (pointInRect(cx, cy, left, top, right, bottom)) return true;
  const edges = [
    [ax, ay, bx, by],
    [bx, by, cx, cy],
    [cx, cy, ax, ay],
  ];
  const bounds = [
    [left, top, right, top],
    [right, top, right, bottom],
    [right, bottom, left, bottom],
    [left, bottom, left, top],
  ];
  for (const edge of edges) {
    for (const side of bounds) {
      if (segmentsCross(edge[0], edge[1], edge[2], edge[3], side[0], side[1], side[2], side[3])) return true;
    }
  }
  return false;
}

function rectsOverlap(left, top, right, bottom, box) {
  return right > box.x && left < box.x + box.w && bottom > box.y && top < box.y + box.h;
}

function playerHits(level, worldX, worldY) {
  const left = worldX - PLAYER.w / 2;
  const top = worldY - PLAYER.h / 2;
  const right = left + PLAYER.w;
  const bottom = top + PLAYER.h;
  for (const obstacle of level.obstacles) {
    if (obstacle.type === "spike") {
      if (triangleHitsRect(obstacle, left, top, right, bottom)) return true;
    } else if (rectsOverlap(left, top, right, bottom, obstacle)) {
      return true;
    }
  }
  return false;
}

function hitsOrb(worldX, worldY, orb) {
  const left = worldX - PLAYER.w / 2;
  const top = worldY - PLAYER.h / 2;
  const nearestX = Math.max(left, Math.min(orb.x, left + PLAYER.w));
  const nearestY = Math.max(top, Math.min(orb.y, top + PLAYER.h));
  const dx = orb.x - nearestX;
  const dy = orb.y - nearestY;
  return dx * dx + dy * dy <= ORB_R * ORB_R;
}

function blankInput(input) {
  return {
    dir: input.dir === 1 || input.dir === -1 ? input.dir : 0,
    targetY: Number.isFinite(input.targetY) ? input.targetY : null,
    dash: !!input.dash,
    restart: !!input.restart,
    tap: !!input.tap,
  };
}

export function createRun(seed, level, carryScore = 0) {
  const data = generateLevel(seed, level);
  const score = Number.isFinite(carryScore) ? carryScore : 0;
  return {
    seed: data.seed,
    level: data.level,
    data,
    phase: "play",
    alive: true,
    travel: 0,
    playerY: (data.playTop + data.playBottom) / 2,
    score,
    levelStartScore: score,
    orbTaken: data.orbs.map(() => false),
    boostTaken: data.boosts.map(() => false),
    phaseMs: 0,
    dashMs: 0,
    dashCd: 0,
    dashDir: 0,
    events: [],
  };
}

function restartRun(run) {
  const mid = (run.data.playTop + run.data.playBottom) / 2;
  run.phase = "play";
  run.alive = true;
  run.travel = 0;
  run.playerY = mid;
  run.score = run.levelStartScore;
  run.phaseMs = 0;
  run.dashMs = 0;
  run.dashCd = 0;
  run.dashDir = 0;
  run.orbTaken = run.data.orbs.map(() => false);
  run.boostTaken = run.data.boosts.map(() => false);
  run.events.push({ type: "restart" });
}

function advance(run) {
  const next = createRun(run.seed, run.level + 1, run.score);
  next.events = [{ type: "advance" }];
  return next;
}

function playSlice(run, dt, input, first) {
  const data = run.data;
  if (first && input.dash && run.dashCd <= 0) {
    const toward = input.targetY == null ? 0 : Math.sign(input.targetY - run.playerY);
    run.dashMs = 110;
    run.dashCd = 380;
    run.dashDir = input.dir || toward || 0;
    run.events.push({ type: "dash" });
  }
  run.dashCd = Math.max(0, run.dashCd - dt * 1000);

  const minY = data.playTop + PLAYER.h / 2;
  const maxY = data.playBottom - PLAYER.h / 2;
  if (input.dir) {
    run.playerY += input.dir * PLAYER.vy * dt;
  } else if (input.targetY != null) {
    const step = PLAYER.vy * dt;
    const dy = input.targetY - run.playerY;
    run.playerY += Math.max(-step, Math.min(step, dy));
  }
  if (run.dashMs > 0) {
    run.playerY += run.dashDir * 1040 * dt;
    run.dashMs -= dt * 1000;
  }
  run.playerY = Math.max(minY, Math.min(maxY, run.playerY));
  run.travel += data.speed * dt;
  run.score += data.speed * dt * 0.055;

  const worldX = run.travel + PLAYER.screenX;
  for (let i = 0; i < data.orbs.length; i++) {
    if (run.orbTaken[i]) continue;
    if (!hitsOrb(worldX, run.playerY, data.orbs[i])) continue;
    run.orbTaken[i] = true;
    run.score += ORB_BONUS;
    run.events.push({ type: "orb", x: data.orbs[i].x, y: data.orbs[i].y, n: ORB_BONUS });
  }
  for (let i = 0; i < data.boosts.length; i++) {
    if (run.boostTaken[i]) continue;
    const pad = data.boosts[i];
    const left = worldX - PLAYER.w / 2;
    const top = run.playerY - PLAYER.h / 2;
    if (!rectsOverlap(left, top, left + PLAYER.w, top + PLAYER.h, pad)) continue;
    run.boostTaken[i] = true;
    run.score += BOOST_BONUS;
    run.events.push({ type: "boost", x: pad.x, y: pad.y, w: pad.w, n: BOOST_BONUS });
  }
  if (worldX + PLAYER.w / 2 >= data.gate.x) {
    run.score += CLEAR_BONUS;
    run.phase = "clear";
    run.phaseMs = 0;
    run.events.push({ type: "clear", n: CLEAR_BONUS });
    return;
  }
  if (playerHits(data, worldX, run.playerY)) {
    run.phase = "death";
    run.alive = false;
    run.phaseMs = 0;
    run.events.push({ type: "die" });
  }
}

export function progressOf(run) {
  const gate = run.data.gate.x;
  const x = run.travel + PLAYER.screenX;
  if (!(gate > 0)) return 1;
  return Math.max(0, Math.min(1, x / gate));
}

export function step(run, dt, input = {}) {
  if (!(dt > 0)) dt = 0;
  const command = blankInput(input);
  run.events = [];
  if (command.restart && run.phase !== "clear") {
    restartRun(run);
    return run;
  }
  if (run.phase === "death") {
    run.phaseMs += dt * 1000;
    if (command.tap || run.phaseMs >= DEATH_RESET_MS) restartRun(run);
    return run;
  }
  if (run.phase === "clear") {
    run.phaseMs += dt * 1000;
    if (command.restart) {
      restartRun(run);
      return run;
    }
    if (command.tap || run.phaseMs >= CLEAR_WAIT_MS) return advance(run);
    return run;
  }

  // A fast sector can cross a whole column in one frame. Slice the move.
  const slices = Math.max(1, Math.ceil((run.data.speed * dt) / SLICE_PX));
  const sub = dt / slices;
  for (let i = 0; i < slices; i++) {
    playSlice(run, sub, command, i === 0);
    if (run.phase !== "play") break;
  }
  return run;
}
