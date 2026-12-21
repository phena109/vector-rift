// World view stays 960 by 540. Portrait rotates that view 90° clockwise
// so travel runs up the screen and the cross axis runs left to right.

import { PLAY_BOTTOM, PLAY_TOP, VIEW_H, VIEW_W } from "./levels.js";

export const WORLD_W = VIEW_W;
export const WORLD_H = VIEW_H;

const ZERO_SAFE = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

function positive(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

export function safeInsets(partial) {
  const source = partial || ZERO_SAFE;
  return {
    top: positive(source.top),
    right: positive(source.right),
    bottom: positive(source.bottom),
    left: positive(source.left),
  };
}

export function orientationOf(width, height) {
  if (!(height > width)) return "landscape";
  return "portrait";
}

export function layoutFrame(viewW, viewH, safe) {
  const insets = safeInsets(safe);
  const width = Math.max(1, Number(viewW) || 1);
  const height = Math.max(1, Number(viewH) || 1);
  const orientation = orientationOf(width, height);
  const availW = Math.max(1, width - insets.left - insets.right);
  const availH = Math.max(1, height - insets.top - insets.bottom);
  const portrait = orientation === "portrait";
  const boxW = portrait ? PLAY_BOTTOM - PLAY_TOP : WORLD_W;
  const boxH = portrait ? WORLD_W : WORLD_H;
  const scale = Math.min(availW / boxW, availH / boxH);
  const usedW = boxW * scale;
  const usedH = boxH * scale;
  return {
    orientation,
    viewW: width,
    viewH: height,
    scale,
    originX: insets.left + (availW - usedW) / 2,
    originY: insets.top + (availH - usedH) / 2,
    boxW: usedW,
    boxH: usedH,
    cross0: portrait ? PLAY_TOP : 0,
    safe: insets,
  };
}

export function worldToScreen(frame, worldX, worldY) {
  const scale = frame.scale;
  if (frame.orientation === "portrait") {
    return {
      x: frame.originX + (worldY - frame.cross0) * scale,
      y: frame.originY + (WORLD_W - worldX) * scale,
    };
  }
  return {
    x: frame.originX + worldX * scale,
    y: frame.originY + worldY * scale,
  };
}

export function screenToWorld(frame, screenX, screenY) {
  const scale = frame.scale || 1;
  if (frame.orientation === "portrait") {
    return {
      x: WORLD_W - (screenY - frame.originY) / scale,
      y: frame.cross0 + (screenX - frame.originX) / scale,
    };
  }
  return {
    x: (screenX - frame.originX) / scale,
    y: (screenY - frame.originY) / scale,
  };
}

export function worldRectToScreen(frame, x, y, w, h) {
  const scale = frame.scale;
  if (frame.orientation === "portrait") {
    return {
      x: frame.originX + (y - frame.cross0) * scale,
      y: frame.originY + (WORLD_W - (x + w)) * scale,
      w: h * scale,
      h: w * scale,
    };
  }
  return {
    x: frame.originX + x * scale,
    y: frame.originY + y * scale,
    w: w * scale,
    h: h * scale,
  };
}

// Screen pixels along the cross axis, converted into world units.
// Portrait cross axis is horizontal. Landscape cross axis is vertical.
export function crossDelta(frame, dx, dy) {
  const scale = frame.scale || 1;
  if (frame.orientation === "portrait") return dx / scale;
  return dy / scale;
}

export function hit(rect, x, y) {
  if (!rect) return false;
  return x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h;
}

function button(x, y, w, h, label) {
  return { x, y, w, h, label };
}

export function playChrome(frame) {
  const viewW = frame.viewW;
  const viewH = frame.viewH;
  const safe = frame.safe;
  const left = safe.left + 8;
  const top = safe.top + 8;
  const right = viewW - safe.right - 8;
  const bottom = viewH - safe.bottom - 8;
  const hud = Math.max(18, Math.min(26, Math.round(Math.min(viewW, viewH) / 18)));
  const rowH = Math.max(48, Math.min(64, Math.round(Math.min(viewW, viewH) * 0.14)));
  const narrow = right - left < 340;
  const menuW = narrow ? 68 : 76;
  const restartW = narrow ? 100 : 112;
  const menu = button(left, top, menuW, rowH, "MENU");
  const restart = button(right - restartW, top, restartW, rowH, "RESTART");
  const dashW = Math.max(96, rowH + 40);
  const dashH = Math.max(56, rowH);
  const dash = button(right - dashW, bottom - dashH, dashW, dashH, "DASH");
  const gapLeft = menu.x + menu.w + 8;
  const gapRight = restart.x - 8;
  const score = {
    x: (gapLeft + gapRight) / 2,
    y: top + rowH / 2,
    size: Math.max(18, hud - 2),
    align: "center",
    maxWidth: Math.max(0, gapRight - gapLeft),
  };
  const barH = 10;
  const bar = {
    x: left,
    y: bottom - barH,
    w: Math.max(40, dash.x - left - 12),
    h: barH,
  };
  const progress = {
    x: left,
    y: bar.y - 6,
    size: hud,
    align: "left",
  };
  const meta = {
    x: left,
    y: progress.y - hud - 4,
    size: hud,
    align: "left",
    maxWidth: Math.max(0, dash.x - left - 8),
  };
  const banner = {
    x: viewW / 2,
    y: viewH * 0.46,
    size: Math.max(32, hud + 16),
  };
  return { menu, restart, dash, score, meta, progress, bar, banner, hud };
}

export function fitLabel(full, short, maxWidth, size, measure, minSize = 12) {
  let px = size;
  if (!(measure(full, px) > maxWidth)) return { text: full, size: px };
  if (!(measure(short, px) > maxWidth)) return { text: short, size: px };
  while (px > minSize && measure(short, px) > maxWidth) px -= 1;
  return { text: short, size: px };
}

function linesFor(text, size, width) {
  const per = Math.max(1, Math.floor(width / (size * 0.6)));
  return Math.max(1, Math.ceil(String(text).length / per));
}

function menuPortrait(left, top, right, bottom, innerW, innerH) {
  const cx = (left + right) / 2;
  const pad = Math.max(12, Math.round(innerW * 0.04));
  const btnH = Math.max(48, Math.min(64, Math.round(innerH * 0.072)));
  const side = Math.max(56, btnH);
  const titleSize = Math.max(32, Math.min(48, Math.round(innerW * 0.112)));
  const bodySize = Math.max(18, Math.min(24, Math.round(innerW * 0.055)));
  const hintSize = 18;
  const emblem = { x: cx, y: top + Math.max(36, Math.round(innerH * 0.07)), s: Math.min(1.05, innerW / 400) };
  const titleY = emblem.y + Math.round(54 * emblem.s) + 8;
  const titleZone = {
    x: left + pad,
    y: top,
    w: innerW - pad * 2,
    h: Math.max(88, titleY - top + titleSize * 0.55),
  };
  let y = titleZone.y + titleZone.h + 12;
  const startW = Math.min(innerW - pad * 2, 340);
  const start = button(cx - startW / 2, y, startW, btnH + 8, "TAP START");
  y += start.h + Math.max(16, Math.round(innerH * 0.028));
  const sideW = side + 4;
  const seedPrev = button(left + pad, y, sideW, btnH, "<");
  const seedNext = button(right - pad - sideW, y, sideW, btnH, ">");
  const seedLabel = { x: cx, y: y + btnH / 2, size: bodySize };
  const seedHit = {
    x: seedPrev.x + seedPrev.w + 6,
    y,
    w: Math.max(44, seedNext.x - seedPrev.x - seedPrev.w - 12),
    h: btnH,
  };
  y += btnH + 12;
  const randW = Math.max(132, Math.min(200, innerW - pad * 2));
  const random = button(cx - randW / 2, y, randW, btnH, "RANDOM");
  y += btnH + 16;
  const minus = button(left + pad, y, sideW, btnH, "-");
  const plus = button(right - pad - sideW, y, sideW, btnH, "+");
  const levelLabel = { x: cx, y: y + btnH / 2, size: bodySize };
  y += btnH + Math.max(18, Math.round(innerH * 0.03));
  const hintA = { x: cx, y, size: hintSize, text: "Drag to steer. Tap DASH to burst." };
  y += hintSize * 2 + 8;
  const hintB = { x: cx, y, size: hintSize, text: "Set the seed and the level here." };
  const hintWrap = Math.max(120, innerW - 28);
  const hintBLines = linesFor(hintB.text, hintSize, hintWrap);
  const high = {
    x: cx,
    y: Math.min(bottom - bodySize, y + hintSize * hintBLines + bodySize),
    size: bodySize,
  };
  return {
    orientation: "portrait",
    cx,
    titleY,
    titleSize,
    bodySize,
    hintSize,
    emblem,
    titleZone,
    start,
    seedPrev,
    seedNext,
    seedHit,
    seedLabel,
    random,
    minus,
    plus,
    levelLabel,
    hintA,
    hintB,
    high,
  };
}

function menuLandscape(left, top, right, bottom, innerW, innerH) {
  const pad = 12;
  const mid = left + Math.round(innerW * 0.5);
  const btnH = Math.max(48, Math.min(56, Math.round(innerH * 0.15)));
  const titleSize = Math.max(28, Math.min(36, Math.round(innerH * 0.09)));
  const bodySize = Math.max(18, Math.min(22, Math.round(innerH * 0.058)));
  const hintSize = 18;
  const cxL = (left + pad + mid - pad) / 2;
  const colR = mid + pad;
  const rightEdge = right - pad;
  const cxR = (colR + rightEdge) / 2;
  const side = Math.max(52, btnH);
  const emblem = { x: cxL, y: top + 30, s: 0.46 };
  const titleY = top + 68;
  const titleZone = {
    x: left + 4,
    y: top + 4,
    w: mid - left - 16,
    h: titleY - (top + 4) + titleSize * 0.55,
  };
  const startW = Math.min(260, mid - left - pad * 2);
  const start = button(cxL - startW / 2, titleZone.y + titleZone.h + 8, startW, btnH, "TAP START");
  const hintA = {
    x: (left + right) / 2,
    y: bottom - hintSize * 2 - 16,
    size: hintSize,
    text: "Drag to steer. Tap DASH to burst.",
  };
  const hintB = {
    x: (left + right) / 2,
    y: bottom - hintSize - 8,
    size: hintSize,
    text: "Set the seed and the level here.",
  };
  const seedY = top + 20;
  const seedPrev = button(colR, seedY, side, btnH, "<");
  const seedNext = button(rightEdge - side, seedY, side, btnH, ">");
  const seedLabel = { x: cxR, y: seedY + btnH / 2, size: bodySize };
  const seedHit = {
    x: seedPrev.x + seedPrev.w + 6,
    y: seedY,
    w: Math.max(44, seedNext.x - seedPrev.x - seedPrev.w - 12),
    h: btnH,
  };
  const random = button(cxR - 70, seedY + btnH + 10, 140, btnH, "RANDOM");
  const levelY = random.y + random.h + 12;
  const minus = button(colR, levelY, side, btnH, "-");
  const plus = button(rightEdge - side, levelY, side, btnH, "+");
  const levelLabel = { x: cxR, y: levelY + btnH / 2, size: bodySize };
  const high = { x: cxL, y: start.y + start.h + 28, size: bodySize };
  return {
    orientation: "landscape",
    cx: cxL,
    titleY,
    titleSize,
    bodySize,
    hintSize,
    emblem,
    titleZone,
    start,
    seedPrev,
    seedNext,
    seedHit,
    seedLabel,
    random,
    minus,
    plus,
    levelLabel,
    hintA,
    hintB,
    high,
  };
}

export function menuChrome(viewW, viewH, safe) {
  const width = Math.max(1, Number(viewW) || 1);
  const height = Math.max(1, Number(viewH) || 1);
  const insets = safeInsets(safe);
  const left = insets.left;
  const top = insets.top;
  const right = width - insets.right;
  const bottom = height - insets.bottom;
  const innerW = Math.max(1, right - left);
  const innerH = Math.max(1, bottom - top);
  if (orientationOf(width, height) === "portrait") {
    return menuPortrait(left, top, right, bottom, innerW, innerH);
  }
  return menuLandscape(left, top, right, bottom, innerW, innerH);
}
