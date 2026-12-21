import { normalizeLevel } from "../difficulty.js";
import { readSafeInsets } from "../insets.js";
import { hit, menuChrome } from "../layout.js";
import { normalizeSeed } from "../levels.js";
import { colors, css } from "../palette.js";
import { cycleSeed, randomSeed } from "../seeds.js";
import { getHighScore } from "../storage.js";

const HOLD_MS = 1200;
const HOLD_SLOP = 48;
const FONT = "Courier New, Courier, monospace";

function findPointer(input, id) {
  const list = input.manager && input.manager.pointers;
  if (!list) return null;
  for (let i = 0; i < list.length; i += 1) {
    const pointer = list[i];
    if (pointer && pointer.id === id) return pointer;
  }
  return null;
}

function entropy() {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    return buf[0];
  }
  return Date.now();
}

function label(scene, color, size) {
  return scene.add.text(0, 0, "", {
    fontFamily: FONT,
    fontSize: size + "px",
    color,
  });
}

export class MenuScene extends Phaser.Scene {
  constructor() {
    super("menu");
  }

  init(data = {}) {
    this.seed = normalizeSeed(data.seed || "RIFT");
    this.level = normalizeLevel(data.level || 1);
    this.editing = false;
    this.highVisible = false;
    this.hold = null;
    this.hDown = false;
    this.hStart = 0;
    this.digitAt = 0;
    this.started = false;
  }

  create() {
    const params = new URLSearchParams(window.location.search);
    if (!window.__vrDirectDone && (params.has("seed") || params.has("level"))) {
      window.__vrDirectDone = true;
      this.scene.start("play", {
        seed: params.get("seed") || "RIFT",
        level: params.get("level") || 1,
      });
      return;
    }

    this.cameras.main.setBackgroundColor(colors.void);
    this.input.mouse.disableContextMenu();
    this.keys = this.input.keyboard.addKeys({ h: "H" });
    this.input.keyboard.addCapture(["SPACE", "UP", "DOWN", "LEFT", "RIGHT"]);
    this.gfx = this.add.graphics();
    this.title = label(this, css.bone, 40).setOrigin(0.5);
    this.startText = label(this, css.void, 22).setOrigin(0.5);
    this.seedText = label(this, css.ship, 20).setOrigin(0.5);
    this.levelText = label(this, css.ship, 20).setOrigin(0.5);
    this.prevText = label(this, css.bone, 28).setOrigin(0.5);
    this.nextText = label(this, css.bone, 28).setOrigin(0.5);
    this.randomText = label(this, css.bone, 18).setOrigin(0.5);
    this.minusText = label(this, css.bone, 32).setOrigin(0.5);
    this.plusText = label(this, css.bone, 32).setOrigin(0.5);
    this.hintA = label(this, css.bone, 18).setOrigin(0.5, 0);
    this.hintB = label(this, css.bone, 18).setOrigin(0.5, 0);
    this.highText = null;
    this.onKeyDown = (event) => this.onKey(event);
    this.input.keyboard.on("keydown", this.onKeyDown);
    this.input.on("pointerdown", (pointer) => this.onPointer(pointer));
    this.onResize = (gameSize) => this.applyLayout(gameSize.width, gameSize.height);
    this.scale.on("resize", this.onResize);
    this.events.once("shutdown", () => {
      this.input.keyboard.off("keydown", this.onKeyDown);
      this.scale.off("resize", this.onResize);
    });
    this.applyLayout(this.scale.width, this.scale.height);
    this.refreshText();
    this.draw();
    this.publish();
  }

  applyLayout(width, height) {
    this.chrome = menuChrome(width, height, readSafeInsets());
    const chrome = this.chrome;
    this.title.setPosition(chrome.cx, chrome.titleY).setFontSize(chrome.titleSize).setText("VECTOR RIFT");
    this.placeButton(this.startText, chrome.start, Math.max(20, chrome.bodySize));
    this.placeButton(this.prevText, chrome.seedPrev, 28);
    this.placeButton(this.nextText, chrome.seedNext, 28);
    this.placeButton(this.randomText, chrome.random, Math.max(18, chrome.bodySize - 2));
    this.placeButton(this.minusText, chrome.minus, 32);
    this.placeButton(this.plusText, chrome.plus, 32);
    this.seedText.setPosition(chrome.seedLabel.x, chrome.seedLabel.y).setFontSize(chrome.seedLabel.size);
    this.levelText.setPosition(chrome.levelLabel.x, chrome.levelLabel.y).setFontSize(chrome.levelLabel.size);
    const wrap = Math.max(120, width - 28);
    this.hintA.setAlign("center").setWordWrapWidth(wrap);
    this.hintB.setAlign("center").setWordWrapWidth(wrap);
    this.hintA.setPosition(chrome.hintA.x, chrome.hintA.y).setFontSize(chrome.hintA.size).setText(chrome.hintA.text);
    this.hintB.setPosition(chrome.hintB.x, chrome.hintB.y).setFontSize(chrome.hintB.size).setText(chrome.hintB.text);
    if (this.highText) {
      this.highText.setPosition(chrome.high.x, chrome.high.y).setFontSize(chrome.high.size);
    }
  }

  placeButton(text, rect, size) {
    text.setPosition(rect.x + rect.w / 2, rect.y + rect.h / 2);
    text.setFontSize(size);
    text.setText(rect.label);
  }

  zoneAt(x, y) {
    const chrome = this.chrome;
    if (hit(chrome.titleZone, x, y)) return "title";
    if (hit(chrome.seedPrev, x, y)) return "seedPrev";
    if (hit(chrome.seedNext, x, y)) return "seedNext";
    if (hit(chrome.random, x, y)) return "random";
    if (hit(chrome.minus, x, y)) return "minus";
    if (hit(chrome.plus, x, y)) return "plus";
    if (hit(chrome.seedHit, x, y)) return "seed";
    if (hit(chrome.start, x, y)) return "start";
    return "";
  }

  onPointer(pointer) {
    const zone = this.zoneAt(pointer.x, pointer.y);
    if (zone === "title") {
      this.hold = { id: pointer.id, x: pointer.x, y: pointer.y, t: this.time.now };
      return;
    }
    this.hold = null;
    if (zone === "seed") {
      this.editing = !this.editing;
      return;
    }
    this.editing = false;
    if (zone === "seedPrev") {
      this.seed = cycleSeed(this.seed, -1);
      this.refreshText();
      return;
    }
    if (zone === "seedNext") {
      this.seed = cycleSeed(this.seed, 1);
      this.refreshText();
      return;
    }
    if (zone === "random") {
      this.seed = randomSeed(entropy(), this.seed);
      this.refreshText();
      return;
    }
    if (zone === "minus") {
      this.bump(-1);
      return;
    }
    if (zone === "plus") {
      this.bump(1);
      return;
    }
    this.startGame();
  }

  onKey(event) {
    if (event.repeat && event.key !== "Backspace") return;
    if (event.key === "Enter" || event.key === " ") {
      this.startGame();
      return;
    }
    if (event.key === "Escape") {
      this.editing = false;
      return;
    }
    if (this.editing) {
      if (event.key === "Backspace") {
        this.seed = this.seed.slice(0, -1);
      } else if (event.key.length === 1 && this.seed.length < 16 && event.key > " " && event.key <= "~") {
        this.seed += event.key;
      }
      this.refreshText();
      return;
    }
    if (event.key === "-" || event.key === "_") this.bump(-1);
    if (event.key === "=" || event.key === "+") this.bump(1);
    if (event.key >= "0" && event.key <= "9") this.typeDigit(event.key);
  }

  typeDigit(char) {
    const digit = char.charCodeAt(0) - 48;
    const now = this.time.now;
    if (now - this.digitAt > 800) this.level = digit;
    else this.level = this.level * 10 + digit;
    if (this.level > 9999) this.level = digit;
    if (this.level < 1) this.level = 1;
    this.digitAt = now;
    this.refreshText();
  }

  bump(delta) {
    this.level = Math.min(9999, Math.max(1, this.level + delta));
    this.refreshText();
  }

  reveal() {
    if (this.highVisible) return;
    this.highVisible = true;
    const chrome = this.chrome;
    this.highText = this.add.text(chrome.high.x, chrome.high.y, "HIGH SCORE: " + getHighScore(), {
      fontFamily: FONT,
      fontSize: chrome.high.size + "px",
      color: css.mint,
    }).setOrigin(0.5);
  }

  startGame() {
    if (this.started) return;
    this.started = true;
    this.scene.start("play", {
      seed: normalizeSeed(this.seed),
      level: normalizeLevel(this.level),
    });
  }

  refreshText() {
    const shown = this.seed || "";
    const caret = this.editing && Math.floor(this.time.now / 400) % 2 === 0 ? "_" : "";
    this.seedText.setText("SEED  " + shown + caret);
    this.levelText.setText("LEVEL  " + this.level);
  }

  drawEmblem(emblem) {
    const g = this.gfx;
    const cx = emblem.x;
    const cy = emblem.y;
    const s = emblem.s;
    const tri = (color, ax, ay, bx, by, cx0, cy0) => {
      g.fillStyle(color, 1);
      g.fillTriangle(
        cx + (ax - 480) * s,
        cy + (ay - 86) * s,
        cx + (bx - 480) * s,
        cy + (by - 86) * s,
        cx + (cx0 - 480) * s,
        cy + (cy0 - 86) * s,
      );
    };
    tri(colors.ship, 550, 86, 410, 52, 410, 120);
    tri(colors.void, 512, 86, 438, 66, 438, 106);
    tri(colors.ship, 496, 86, 452, 74, 452, 98);
  }

  drawButton(rect, fill) {
    const g = this.gfx;
    g.fillStyle(fill, 1);
    g.fillRect(rect.x, rect.y, rect.w, rect.h);
    g.lineStyle(2, colors.bone, 1);
    g.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
    g.lineStyle(0);
  }

  draw() {
    const g = this.gfx;
    const chrome = this.chrome;
    g.clear();
    this.drawEmblem(chrome.emblem);
    this.drawButton(chrome.start, colors.bone);
    this.drawButton(chrome.seedPrev, colors.haze);
    this.drawButton(chrome.seedNext, colors.haze);
    this.drawButton(chrome.random, colors.haze);
    this.drawButton(chrome.minus, colors.haze);
    this.drawButton(chrome.plus, colors.haze);
    if (this.editing) {
      const zone = chrome.seedHit;
      g.fillStyle(colors.ship, 1);
      g.fillRect(zone.x, zone.y + zone.h - 3, zone.w, 2);
    }
  }

  update() {
    if (this.started) return;
    if (this.hold) {
      const tracked = findPointer(this.input, this.hold.id);
      const active = this.input.activePointer;
      const pointer = tracked && tracked.isDown ? tracked : active;
      if (!pointer || !pointer.isDown) {
        this.hold = null;
      } else {
        const dx = pointer.x - this.hold.x;
        const dy = pointer.y - this.hold.y;
        if (dx * dx + dy * dy > HOLD_SLOP * HOLD_SLOP) this.hold = null;
        else if (this.time.now - this.hold.t >= HOLD_MS) {
          this.hold = null;
          this.reveal();
        }
      }
    }
    if (!this.editing && this.keys.h.isDown) {
      if (!this.hDown) {
        this.hDown = true;
        this.hStart = this.time.now;
      } else if (this.hStart && this.time.now - this.hStart >= HOLD_MS) {
        this.hStart = 0;
        this.reveal();
      }
    } else {
      this.hDown = false;
      this.hStart = 0;
    }
    this.refreshText();
    this.draw();
    this.publish();
  }

  publish() {
    const canvas = this.game.canvas.getBoundingClientRect();
    const chrome = this.chrome;
    window.__vr = {
      game: this.game,
      scene: "menu",
      level: normalizeLevel(this.level),
      seed: normalizeSeed(this.seed),
      score: 0,
      playerY: null,
      playerCross: null,
      alive: false,
      phase: "menu",
      highScoreVisible: this.highVisible,
      orientation: chrome.orientation,
      viewW: this.scale.width,
      viewH: this.scale.height,
      hudSize: chrome.bodySize,
      buttons: {
        title: chrome.titleZone,
        start: chrome.start,
        seedPrev: chrome.seedPrev,
        seedNext: chrome.seedNext,
        random: chrome.random,
        minus: chrome.minus,
        plus: chrome.plus,
        seed: chrome.seedHit,
      },
      canvas: { x: canvas.x, y: canvas.y, w: canvas.width, h: canvas.height },
    };
  }
}
