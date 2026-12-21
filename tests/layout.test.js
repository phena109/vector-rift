import assert from "node:assert/strict";
import test from "node:test";
import {
  crossDelta,
  fitLabel,
  hit,
  layoutFrame,
  menuChrome,
  orientationOf,
  playChrome,
  screenToWorld,
  worldRectToScreen,
  worldToScreen,
} from "../src/layout.js";
import { cycleSeed, randomSeed, SEED_WORDS } from "../src/seeds.js";

function inside(rect, width, height) {
  assert.ok(rect.x >= -0.5, "x " + rect.x);
  assert.ok(rect.y >= -0.5, "y " + rect.y);
  assert.ok(rect.x + rect.w <= width + 0.5, "right " + (rect.x + rect.w));
  assert.ok(rect.y + rect.h <= height + 0.5, "bottom " + (rect.y + rect.h));
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function assertTap(rect) {
  assert.ok(rect.w >= 44, "w " + rect.w);
  assert.ok(rect.h >= 44, "h " + rect.h);
}

test("orientation follows the taller side and a square stays landscape", () => {
  assert.equal(orientationOf(390, 844), "portrait");
  assert.equal(orientationOf(844, 390), "landscape");
  assert.equal(orientationOf(800, 800), "landscape");
});

test("portrait puts the ship below hazards that are ahead in the corridor", () => {
  const frame = layoutFrame(390, 844);
  assert.equal(frame.orientation, "portrait");
  assert.ok(frame.boxH > 830);
  assert.ok(frame.boxW > 350);
  assert.ok(frame.originX > 0 && frame.originX < 24);
  assert.ok(Math.abs(frame.originY) < 1);
  const ship = worldToScreen(frame, 176, 280);
  const ahead = worldToScreen(frame, 700, 280);
  assert.ok(ahead.y < ship.y - 100);
  assert.ok(ship.y > 500);
  const right = worldToScreen(frame, 176, 400);
  assert.ok(right.x > ship.x);
  const leftWall = worldToScreen(frame, 176, frame.cross0);
  const rightWall = worldToScreen(frame, 176, frame.cross0 + frame.boxW / frame.scale);
  assert.ok(Math.abs(leftWall.x - frame.originX) < 1e-6);
  assert.ok(Math.abs(rightWall.x - (frame.originX + frame.boxW)) < 1e-6);
});

test("landscape keeps travel running to the right", () => {
  const frame = layoutFrame(844, 390);
  assert.equal(frame.orientation, "landscape");
  assert.ok(Math.abs(frame.originY) < 0.6);
  assert.ok(Math.abs(frame.originY + frame.boxH - 390) < 0.6);
  const ship = worldToScreen(frame, 176, 280);
  const ahead = worldToScreen(frame, 700, 280);
  assert.ok(ahead.x > ship.x + 100);
  assert.ok(Math.abs(ahead.y - ship.y) < 1);
});

test("screen and world coordinates round-trip and a slab swaps axes in portrait", () => {
  for (const size of [[390, 844], [844, 390], [540, 960]]) {
    const frame = layoutFrame(size[0], size[1]);
    for (const point of [[0, 0], [176, 280], [960, 540], [400, 72]]) {
      const screen = worldToScreen(frame, point[0], point[1]);
      const back = screenToWorld(frame, screen.x, screen.y);
      assert.ok(Math.abs(back.x - point[0]) < 1e-6);
      assert.ok(Math.abs(back.y - point[1]) < 1e-6);
    }
  }
  const frame = layoutFrame(540, 960);
  const slab = worldRectToScreen(frame, 100, 72, 44, 120);
  assert.equal(frame.scale, 1);
  assert.ok(Math.abs(slab.w - 120) < 1e-6);
  assert.ok(Math.abs(slab.h - 44) < 1e-6);
  assert.ok(Math.abs(slab.x - frame.originX) < 1e-6);
  assert.ok(Math.abs(slab.y - (960 - 144)) < 1e-6);
  const flat = worldRectToScreen(layoutFrame(960, 540), 10, 20, 30, 40);
  assert.deepEqual(flat, { x: 10, y: 20, w: 30, h: 40 });
});

test("a cross-axis drag maps one screen pixel to one world pixel of ship motion", () => {
  const portrait = layoutFrame(390, 844);
  const pixels = 40;
  const world = crossDelta(portrait, pixels, 999);
  assert.ok(Math.abs(world * portrait.scale - pixels) < 1e-6);
  assert.equal(crossDelta(portrait, 0, 80), 0);
  const landscape = layoutFrame(844, 390);
  assert.ok(Math.abs(crossDelta(landscape, 999, pixels) * landscape.scale - pixels) < 1e-6);
  assert.equal(crossDelta(landscape, 80, 0), 0);
});

test("safe insets keep the world box and the play buttons inside the safe rect", () => {
  const safe = { top: 40, right: 10, bottom: 24, left: 16 };
  const frame = layoutFrame(390, 844, safe);
  assert.ok(frame.originX >= 16 - 0.1);
  assert.ok(frame.originY >= 40 - 0.1);
  assert.ok(frame.originX + frame.boxW <= 390 - 10 + 0.1);
  assert.ok(frame.originY + frame.boxH <= 844 - 24 + 0.1);
  const chrome = playChrome(frame);
  for (const name of ["menu", "restart", "dash"]) {
    const rect = chrome[name];
    assertTap(rect);
    inside(rect, 390, 844);
    assert.ok(rect.y >= 40);
    assert.ok(rect.x >= 16);
  }
});

test("play buttons are large, separated, and the HUD type is at least 18px on a phone", () => {
  for (const size of [[390, 844], [844, 390], [320, 568]]) {
    const frame = layoutFrame(size[0], size[1]);
    const chrome = playChrome(frame);
    for (const name of ["menu", "restart", "dash"]) {
      assertTap(chrome[name]);
      inside(chrome[name], size[0], size[1]);
    }
    assert.equal(overlaps(chrome.menu, chrome.restart), false);
    assert.equal(overlaps(chrome.menu, chrome.dash), false);
    assert.equal(overlaps(chrome.restart, chrome.dash), false);
    assert.ok(chrome.menu.x + chrome.menu.w < chrome.restart.x);
    assert.ok(chrome.dash.y >= chrome.menu.y + chrome.menu.h);
    assert.ok(chrome.score.size >= 18);
    assert.ok(chrome.meta.size >= 18);
    assert.ok(chrome.progress.size >= 18);
    assert.ok(chrome.score.maxWidth >= 120);
    assert.ok(chrome.meta.maxWidth >= 40);
    assert.ok(chrome.meta.x + chrome.meta.maxWidth <= chrome.dash.x);
    inside(chrome.bar, size[0], size[1]);
    assert.ok(chrome.bar.x + chrome.bar.w <= chrome.dash.x + 0.5);
  }
});

test("menu targets are at least 44px and stay on screen in both orientations", () => {
  for (const size of [[390, 844], [844, 390], [320, 568]]) {
    const chrome = menuChrome(size[0], size[1]);
    const names = ["start", "seedPrev", "seedNext", "random", "minus", "plus", "titleZone", "seedHit"];
    for (const name of names) {
      inside(chrome[name], size[0], size[1]);
      if (name !== "titleZone") assertTap(chrome[name]);
    }
    assert.ok(chrome.titleZone.h >= 44);
    assert.ok(chrome.titleSize >= 28);
    assert.ok(chrome.hintA.size >= 18);
    assert.ok(chrome.bodySize >= 18);
    assert.equal(overlaps(chrome.titleZone, chrome.start), false);
    assert.equal(overlaps(chrome.seedPrev, chrome.seedNext), false);
    assert.equal(overlaps(chrome.minus, chrome.plus), false);
    assert.equal(overlaps(chrome.seedPrev, chrome.seedHit), false);
    assert.equal(overlaps(chrome.seedNext, chrome.seedHit), false);
    assert.equal(overlaps(chrome.random, chrome.minus), false);
    assert.ok(chrome.hintA.y >= 0 && chrome.hintA.y < size[1]);
    assert.ok(chrome.hintB.y > chrome.hintA.y && chrome.hintB.y < size[1]);
    assert.ok(chrome.high.y < size[1]);
    assert.equal(hit(chrome.start, chrome.start.x + 4, chrome.start.y + 4), true);
    assert.equal(hit(chrome.start, chrome.start.x - 2, chrome.start.y), false);
  }
});

test("the high score clears the hint block on a phone", () => {
  const cases = [
    { size: [320, 568], lines: 2 },
    { size: [390, 844], lines: 1 },
  ];
  for (const item of cases) {
    const chrome = menuChrome(item.size[0], item.size[1]);
    const highTop = chrome.high.y - chrome.high.size / 2;
    const hintBottom = chrome.hintB.y + chrome.hintSize * item.lines;
    assert.ok(highTop >= hintBottom, item.size.join("x") + " high top " + highTop);
    assert.ok(chrome.high.y + chrome.high.size / 2 <= item.size[1]);
  }
});

test("a fitted label stays inside its slot and keeps the long form when it fits", () => {
  const measure = (text, px) => text.length * px * 0.6;
  const wide = fitLabel("SCORE 1234567", "1234567", 170, 20, measure);
  assert.equal(wide.text, "SCORE 1234567");
  assert.equal(wide.size, 20);
  assert.ok(measure(wide.text, wide.size) <= 170);

  const phone = fitLabel("SCORE 1234567", "1234567", 120, 18, measure);
  assert.equal(phone.text, "1234567");
  assert.equal(phone.size, 18);
  assert.ok(measure(phone.text, phone.size) <= 120);

  const tight = fitLabel("SCORE " + "8".repeat(15), "8".repeat(15), 108, 18, measure);
  assert.equal(tight.text, "8".repeat(15));
  assert.equal(tight.size, 12);
  assert.ok(measure(tight.text, tight.size) <= 108);

  const level = fitLabel("LEVEL 9999  ABCDEFGHIJKL", "LEVEL 9999", 200, 18, measure);
  assert.equal(level.text, "LEVEL 9999");
  assert.equal(level.size, 18);
  assert.ok(measure(level.text, level.size) <= 200);
});

test("seed words cycle in order and a random pick stays on the list", () => {
  assert.equal(cycleSeed("RIFT", 1), "NOVA");
  assert.equal(cycleSeed("RIFT", -1), "SHADE");
  assert.equal(cycleSeed("SHADE", 1), "RIFT");
  assert.equal(cycleSeed("custom", 1), "RIFT");
  assert.equal(cycleSeed("custom", -1), "SHADE");
  assert.equal(cycleSeed("nova", 1), "ION");
  const picked = randomSeed(2, "RIFT");
  assert.equal(SEED_WORDS.includes(picked), true);
  assert.equal(picked, randomSeed(2, "RIFT"));
  assert.notEqual(randomSeed(0, "RIFT"), "RIFT");
  assert.equal(randomSeed(0, "NOVA"), "RIFT");
});
