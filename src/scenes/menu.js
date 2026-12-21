import { normalizeLevel } from "../difficulty.js";
import { normalizeSeed } from "../levels.js";
import { colors, css } from "../palette.js";
import { getHighScore } from "../storage.js";

const HOLD_MS = 1200;
const FONT = "Courier New, Courier, monospace";

function hit(rect, x, y) {
  return x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h;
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
    this.title = this.add.text(480, 156, "VECTOR RIFT", {
      fontFamily: FONT,
      fontSize: "52px",
      color: css.bone,
    }).setOrigin(0.5);
    this.prompt = this.add.text(480, 206, "Press Enter / Tap to start", {
      fontFamily: FONT,
      fontSize: "18px",
      color: css.bone,
    }).setOrigin(0.5).setAlpha(0.8);
    this.seedText = this.add.text(480, 276, "", {
      fontFamily: FONT,
      fontSize: "22px",
      color: css.ship,
    }).setOrigin(0.5);
    this.levelText = this.add.text(480, 334, "", {
      fontFamily: FONT,
      fontSize: "22px",
      color: css.ship,
    }).setOrigin(0.5);
    this.hintA = this.add.text(480, 412, "Arrows or WASD move. Space or Shift dash.", {
      fontFamily: FONT,
      fontSize: "15px",
      color: css.bone,
    }).setOrigin(0.5).setAlpha(0.75);
    this.hintB = this.add.text(480, 438, "Tap or hold to steer. R restarts. Esc returns here.", {
      fontFamily: FONT,
      fontSize: "15px",
      color: css.bone,
    }).setOrigin(0.5).setAlpha(0.75);
    this.highText = null;
    this.zones = {
      title: { x: 200, y: 28, w: 560, h: 168 },
      seed: { x: 320, y: 252, w: 320, h: 44 },
      minus: { x: 292, y: 308, w: 64, h: 48 },
      plus: { x: 604, y: 308, w: 64, h: 48 },
    };
    this.onKeyDown = (event) => this.onKey(event);
    this.input.keyboard.on("keydown", this.onKeyDown);
    this.input.on("pointerdown", (pointer) => this.onPointer(pointer));
    this.events.once("shutdown", () => {
      this.input.keyboard.off("keydown", this.onKeyDown);
    });
    this.refreshText();
    this.draw();
    this.publish();
  }

  zoneAt(x, y) {
    if (hit(this.zones.title, x, y)) return "title";
    if (hit(this.zones.seed, x, y)) return "seed";
    if (hit(this.zones.minus, x, y)) return "minus";
    if (hit(this.zones.plus, x, y)) return "plus";
    return "";
  }

  onPointer(pointer) {
    const zone = this.zoneAt(pointer.x, pointer.y);
    if (zone === "title") {
      this.hold = { x: pointer.x, y: pointer.y, t: this.time.now };
      return;
    }
    this.hold = null;
    if (zone === "seed") {
      this.editing = true;
      return;
    }
    this.editing = false;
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
    this.highText = this.add.text(480, 496, "HIGH SCORE: " + getHighScore(), {
      fontFamily: FONT,
      fontSize: "20px",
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

  draw() {
    const g = this.gfx;
    g.clear();
    g.fillStyle(colors.haze, 1);
    g.fillRect(220, 236, 520, 128);
    g.fillStyle(colors.ship, 1);
    g.fillTriangle(550, 86, 410, 52, 410, 120);
    g.fillStyle(colors.void, 1);
    g.fillTriangle(512, 86, 438, 66, 438, 106);
    g.fillStyle(colors.ship, 1);
    g.fillTriangle(496, 86, 452, 74, 452, 98);
    g.fillStyle(colors.bone, 1);
    g.fillRect(316, 330, 28, 4);
    g.fillRect(622, 330, 28, 4);
    g.fillRect(634, 318, 4, 28);
    if (this.editing) {
      g.fillRect(390, 294, 180, 2);
    }
  }

  update() {
    if (this.started) return;
    const pointer = this.input.activePointer;
    if (this.hold) {
      if (!pointer.isDown) {
        this.hold = null;
      } else {
        const dx = pointer.x - this.hold.x;
        const dy = pointer.y - this.hold.y;
        if (dx * dx + dy * dy > 400) this.hold = null;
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
    window.__vr = {
      game: this.game,
      scene: "menu",
      level: normalizeLevel(this.level),
      seed: normalizeSeed(this.seed),
      score: 0,
      playerY: null,
      alive: false,
      phase: "menu",
      highScoreVisible: this.highVisible,
    };
  }
}
