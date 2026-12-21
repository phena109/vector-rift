import assert from "node:assert/strict";
import test from "node:test";
import {
  BASE_OBSTACLE_DENSITY,
  BASE_SPAWN_RATE,
  BASE_SPEED_MULTIPLIER,
  DENSITY_GROWTH,
  SPAWN_GROWTH,
  SPEED_GROWTH,
  difficultyForLevel,
} from "../src/difficulty.js";

const KEYS = ["spawnRate", "obstacleDensity", "speedMultiplier"];

test("level 1 returns the documented bases and growth rates", () => {
  assert.equal(BASE_SPAWN_RATE, 1);
  assert.equal(BASE_OBSTACLE_DENSITY, 0.55);
  assert.equal(BASE_SPEED_MULTIPLIER, 1);
  assert.equal(SPAWN_GROWTH, 0.0045);
  assert.equal(DENSITY_GROWTH, 0.005);
  assert.equal(SPEED_GROWTH, 0.004);
  assert.deepEqual(difficultyForLevel(1), {
    spawnRate: BASE_SPAWN_RATE,
    obstacleDensity: BASE_OBSTACLE_DENSITY,
    speedMultiplier: BASE_SPEED_MULTIPLIER,
  });
  assert.deepEqual(difficultyForLevel(1.9), difficultyForLevel(1));
  assert.deepEqual(difficultyForLevel(0), difficultyForLevel(1));
});

test("levels 1 through 500 grow by a constant compound ratio", () => {
  const expected = {
    spawnRate: 1 + SPAWN_GROWTH,
    obstacleDensity: 1 + DENSITY_GROWTH,
    speedMultiplier: 1 + SPEED_GROWTH,
  };
  const ratios = { spawnRate: [], obstacleDensity: [], speedMultiplier: [] };
  let prev = difficultyForLevel(1);
  for (let level = 2; level <= 500; level++) {
    const next = difficultyForLevel(level);
    for (const key of KEYS) {
      assert.ok(Number.isFinite(next[key]), key + " finite at " + level);
      assert.ok(next[key] > prev[key], key + " increases at " + level);
      const ratio = next[key] / prev[key];
      const err = Math.abs(ratio - expected[key]);
      assert.ok(err < 1e-8, key + " ratio " + ratio + " at " + level);
      ratios[key].push(ratio);
    }
    prev = next;
  }
  for (const key of KEYS) {
    const span = Math.max(...ratios[key]) - Math.min(...ratios[key]);
    assert.ok(span < 1e-8, key + " ratio spike " + span);
  }
  const at500 = difficultyForLevel(500);
  for (const key of KEYS) {
    assert.ok(at500[key] < 20 * difficultyForLevel(1)[key]);
    assert.ok(at500[key] > 5 * (key === "obstacleDensity" ? 0.55 : 1));
    assert.ok(Number.isFinite(difficultyForLevel(9999)[key]));
  }
  assert.deepEqual(difficultyForLevel(1000000), difficultyForLevel(9999));
});
