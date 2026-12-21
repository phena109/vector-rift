import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { colors, css } from "../src/palette.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "vendor" || name === "node_modules" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
    }
  return out;
}

function paintTokens(text) {
  const found = new Set();
  for (const match of text.matchAll(/#([0-9a-fA-F]{6})\b/g)) found.add(match[1].toLowerCase());
  for (const match of text.matchAll(/%23([0-9a-fA-F]{6})/g)) found.add(match[1].toLowerCase());
  for (const match of text.matchAll(/\b0x([0-9a-fA-F]{6})\b/g)) found.add(match[1].toLowerCase());
  return [...found];
}

test("palette has 6 to 8 distinct colours and css matches the hex ints", () => {
  const names = Object.keys(colors);
  assert.ok(names.length >= 6 && names.length <= 8);
  assert.equal(new Set(Object.values(colors)).size, names.length);
  assert.deepEqual(Object.keys(css), names);
  for (const name of names) {
    const hex = colors[name].toString(16).padStart(6, "0");
    assert.equal(css[name].toLowerCase(), "#" + hex);
  }
});

test("drawing colours outside palette.js are only the palette set", () => {
  const allowed = new Set(Object.values(css).map((value) => value.slice(1).toLowerCase()));
  const files = walk(root).filter((path) => /\.(js|html|css|svg)$/.test(path));
  for (const path of files) {
    if (path.endsWith(join("src", "palette.js"))) continue;
    const tokens = paintTokens(readFileSync(path, "utf8"));
    for (const token of tokens) {
      assert.ok(allowed.has(token), path + " uses unknown colour " + token);
    }
  }
});
