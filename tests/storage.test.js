import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { HIGH_SCORE_KEY, getHighScore, recordScore } from "../src/storage.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "vendor" || name === "node_modules" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith(".js") || name.endsWith(".html")) out.push(path);
  }
  return out;
}

function installStorage() {
  const mem = new Map();
  const sessionCalls = [];
  globalThis.localStorage = {
    getItem(key) {
      return mem.has(key) ? mem.get(key) : null;
    },
    setItem(key, value) {
      mem.set(String(key), String(value));
    },
    removeItem(key) {
      mem.delete(key);
    },
  };
  globalThis.sessionStorage = new Proxy(
    {},
    {
      get(_target, prop) {
        sessionCalls.push(String(prop));
        throw new Error("session storage touched");
      },
      set(_target, prop) {
        sessionCalls.push(String(prop));
        throw new Error("session storage touched");
      },
    },
  );
  return { mem, sessionCalls };
}

test("recordScore writes localStorage, keeps the max, and ignores session storage", () => {
  const { mem, sessionCalls } = installStorage();
  assert.equal(getHighScore(), 0);
  assert.equal(recordScore(10), 10);
  assert.equal(recordScore(3), 10);
  assert.equal(recordScore(40.9), 40);
  assert.equal(getHighScore(), 40);
  assert.equal(mem.get(HIGH_SCORE_KEY), "40");
  assert.equal(HIGH_SCORE_KEY, "vector-rift.highScore");
  assert.deepEqual(sessionCalls, []);
});

test("a broken localStorage does not throw", () => {
  globalThis.localStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };
  assert.equal(getHighScore(), 0);
  assert.equal(recordScore(25), 25);
  globalThis.localStorage = undefined;
  assert.equal(getHighScore(), 0);
  assert.equal(recordScore(8), 8);
});

test("source does not reference session storage", () => {
  const files = walk(join(root, "src")).concat(join(root, "index.html"));
  for (const path of files) {
    const text = readFileSync(path, "utf8");
    assert.equal(text.includes("sessionStorage"), false, path);
  }
});
