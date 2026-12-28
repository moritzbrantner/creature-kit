// Repeatable randomness in space.
export function hash(x: number, y: number, z: number, seed = 0) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x9e3779b1) ^ Math.imul(seed | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Smooth noise from -1 to 1 with features about one unit wide. */
export function noise(x: number, y: number, z: number, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const l = (a: number, b: number, t: number) => a + (b - a) * t, c = (a: number, b: number, d: number) => hash(i + a, j + b, k + d, seed);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
export function rough(x: number, y: number, z: number, octaves = 4, seed = 0) {
  let sum = 0, a = 0.5;
  for (let o = 0; o < octaves; o++) { sum += a * noise(x, y, z, seed + o * 17); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
  return sum;
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function stream(seed: number) { let n = 0; return () => hash(n++, seed, 7, 31); }
