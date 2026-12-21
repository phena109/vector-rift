import assert from "node:assert/strict";
import test from "node:test";
import { PLAYER } from "../src/levels.js";
import { createRun, step } from "../src/sim.js";

function idle() {
  return { dir: 0, targetY: null, dash: false, restart: false, tap: false };
}

function aimAt(level, worldX) {
  const half = PLAYER.w / 2;
  const path = level.path;
  const mid = (level.playTop + level.playBottom) / 2;
  if (path.length === 0) return mid;
  for (const opening of path) {
    if (worldX + half >= opening.x && worldX - half <= opening.x + opening.span) return opening.y;
  }
  for (const opening of path) {
    if (worldX < opening.x - half) return opening.y;
  }
  return path[path.length - 1].y;
}

function play(seed, level, control) {
  let run = createRun(seed, level, 0);
  const limit = Math.ceil((run.data.length / run.data.speed) * 60) + 240;
  for (let i = 0; i < limit; i++) {
    const worldX = run.travel + PLAYER.screenX;
    run = step(run, 1 / 60, control(run, worldX));
    if (run.phase === "death" || run.phase === "clear" || run.level !== level) return run;
  }
  return run;
}

test("score rises, a ceiling dive dies, and restart is immediate or automatic", () => {
  let run = createRun("RIFT", 1, 0);
  const start = run.score;
  run = step(run, 0.4, idle());
  assert.ok(run.score > start);
  assert.equal(run.phase, "play");

  let guard = 0;
  while (run.phase === "play" && guard < 4000) {
    run = step(run, 1 / 60, { dir: -1, targetY: null, dash: false, restart: false, tap: false });
    guard += 1;
  }
  assert.equal(run.phase, "death");
  assert.equal(run.alive, false);
  const diedAt = run.score;
  run = step(run, 0.1, { dir: 0, targetY: null, dash: false, restart: false, tap: true });
  assert.equal(run.phase, "play");
  assert.equal(run.alive, true);
  assert.ok(run.travel < 1);
  assert.ok(run.score <= diedAt);

  guard = 0;
  while (run.phase === "play" && guard < 4000) {
    run = step(run, 1 / 60, { dir: -1, targetY: null, dash: false, restart: false, tap: false });
    guard += 1;
  }
  assert.equal(run.phase, "death");
  run = step(run, 0.79, idle());
  assert.equal(run.phase, "death");
  run = step(run, 0.02, idle());
  assert.equal(run.phase, "play");
  assert.equal(run.alive, true);
});

test("dash covers more vertical distance than cruise speed", () => {
  const input = { dir: 1, targetY: null, restart: false, tap: false };
  let dashed = createRun("RIFT", 1, 0);
  const y0 = dashed.playerY;
  dashed = step(dashed, 0.1, { ...input, dash: true });
  let plain = createRun("RIFT", 1, 0);
  plain = step(plain, 0.1, { ...input, dash: false });
  assert.ok(dashed.playerY - y0 > plain.playerY - y0 + 40);
});

test("R resets the current level and keeps score earned on earlier levels", () => {
  let run = createRun("RIFT", 2, 800);
  run = step(run, 0.3, idle());
  assert.ok(run.score > 800);
  run = step(run, 0.016, { dir: 0, targetY: null, dash: false, restart: true, tap: false });
  assert.equal(run.level, 2);
  assert.equal(run.phase, "play");
  assert.equal(run.score, 800);
  assert.ok(run.travel < 1);
});

test("level 1 can be cleared by holding the midline, then the run advances", () => {
  for (const seed of ["RIFT", "nova", "42", "sector-7"]) {
    const run = play(seed, 1, () => idle());
    assert.equal(run.phase, "clear", seed + " died at travel " + run.travel);
    const next = step(run, 0.5, idle());
    assert.equal(next.level, 2);
    assert.equal(next.phase, "play");
    assert.equal(next.seed, seed === "42" ? "42" : seed);
    assert.ok(next.score > 500);
  }
});

test("a ship that aims at the carved lane clears sampled sectors", () => {
  const levels = [];
  for (let level = 1; level <= 500; level++) levels.push(level);
  for (const seed of ["RIFT", "nova"]) {
    for (const level of levels) {
      const run = play(seed, level, (state, worldX) => ({
        dir: 0,
        targetY: aimAt(state.data, worldX),
        dash: false,
        restart: false,
        tap: false,
      }));
      assert.equal(run.phase, "clear", seed + " level " + level + " phase " + run.phase + " travel " + run.travel);
    }
  }
});
