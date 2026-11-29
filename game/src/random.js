// Determinism, so a seed always grows the same quarry and a screenshot can be staged from it.
// createRandom is mulberry32; hash2 gives every block cell a stable 0..1 value for its grain.
// The arithmetic here is fixed on purpose: changing a constant would regrow every seeded world.

const STEP = 0x6d2b79f5;
const TWO_32 = 4294967296;

export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + STEP) | 0;
    // Two avalanching multiplies, then the top bits are normalised into 0..1.
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / TWO_32;
  };
}

export function hash2(x, y) {
  // Two per-axis odd multipliers, folded together and finished with one more mix.
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / TWO_32;
}

export function range(random, lo, hi) {
  return lo + random() * (hi - lo);
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
