import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { difficultyForLevel } from "../src/difficulty.js";
import {
  BASE_SCROLL,
  COL_W,
  ORB_R,
  PLAYER,
  PLAY_BOTTOM,
  PLAY_TOP,
  generateLevel,
} from "../src/levels.js";
import { hashSeed, makeRng } from "../src/rng.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SEEDS = ["RIFT", "nova", "42", "sector-7"];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "vendor" || name === "node_modules" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith(".js")) out.push(path);
  }
  return out;
}

function finiteBox(box) {
  for (const key of ["x", "y", "w", "h"]) {
    if (key in box) assert.ok(Number.isFinite(box[key]), key);
  }
}

function rectHits(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function circleHitsRect(cx, cy, radius, rect) {
  const qx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const qy = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - qx;
  const dy = cy - qy;
  return dx * dx + dy * dy < radius * radius;
}

function assertLayout(level) {
  assert.equal(level.length > 0, true);
  assert.ok(Number.isFinite(level.speed) && level.speed > 0);
  assert.ok(level.gate.x > 0 && level.gate.x < level.length);
  assert.ok(level.obstacles.length > 0);
  assert.ok(level.orbs.length >= 3);
  assert.ok(level.path.length > 0);
  assert.ok(level.boosts.length > 0);
  const diff = difficultyForLevel(level.level);
  assert.ok(Math.abs(level.speed - BASE_SCROLL * diff.speedMultiplier) < 1e-6);

  for (const obstacle of level.obstacles) {
    finiteBox(obstacle);
    assert.ok(obstacle.x >= 0 && obstacle.x + obstacle.w <= level.length);
    assert.ok(obstacle.y >= level.playTop - 1e-6);
    assert.ok(obstacle.y + obstacle.h <= level.playBottom + 1e-6);
    assert.ok(obstacle.w > 0 && obstacle.h > 0);
    assert.ok(obstacle.type === "spike" || obstacle.type === "bar" || obstacle.type === "wall");
  }

  for (const orb of level.orbs) {
    assert.ok(Number.isFinite(orb.x) && Number.isFinite(orb.y));
    assert.ok(orb.y - ORB_R >= level.playTop && orb.y + ORB_R <= level.playBottom);
    for (const obstacle of level.obstacles) {
      assert.equal(circleHitsRect(orb.x, orb.y, ORB_R, obstacle), false);
    }
  }

  for (const boost of level.boosts) {
    finiteBox(boost);
    assert.ok(boost.y >= level.playTop && boost.y + boost.h <= level.playBottom);
    for (const obstacle of level.obstacles) {
      assert.equal(rectHits(boost, obstacle), false);
    }
  }

  const mid = (level.playTop + level.playBottom) / 2;
  let prev = null;
  for (const opening of level.path) {
    assert.ok(Number.isFinite(opening.x) && Number.isFinite(opening.y) && Number.isFinite(opening.gap));
    assert.ok(opening.gap >= PLAYER.h + 8);
    const gapTop = opening.y - opening.gap / 2;
    const gapBot = opening.y + opening.gap / 2;
    assert.ok(gapTop >= level.playTop - 1e-6);
    assert.ok(gapBot <= level.playBottom + 1e-6);
    for (const obstacle of level.obstacles) {
      const xOverlap = obstacle.x < opening.x + opening.span && opening.x < obstacle.x + obstacle.w;
      if (!xOverlap) continue;
      const yOverlap = obstacle.y < gapBot && obstacle.y + obstacle.h > gapTop;
      assert.equal(yOverlap, false);
    }
    if (level.level === 1) {
      assert.ok(Math.abs(opening.y - mid) + PLAYER.h / 2 + 10 <= opening.gap / 2);
    }
    if (prev) {
      const free = opening.x - prev.x - prev.span - PLAYER.w;
      assert.ok(free > 0);
      const time = free / level.speed;
      const dy = Math.abs(opening.y - prev.y);
      assert.ok(dy <= PLAYER.vy * time * 0.8 + 1e-6);
    }
    prev = opening;
  }

  const first = level.path[0];
  const warmup = (first.x - PLAYER.w / 2 - PLAYER.screenX) / level.speed;
  assert.ok(Math.abs(first.y - mid) <= PLAYER.vy * warmup);
}

test("the same seed and level always match, and other pairs do not", () => {
  const first = generateLevel("RIFT", 1);
  assert.deepEqual(first, generateLevel("RIFT", 1));
  assert.deepEqual(generateLevel(42, 3), generateLevel("42", 3));
  assert.notDeepEqual(generateLevel("RIFT", 1), generateLevel("RIFT", 2));
  assert.notDeepEqual(generateLevel("RIFT", 1), generateLevel("NOVA", 1));
  assert.notDeepEqual(generateLevel("RIFT", 7), generateLevel("RIFT", 500));
  assert.equal(hashSeed("RIFT"), hashSeed("RIFT"));
  assert.notEqual(hashSeed("RIFT"), hashSeed("NOVA"));
  const rngA = makeRng("RIFT");
  const rngB = makeRng("RIFT");
  const rngC = makeRng("NOVA");
  const seqA = [rngA.next(), rngA.next(), rngA.next()];
  const seqB = [rngB.next(), rngB.next(), rngB.next()];
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, [rngC.next(), rngC.next(), rngC.next()]);
});

test("layouts stay inside the corridor and keep a reachable gap", () => {
  for (const seed of SEEDS) {
    for (let level = 1; level <= 500; level++) {
      assertLayout(generateLevel(seed, level));
    }
  }
  assert.equal(PLAY_TOP < PLAY_BOTTOM, true);
  assert.ok(COL_W > 0);
  for (const seed of SEEDS) assertLayout(generateLevel(seed, 9999));
  assert.deepEqual(generateLevel("RIFT", 100000), generateLevel("RIFT", 9999));
});

test("generation modules do not call Math.random or import Phaser", () => {
  const files = walk(join(root, "src"));
  for (const path of files) {
    const text = readFileSync(path, "utf8");
    assert.equal(text.includes("Math.random"), false, path);
    if (/\/(rng|difficulty|levels|storage|palette|sim)\.js$/.test(path)) {
      assert.equal(/phaser/i.test(text), false, path);
    }
  }
});
