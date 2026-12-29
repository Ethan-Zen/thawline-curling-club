// A seeded generator (mulberry32) so every match, and every screenshot scene, can be replayed.

export function createRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomRange(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}
