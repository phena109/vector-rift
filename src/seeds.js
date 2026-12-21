export const SEED_WORDS = Object.freeze([
  "RIFT",
  "NOVA",
  "ION",
  "FLUX",
  "VEIL",
  "APEX",
  "DRIFT",
  "PULSE",
  "HALO",
  "ECHO",
  "QUARK",
  "NYX",
  "BOLT",
  "GLYPH",
  "ORBIT",
  "SHADE",
]);

function indexOfSeed(current) {
  const key = String(current ?? "").trim().toUpperCase();
  return SEED_WORDS.findIndex((word) => word.toUpperCase() === key);
}

export function cycleSeed(current, delta) {
  const step = delta < 0 ? -1 : 1;
  const found = indexOfSeed(current);
  const index = found < 0 ? (step > 0 ? -1 : 0) : found;
  const next = (index + step) % SEED_WORDS.length;
  return SEED_WORDS[(next + SEED_WORDS.length) % SEED_WORDS.length];
}

export function randomSeed(entropy, current) {
  const value = Math.abs(Math.floor(Number(entropy)));
  const index = (Number.isFinite(value) ? value : 0) % SEED_WORDS.length;
  const word = SEED_WORDS[index];
  const key = String(current ?? "").trim().toUpperCase();
  if (word.toUpperCase() === key) return SEED_WORDS[(index + 1) % SEED_WORDS.length];
  return word;
}
