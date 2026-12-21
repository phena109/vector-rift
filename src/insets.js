const EMPTY = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

function px(value) {
  const number = parseFloat(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

export function readSafeInsets() {
  if (typeof document === "undefined") return { ...EMPTY };
  const probe = document.getElementById("safe-probe");
  if (!probe) return { ...EMPTY };
  const style = getComputedStyle(probe);
  return {
    top: px(style.paddingTop),
    right: px(style.paddingRight),
    bottom: px(style.paddingBottom),
    left: px(style.paddingLeft),
  };
}
