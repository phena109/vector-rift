// The only colour definitions in the game. Six colours.
// void, haze: dark base. bone, ship: silhouettes. mint, flare: interactables.

export const colors = Object.freeze({
  void: 0x07080e,
  haze: 0x171b28,
  bone: 0xe8ebf2,
  ship: 0xffffff,
  mint: 0x3dffc0,
  flare: 0xff3b7a,
});

export const css = Object.freeze({
  void: "#07080e",
  haze: "#171b28",
  bone: "#e8ebf2",
  ship: "#ffffff",
  mint: "#3dffc0",
  flare: "#ff3b7a",
});

export function rgb(hex) {
  return {
    r: (hex >> 16) & 255,
    g: (hex >> 8) & 255,
    b: hex & 255,
  };
}
