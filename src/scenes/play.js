import { normalizeLevel } from "../difficulty.js";
import { ORB_R, PLAYER, VIEW_W, normalizeSeed } from "../levels.js";
import { colors, css, rgb } from "../palette.js";
import { createRun, progressOf, step } from "../sim.js";
import { recordScore } from "../storage.js";

const FONT = "Courier New, Courier, monospace";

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
    this.trail = [];
    this.particles = [];
    this.popups = [];
    this.gfx = this.add.graphics();
    this.scoreText = this.add.text(24, 16, "", {
      fontFamily: FONT,
      fontSize: "26px",
      color: css.bone,
    });
    this.levelText = this.add.text(480, 18, "", {
      fontFamily: FONT,
      fontSize: "22px",
      color: css.bone,
    }).setOrigin(0.5, 0);
    this.seedText = this.add.text(936, 20, "", {
      fontFamily: FONT,
      fontSize: "16px",
      color: css.bone,
    }).setOrigin(1, 0);
    this.progressText = this.add.text(24, 506, "", {
      fontFamily: FONT,
      fontSize: "14px",
      color: css.bone,
    });
    this.banner = this.add.text(480, 250, "", {
      fontFamily: FONT,
      fontSize: "42px",
      color: css.bone,
    }).setOrigin(0.5).setVisible(false);
    this.onKeyDown = (event) => {
      if (event.repeat) return;
      if (this.run && this.run.phase !== "play") this.tap = true;
    };
    this.input.keyboard.addCapture(["UP", "DOWN", "LEFT", "RIGHT", "SPACE"]);
    this.input.keyboard.on("keydown", this.onKeyDown);
    this.input.on("pointerdown", (pointer) => {
      if (!this.run || this.run.phase !== "play") {
        this.tap = true;
        return;
      }
      this.aimY = pointer.y;
    });
    this.input.on("pointermove", (pointer) => {
      if (!pointer.isDown || !this.run || this.run.phase !== "play") return;
      this.aimY = pointer.y;
    });
    this.events.once("shutdown", () => {
      this.input.keyboard.off("keydown", this.onKeyDown);
      this.clearPopups();
    });
    this.draw();
    this.paintHud();
    this.publish();
  }

  readInput(restart) {
    const keys = this.keys;
    const up = keys.up.isDown || keys.w.isDown || keys.a.isDown;
    const down = keys.down.isDown || keys.s.isDown || keys.d.isDown;
    let dir = 0;
    if (up && !down) dir = -1;
    if (down && !up) dir = 1;
    if (dir !== 0) this.aimY = null;
    if (this.run.phase === "play" && this.input.activePointer.isDown) {
      this.aimY = this.input.activePointer.y;
    }
    const tap = this.tap;
    this.tap = false;
    return {
      dir,
      targetY: dir === 0 ? this.aimY : null,
      dash: Phaser.Input.Keyboard.JustDown(keys.space) || Phaser.Input.Keyboard.JustDown(keys.shift),
      restart,
      tap,
    };
  }

  update(_time, delta) {
    // A hitch must not skip a column. 30 Hz is the slowest step we integrate.
    const dt = Math.min(1 / 30, delta / 1000);
    const esc = Phaser.Input.Keyboard.JustDown(this.keys.esc);
    const restart = Phaser.Input.Keyboard.JustDown(this.keys.r);
    if (esc) {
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
      this.burst(PLAYER.screenX, this.run.playerY, colors.bone, 26, 240);
      this.cameras.main.shake(340, 0.007);
      const flash = rgb(colors.bone);
      this.cameras.main.flash(180, flash.r, flash.g, flash.b);
      this.banner.setText("HIT");
      this.banner.setVisible(true);
      return;
    }
    if (ev.type === "clear") {
      recordScore(this.run.score);
      this.banner.setText("SECTOR CLEAR");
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
      this.burst(PLAYER.screenX - 16, this.run.playerY, colors.ship, 6, 80);
    }
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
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

  popup(x, y, label, color) {
    const text = this.add.text(x, y, label, {
      fontFamily: FONT,
      fontSize: "16px",
      color,
    }).setOrigin(0.5);
    this.popups.push({ text, life: 0.55 });
  }

  updatePopups(dt) {
    for (const popup of this.popups) {
      popup.life -= dt;
      popup.text.y -= 38 * dt;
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

  draw() {
    const run = this.run;
    const data = run.data;
    const g = this.gfx;
    const playH = data.playBottom - data.playTop;
    g.clear();
    g.fillStyle(colors.haze, 1);
    g.fillRect(0, data.playTop, VIEW_W, playH);
    g.fillStyle(colors.bone, 0.07);
    const shift = run.travel % 48;
    for (let x = -shift; x < VIEW_W; x += 48) g.fillRect(x, data.playTop, 2, playH);
    g.fillStyle(colors.bone, 0.45);
    g.fillRect(0, data.playTop, VIEW_W, 2);
    g.fillRect(0, data.playBottom - 2, VIEW_W, 2);

    g.fillStyle(colors.bone, 1);
    for (const obstacle of data.obstacles) {
      const sx = obstacle.x - run.travel;
      if (sx > VIEW_W + 30 || sx + obstacle.w < -30) continue;
      this.drawObstacle(g, obstacle, sx);
    }

    const pulse = 0.72 + 0.28 * Math.sin(this.time.now / 140);
    for (let i = 0; i < data.boosts.length; i++) {
      if (run.boostTaken[i]) continue;
      const pad = data.boosts[i];
      const sx = pad.x - run.travel;
      if (sx > VIEW_W + 20 || sx + pad.w < -20) continue;
      g.fillStyle(colors.flare, 1);
      g.fillRect(sx, pad.y, pad.w, pad.h);
      g.fillStyle(colors.ship, 1);
      const cy = pad.y + pad.h / 2;
      g.fillTriangle(sx + 8, cy - 4, sx + 16, cy, sx + 8, cy + 4);
    }
    for (let i = 0; i < data.orbs.length; i++) {
      if (run.orbTaken[i]) continue;
      const orb = data.orbs[i];
      const sx = orb.x - run.travel;
      if (sx < -20 || sx > VIEW_W + 20) continue;
      g.fillStyle(colors.mint, pulse);
      g.fillCircle(sx, orb.y, ORB_R);
      g.fillStyle(colors.ship, 1);
      g.fillCircle(sx, orb.y, 3);
    }

    const gateX = data.gate.x - run.travel;
    if (gateX < VIEW_W + 40 && gateX > -40) {
      g.fillStyle(colors.flare, pulse);
      g.fillRect(gateX, data.playTop, 8, playH);
      g.fillRect(gateX + 16, data.playTop, 4, playH);
      g.fillRect(gateX, data.playTop, 22, 4);
      g.fillRect(gateX, data.playBottom - 4, 22, 4);
    }

    const shipX = PLAYER.screenX;
    for (let i = 0; i < this.trail.length; i++) {
      const alpha = ((i + 1) / this.trail.length) * 0.4;
      g.fillStyle(colors.ship, alpha);
      g.fillCircle(shipX - (this.trail.length - i) * 5, this.trail[i], 2);
    }
    if (run.phase !== "death") {
      const y = run.playerY;
      g.fillStyle(colors.ship, 1);
      g.beginPath();
      g.moveTo(shipX + 16, y);
      g.lineTo(shipX - 14, y - 10);
      g.lineTo(shipX - 4, y);
      g.lineTo(shipX - 14, y + 10);
      g.closePath();
      g.fillPath();
    }
    for (const bit of this.particles) {
      g.fillStyle(bit.color, Math.max(0, bit.life / bit.max));
      g.fillCircle(bit.x, bit.y, bit.r);
    }

    const progress = progressOf(run);
    g.fillStyle(colors.haze, 1);
    g.fillRect(168, 512, 620, 10);
    g.fillStyle(colors.mint, 1);
    g.fillRect(168, 512, 620 * progress, 10);
  }

  drawObstacle(g, obstacle, sx) {
    if (obstacle.type === "spike") {
      const mid = sx + obstacle.w / 2;
      g.fillStyle(colors.bone, 1);
      if (obstacle.side === "top") g.fillTriangle(sx, obstacle.y, sx + obstacle.w, obstacle.y, mid, obstacle.y + obstacle.h);
      else g.fillTriangle(sx, obstacle.y + obstacle.h, sx + obstacle.w, obstacle.y + obstacle.h, mid, obstacle.y);
      return;
    }
    g.fillStyle(colors.bone, 1);
    g.fillRect(sx, obstacle.y, obstacle.w, obstacle.h);
    if (obstacle.type === "bar" && obstacle.h >= 20 && obstacle.w >= 16) {
      g.lineStyle(2, colors.ship, 1);
      g.strokeRect(sx + 4, obstacle.y + 4, obstacle.w - 8, obstacle.h - 8);
      g.lineStyle(0);
    }
  }

  paintHud() {
    const run = this.run;
    this.scoreText.setText("SCORE " + String(Math.floor(run.score)).padStart(6, "0"));
    this.levelText.setText("LEVEL " + run.level);
    this.seedText.setText(run.seed);
    this.progressText.setText("SECTOR " + Math.round(progressOf(run) * 100) + "%");
  }

  publish() {
    window.__vr = {
      game: this.game,
      scene: "play",
      level: this.run.level,
      seed: this.run.seed,
      score: Math.floor(this.run.score),
      playerY: this.run.playerY,
      alive: this.run.alive,
      phase: this.run.phase,
      travel: this.run.travel,
    };
  }
}
