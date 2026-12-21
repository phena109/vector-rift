import { colors, css } from "./palette.js";
import { MenuScene } from "./scenes/menu.js";
import { PlayScene } from "./scenes/play.js";

document.documentElement.style.background = css.void;
document.body.style.background = css.void;
document.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

const viewW = Math.max(1, window.innerWidth || 960);
const viewH = Math.max(1, window.innerHeight || 540);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: viewW,
  height: viewH,
  backgroundColor: colors.void,
  banner: false,
  audio: { noAudio: true },
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  input: {
    keyboard: true,
    mouse: true,
    touch: true,
    activePointers: 4,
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
  playerCross: null,
  alive: false,
  orientation: viewH > viewW ? "portrait" : "landscape",
  buttons: {},
};
