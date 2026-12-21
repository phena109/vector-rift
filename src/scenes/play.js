import { normalizeLevel } from "../difficulty.js";
import { readSafeInsets } from "../insets.js";
import { crossDelta, fitLabel, hit, layoutFrame, playChrome, worldRectToScreen, worldToScreen } from "../layout.js";
import { ORB_R, PLAYER, VIEW_W, normalizeSeed } from "../levels.js";
import { colors, css, rgb } from "../palette.js";
import { createRun, progressOf, step } from "../sim.js";
import { recordScore } from "../storage.js";

const FONT = "Courier New, Courier, monospace";

function hudText(scene, originX, originY) {
  return scene.add.text(0, 0, "", {
    fontFamily: FONT,
    fontSize: "18px",
    color: css.bone,
  }).setOrigin(originX, originY).setDepth(10);
}

function plate(text) {
  return text.setBackgroundColor(css.haze).setPadding(4, 3, 4, 3);
}

function placeFitted(obj, full, short, limit, size, x, y) {
  const fitted = fitLabel(full, short, limit, size, (text, px) => {
    obj.setFontSize(px);
    obj.setText(text);
    return obj.width;
  });
  obj.setFontSize(fitted.size);
  obj.setText(fitted.text);
  obj.setPosition(x, y);
}

export class PlayScene extends Phaser.Scene {
  constructor() {
    super("play");
  }

  init(data = {}) {
    this.seed = normalizeSeed(data.seed || "RIFT");
    this.levelNum = normalizeLevel(data.level || 1);
  }

  create() {
    this.cameras.main.setBackgroundColor(colors.void);
    this.input.mouse.disableContextMenu();
    this.keys = this.input.keyboard.addKeys({
      up: "UP",
      down: "DOWN",
      left: "LEFT",
      right: "RIGHT",
      w: "W",
      a: "A",
      s: "S",
      d: "D",
      space: "SPACE",
      shift: "SHIFT",
      r: "R",
      esc: "ESC",
      enter: "ENTER",
    });
    this.run = createRun(this.seed, this.levelNum, 0);
    this.aimY = null;
    this.tap = false;
    this.dashQueued = false;
    this.restartQueued = false;
    this.leaveQueued = false;
    this.steerId = null;
    this.dragX = 0;
    this.dragY = 0;
    this.lastCrossDir = 0;
    this.trail = [];
    this.particles = [];
    this.popups = [];
    this.gfx = this.add.graphics().setDepth(0);
    this.ui = this.add.graphics().setDepth(8);
    this.scoreText = plate(hudText(this, 0.5, 0.5));
    this.metaText = plate(hudText(this, 0, 1));
    this.progressText = plate(hudText(this, 0, 1));
    this.menuText = hudText(this, 0.5, 0.5);
    this.restartText = hudText(this, 0.5, 0.5);
    this.dashText = hudText(this, 0.5, 0.5);
    this.dashText.setColor(css.ship);
    this.banner = plate(this.add.text(0, 0, "", {
      fontFamily: FONT,
      fontSize: "42px",
      color: css.bone,
    }).setOrigin(0.5).setDepth(12).setVisible(false));
    this.onKeyDown = (event) => {
      if (event.repeat) return;
      if (this.run && this.run.phase !== "play") this.tap = true;
    };
    this.input.keyboard.addCapture(["UP", "DOWN", "LEFT", "RIGHT", "SPACE"]);
    this.input.keyboard.on("keydown", this.onKeyDown);
    this.input.on("pointerdown", (pointer) => this.onPointerDown(pointer));
    this.input.on("pointermove", (pointer) => this.onPointerMove(pointer));
    this.input.on("pointerup", (pointer) => this.onPointerUp(pointer));
    this.input.on("pointerupoutside", (pointer) => this.onPointerUp(pointer));
    this.onResize = (gameSize) => this.applyLayout(gameSize.width, gameSize.height);
    this.scale.on("resize", this.onResize);
    this.events.once("shutdown", () => {
      this.input.keyboard.off("keydown", this.onKeyDown);
      this.scale.off("resize", this.onResize);
      this.clearPopups();
    });
    this.applyLayout(this.scale.width, this.scale.height);
    this.draw();
    this.paintHud();
    this.publish();
  }

  applyLayout(width, height) {
    const next = layoutFrame(width, height, readSafeInsets());
    if (this.frame && next.orientation !== this.frame.orientation) this.steerId = null;
    this.frame = next;
    this.chrome = playChrome(next);
    const chrome = this.chrome;
    this.banner.setPosition(chrome.banner.x, chrome.banner.y).setFontSize(chrome.banner.size);
    this.menuText.setFontSize(18);
    this.restartText.setFontSize(18);
    this.dashText.setFontSize(Math.max(18, Math.min(22, Math.round(chrome.dash.h * 0.34))));
  }

  onPointerDown(pointer) {
    const chrome = this.chrome;
    if (hit(chrome.menu, pointer.x, pointer.y)) {
      this.leaveQueued = true;
      return;
    }
    if (hit(chrome.restart, pointer.x, pointer.y)) {
      this.restartQueued = true;
      return;
    }
    if (!this.run || this.run.phase !== "play") {
      this.tap = true;
      return;
    }
    if (hit(chrome.dash, pointer.x, pointer.y) || this.steerId != null) {
      this.queueDash();
      return;
    }
    this.steerId = pointer.id;
    this.dragX = pointer.x;
    this.dragY = pointer.y;
    if (this.aimY == null) this.aimY = this.run.playerY;
  }

  onPointerMove(pointer) {
    if (pointer.id !== this.steerId || !pointer.isDown) return;
    if (!this.run || this.run.phase !== "play") return;
    const dx = pointer.x - this.dragX;
    const dy = pointer.y - this.dragY;
    this.dragX = pointer.x;
    this.dragY = pointer.y;
    const delta = crossDelta(this.frame, dx, dy);
    if (!delta) return;
    if (this.aimY == null) this.aimY = this.run.playerY;
    this.aimY += delta;
    const sign = Math.sign(delta);
    if (sign) this.lastCrossDir = sign;
  }

  onPointerUp(pointer) {
    if (pointer.id === this.steerId) this.steerId = null;
  }

  queueDash() {
    if (!this.lastCrossDir) this.lastCrossDir = 1;
    this.dashQueued = true;
  }

  readInput(restart) {
    const keys = this.keys;
    const portrait = this.frame.orientation === "portrait";
    let dir = 0;
    if (portrait) {
      const left = keys.left.isDown || keys.a.isDown || keys.up.isDown || keys.w.isDown;
      const right = keys.right.isDown || keys.d.isDown || keys.down.isDown || keys.s.isDown;
      if (left && !right) dir = -1;
      if (right && !left) dir = 1;
    } else {
      const up = keys.up.isDown || keys.w.isDown || keys.a.isDown;
      const down = keys.down.isDown || keys.s.isDown || keys.d.isDown;
      if (up && !down) dir = -1;
      if (down && !up) dir = 1;
    }
    if (dir !== 0) {
      this.aimY = null;
      this.lastCrossDir = dir;
    }
    const dash = this.dashQueued
      || Phaser.Input.Keyboard.JustDown(keys.space)
      || Phaser.Input.Keyboard.JustDown(keys.shift);
    this.dashQueued = false;
    let dirOut = dir;
    if (dash && dirOut === 0) {
      dirOut = this.lastCrossDir || 1;
      this.lastCrossDir = dirOut;
    }
    let target = dirOut === 0 ? this.aimY : null;
    if (this.run.dashMs > 0 && !dash && dir === 0) {
      dirOut = 0;
      target = null;
    }
    const tap = this.tap;
    this.tap = false;
    return { dir: dirOut, targetY: target, dash, restart, tap };
  }

  update(_time, delta) {
    const dt = Math.min(1 / 30, delta / 1000);
    const restart = this.restartQueued || Phaser.Input.Keyboard.JustDown(this.keys.r);
    this.restartQueued = false;
    if (this.leaveQueued || Phaser.Input.Keyboard.JustDown(this.keys.esc)) {
      recordScore(this.run.score);
      this.scene.start("menu", { seed: this.run.seed, level: this.run.level });
      return;
    }
    if (restart) recordScore(this.run.score);
    this.run = step(this.run, dt, this.readInput(restart));
    for (const ev of this.run.events) this.onEvent(ev);
    if (this.run.phase === "play") {
      this.trail.push(this.run.playerY);
      if (this.trail.length > 14) this.trail.shift();
    }
    this.updateParticles(dt);
    this.updatePopups(dt);
    this.draw();
    this.paintHud();
    this.publish();
  }

  onEvent(ev) {
    if (ev.type === "die") {
      recordScore(this.run.score);
      this.aimY = null;
      this.steerId = null;
      this.burst(PLAYER.screenX, this.run.playerY, colors.bone, 26, 240);
      this.cameras.main.shake(340, 0.007);
      const flash = rgb(colors.bone);
      this.cameras.main.flash(180, flash.r, flash.g, flash.b);
      this.banner.setText("HIT");
      this.banner.setColor(css.bone);
      this.banner.setVisible(true);
      return;
    }
    if (ev.type === "clear") {
      recordScore(this.run.score);
      this.banner.setText("SECTOR CLEAR");
      this.banner.setColor(css.flare);
      this.banner.setVisible(true);
      this.popup(480, 300, "+" + ev.n, css.flare);
      this.burst(PLAYER.screenX + 30, this.run.playerY, colors.flare, 16, 160);
      return;
    }
    if (ev.type === "restart" || ev.type === "advance") {
      this.aimY = null;
      this.banner.setVisible(false);
      this.trail.length = 0;
      this.particles.length = 0;
      this.clearPopups();
      return;
    }
    if (ev.type === "orb") {
      const x = ev.x - this.run.travel;
      this.popup(x, ev.y, "+" + ev.n, css.mint);
      this.burst(x, ev.y, colors.mint, 8, 110);
      return;
    }
    if (ev.type === "boost") {
      const x = ev.x + ev.w / 2 - this.run.travel;
      this.popup(x, ev.y, "+" + ev.n, css.flare);
      this.burst(x, ev.y, colors.flare, 8, 90);
      return;
    }
    if (ev.type === "dash") {
      this.aimY = null;
      this.burst(PLAYER.screenX - 16, this.run.playerY, colors.ship, 6, 80);
    }
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.42,
        max: 0.42,
        color,
        r: 2.4,
      });
    }
  }

  updateParticles(dt) {
    for (const bit of this.particles) {
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.life -= dt;
    }
    this.particles = this.particles.filter((bit) => bit.life > 0);
  }

  popup(x, y, labelText, color) {
    const text = plate(this.add.text(0, 0, labelText, {
      fontFamily: FONT,
      fontSize: "18px",
      color,
    }).setOrigin(0.5).setDepth(6));
    this.popups.push({ text, life: 0.55, x, y, lift: 0 });
  }

  updatePopups(dt) {
    for (const popup of this.popups) {
      popup.life -= dt;
      popup.lift += 42 * dt;
      const point = worldToScreen(this.frame, popup.x, popup.y);
      popup.text.setPosition(point.x, point.y - popup.lift);
      popup.text.setAlpha(Math.max(0, popup.life / 0.55));
    }
    this.popups = this.popups.filter((popup) => {
      if (popup.life > 0) return true;
      popup.text.destroy();
      return false;
    });
  }

  clearPopups() {
    for (const popup of this.popups) popup.text.destroy();
    this.popups.length = 0;
  }

  fillWorld(x, y, w, h, color, alpha) {
    const rect = worldRectToScreen(this.frame, x, y, w, h);
    this.gfx.fillStyle(color, alpha);
    this.gfx.fillRect(rect.x, rect.y, Math.max(0, rect.w), Math.max(0, rect.h));
  }

  worldCircle(x, y, radius, color, alpha) {
    const point = worldToScreen(this.frame, x, y);
    this.gfx.fillStyle(color, alpha);
    this.gfx.fillCircle(point.x, point.y, radius * this.frame.scale);
  }

  worldTri(x1, y1, x2, y2, x3, y3, color) {
    const a = worldToScreen(this.frame, x1, y1);
    const b = worldToScreen(this.frame, x2, y2);
    const c = worldToScreen(this.frame, x3, y3);
    this.gfx.fillStyle(color, 1);
    this.gfx.fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
  }

  draw() {
    const run = this.run;
    const data = run.data;
    const playH = data.playBottom - data.playTop;
    this.gfx.clear();
    this.fillWorld(0, data.playTop, VIEW_W, playH, colors.haze, 1);
    const shift = run.travel % 48;
    for (let x = -shift; x < VIEW_W; x += 48) {
      this.fillWorld(x, data.playTop, 2, playH, colors.bone, 0.07);
    }
    this.fillWorld(0, data.playTop, VIEW_W, 2, colors.bone, 0.45);
    this.fillWorld(0, data.playBottom - 2, VIEW_W, 2, colors.bone, 0.45);

    for (const obstacle of data.obstacles) {
      const sx = obstacle.x - run.travel;
      if (sx > VIEW_W + 30 || sx + obstacle.w < -30) continue;
      this.drawObstacle(obstacle, sx);
    }

    const pulse = 0.72 + 0.28 * Math.sin(this.time.now / 140);
    for (let i = 0; i < data.boosts.length; i += 1) {
      if (run.boostTaken[i]) continue;
      const pad = data.boosts[i];
      const sx = pad.x - run.travel;
      if (sx > VIEW_W + 20 || sx + pad.w < -20) continue;
      this.fillWorld(sx, pad.y, pad.w, pad.h, colors.flare, 1);
      const cy = pad.y + pad.h / 2;
      this.worldTri(sx + 8, cy - 4, sx + 16, cy, sx + 8, cy + 4, colors.ship);
    }
    for (let i = 0; i < data.orbs.length; i += 1) {
      if (run.orbTaken[i]) continue;
      const orb = data.orbs[i];
      const sx = orb.x - run.travel;
      if (sx < -20 || sx > VIEW_W + 20) continue;
      this.worldCircle(sx, orb.y, ORB_R, colors.mint, pulse);
      this.worldCircle(sx, orb.y, 3, colors.ship, 1);
    }

    const gateX = data.gate.x - run.travel;
    if (gateX < VIEW_W + 40 && gateX > -40) {
      this.fillWorld(gateX, data.playTop, 8, playH, colors.flare, pulse);
      this.fillWorld(gateX + 16, data.playTop, 4, playH, colors.flare, pulse);
      this.fillWorld(gateX, data.playTop, 22, 4, colors.flare, pulse);
      this.fillWorld(gateX, data.playBottom - 4, 22, 4, colors.flare, pulse);
    }

    const shipX = PLAYER.screenX;
    for (let i = 0; i < this.trail.length; i += 1) {
      const alpha = ((i + 1) / this.trail.length) * 0.4;
      this.worldCircle(shipX - (this.trail.length - i) * 5, this.trail[i], 2, colors.ship, alpha);
    }
    if (run.phase !== "death") {
      const y = run.playerY;
      const nose = worldToScreen(this.frame, shipX + 16, y);
      const tailTop = worldToScreen(this.frame, shipX - 14, y - 10);
      const notch = worldToScreen(this.frame, shipX - 4, y);
      const tailBot = worldToScreen(this.frame, shipX - 14, y + 10);
      this.gfx.fillStyle(colors.ship, 1);
      this.gfx.beginPath();
      this.gfx.moveTo(nose.x, nose.y);
      this.gfx.lineTo(tailTop.x, tailTop.y);
      this.gfx.lineTo(notch.x, notch.y);
      this.gfx.lineTo(tailBot.x, tailBot.y);
      this.gfx.closePath();
      this.gfx.fillPath();
    }
    for (const bit of this.particles) {
      this.worldCircle(bit.x, bit.y, bit.r, bit.color, Math.max(0, bit.life / bit.max));
    }
    this.drawUi();
  }

  drawObstacle(obstacle, sx) {
    if (obstacle.type === "spike") {
      const mid = sx + obstacle.w / 2;
      if (obstacle.side === "top") {
        this.worldTri(sx, obstacle.y, sx + obstacle.w, obstacle.y, mid, obstacle.y + obstacle.h, colors.bone);
      } else {
        this.worldTri(sx, obstacle.y + obstacle.h, sx + obstacle.w, obstacle.y + obstacle.h, mid, obstacle.y, colors.bone);
      }
      return;
    }
    this.fillWorld(sx, obstacle.y, obstacle.w, obstacle.h, colors.bone, 1);
    if (obstacle.type === "bar" && obstacle.h >= 20 && obstacle.w >= 16) {
      const inner = worldRectToScreen(this.frame, sx + 4, obstacle.y + 4, obstacle.w - 8, obstacle.h - 8);
      this.gfx.lineStyle(Math.max(1, 2 * this.frame.scale), colors.ship, 1);
      this.gfx.strokeRect(inner.x, inner.y, inner.w, inner.h);
      this.gfx.lineStyle(0);
    }
  }

  drawUi() {
    const g = this.ui;
    const chrome = this.chrome;
    g.clear();
    this.panel(chrome.menu, colors.haze, 1);
    this.panel(chrome.restart, colors.haze, 1);
    const cooled = this.run.dashCd > 0;
    this.panel(chrome.dash, colors.flare, cooled ? 0.45 : 1);
    const progress = progressOf(this.run);
    g.fillStyle(colors.bone, 0.2);
    g.fillRect(chrome.bar.x, chrome.bar.y, chrome.bar.w, chrome.bar.h);
    g.fillStyle(colors.mint, 1);
    g.fillRect(chrome.bar.x, chrome.bar.y, chrome.bar.w * progress, chrome.bar.h);
  }

  panel(rect, color, alpha) {
    const g = this.ui;
    g.fillStyle(color, alpha);
    g.fillRect(rect.x, rect.y, rect.w, rect.h);
    g.lineStyle(2, colors.bone, 0.95);
    g.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
    g.lineStyle(0);
  }

  paintHud() {
    const run = this.run;
    const chrome = this.chrome;
    const digits = String(Math.floor(run.score)).padStart(6, "0");
    placeFitted(
      this.scoreText,
      "SCORE " + digits,
      digits,
      chrome.score.maxWidth,
      chrome.score.size,
      chrome.score.x,
      chrome.score.y,
    );
    const shownSeed = run.seed.length > 12 ? run.seed.slice(0, 12) : run.seed;
    placeFitted(
      this.metaText,
      "LEVEL " + run.level + "  " + shownSeed,
      "LEVEL " + run.level,
      chrome.meta.maxWidth,
      chrome.meta.size,
      chrome.meta.x,
      chrome.meta.y,
    );
    this.progressText.setFontSize(chrome.progress.size);
    this.progressText.setText("SECTOR " + Math.round(progressOf(run) * 100) + "%");
    this.progressText.setPosition(chrome.progress.x, chrome.progress.y);
    this.menuText.setText("MENU");
    this.restartText.setText("RESTART");
    this.dashText.setText("DASH");
    this.menuText.setPosition(chrome.menu.x + chrome.menu.w / 2, chrome.menu.y + chrome.menu.h / 2);
    this.restartText.setPosition(chrome.restart.x + chrome.restart.w / 2, chrome.restart.y + chrome.restart.h / 2);
    this.dashText.setPosition(chrome.dash.x + chrome.dash.w / 2, chrome.dash.y + chrome.dash.h / 2);
  }

  publish() {
    const ship = worldToScreen(this.frame, PLAYER.screenX, this.run.playerY);
    const canvas = this.game.canvas.getBoundingClientRect();
    window.__vr = {
      game: this.game,
      scene: "play",
      level: this.run.level,
      seed: this.run.seed,
      score: Math.floor(this.run.score),
      playerY: this.run.playerY,
      playerCross: this.run.playerY,
      alive: this.run.alive,
      phase: this.run.phase,
      travel: this.run.travel,
      orientation: this.frame.orientation,
      viewW: this.frame.viewW,
      viewH: this.frame.viewH,
      scale: this.frame.scale,
      hudSize: this.chrome.score.size,
      lastCrossDir: this.lastCrossDir,
      shipScreen: { x: ship.x, y: ship.y },
      buttons: {
        menu: this.chrome.menu,
        restart: this.chrome.restart,
        dash: this.chrome.dash,
      },
      canvas: { x: canvas.x, y: canvas.y, w: canvas.width, h: canvas.height },
    };
  }
}
