import { colors, css } from "./palette.js";
import { MenuScene } from "./scenes/menu.js";
import { PlayScene } from "./scenes/play.js";

document.documentElement.style.background = css.void;
document.body.style.background = css.void;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 960,
  height: 540,
  backgroundColor: colors.void,
  banner: false,
  audio: { noAudio: true },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    keyboard: true,
    mouse: true,
    touch: true,
    activePointers: 3,
  },
  scene: [MenuScene, PlayScene],
});

window.__vr = {
  game,
  scene: "menu",
  level: 1,
  seed: "RIFT",
  score: 0,
  playerY: null,
  alive: false,
};
