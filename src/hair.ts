// Hair that stands off the skin: manes, tails, ruffs and shaggy coats. Every lock is a narrow strip that is combed over the
// body: it starts along the lie of the coat, gravity pulls it down, and the body's distance function keeps it outside.
import { type Body, type Surface, type Vec, cross, gradient, unit } from "./flesh.ts";
import { clamp, noise, step, stream } from "./noise.ts";
import type { Plan } from "./quadruped.ts";

export type Root = { p: Vec; n: Vec; way: Vec; length: number; width: number; /** How far it stands off at the root, 0 to 1. */ lift: number; /** 0 stiff, 1 hangs straight down. */ droop: number; /** Point of the skin whose bones carry the root. */ hold: number; /** Free end of a tail: the lock leaves the body altogether. */ free?: boolean };
export type Hair = Surface & { uv: Float32Array; /** Skin point that each point follows. */ hold: Uint32Array; /** 0 at the root, 1 at the tip. */ far: Float32Array; root: Uint32Array };

export function comb(flesh: Body, roots: Root[], options: { segments?: number; seed?: number; strips?: number } = {}): Hair {
  const { segments = 6, seed = 1, strips = 4 } = options, random = stream(seed), position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [], hold: number[] = [], far: number[] = [], root: number[] = [];
  roots.forEach((r, number) => {
    const step0 = r.length / segments, f = r.free ? flesh.distance : flesh.near(r.p, r.length + 0.05), base = position.length / 3, strip = Math.floor(random() * strips), mirror = random() < 0.5, away = 0.15 + random() * 0.85;
    let p: Vec = [...r.p], d = unit([r.way[0] + r.n[0] * r.lift * 1.4, r.way[1] + r.n[1] * r.lift * 1.4, r.way[2] + r.n[2] * r.lift * 1.4]), n: Vec = [...r.n];
    const curl = random() * 6.28, bend = (random() - 0.5) * 0.5;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, side = unit(cross(n, d)), w = r.width * (0.5 + 0.5 * step(0, 0.25, t)) * (1 - 0.45 * t) * 0.5;
      for (const s of [-1, 1]) { position.push(p[0] + side[0] * w * s, p[1] + side[1] * w * s, p[2] + side[2] * w * s); normal.push(...unit([n[0] + side[0] * s * 0.45, n[1] + side[1] * s * 0.45, n[2] + side[2] * s * 0.45])); uv.push((strip + ((s > 0) !== mirror ? 0.98 : 0.02)) / strips, t * 0.985 + 0.0075); hold.push(r.hold); far.push(t); root.push(number); }
      if (i === segments) break;
      const pull = r.droop * (0.25 + t) * 1.1;
      d = unit([d[0] + bend * side[0] * 0.25 + Math.sin(curl + t * 5) * side[0] * 0.05, d[1] - pull, d[2] + bend * side[2] * 0.25 + Math.sin(curl + t * 5) * side[2] * 0.05]);
      p = [p[0] + d[0] * step0, p[1] + d[1] * step0, p[2] + d[2] * step0];
      const gap = f(...p), want = r.width * (0.05 + 0.24 * away) * (0.4 + t) + r.lift * r.length * 0.25 * t;
      if (gap < want) { const g = unit(gradient(f, ...p, 0.004)); for (let c = 0; c < 3; c++) p[c] += g[c] * (want - gap); n = unit([n[0] + g[0], n[1] + g[1], n[2] + g[2]]); }
      const back: Vec = [position.at(-3)! - side[0] * w, position.at(-2)! - side[1] * w, position.at(-1)! - side[2] * w];
      d = unit([p[0] - back[0], p[1] - back[1], p[2] - back[2]]);
      const along = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; n = unit([n[0] - d[0] * along, n[1] - d[1] * along, n[2] - d[2] * along]);
    }
    for (let i = 0; i < segments; i++) { const a = base + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  return { position: Float32Array.from(position), normal: Float32Array.from(normal), uv: Float32Array.from(uv), index: Uint32Array.from(index), hold: Uint32Array.from(hold), far: Float32Array.from(far), root: Uint32Array.from(root) };
}

/** Walks from a point inside the body to its skin. */
export function ashore(flesh: Body, from: Vec, way: Vec): Vec {
  let t = 0;
  for (let i = 0; i < 60; i++) { const d = flesh.distance(from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t); if (d > -0.0008) break; t -= Math.min(d, -0.0015); }
  return [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
}
type Hold = (p: Vec) => number;
/** Locks along the crest of the neck, falling to the right with a few to the left, and a forelock between the ears. */
export function mane(flesh: Body, plan: Plan, hold: Hold, o: { count: number; length: number; width: number; forelock?: number; seed?: number }): Root[] {
  const random = stream(o.seed ?? 3), out: Root[] = [], { neck } = plan, last = neck.length - 1;
  for (let i = 0; i < o.count; i++) {
    const t = (i + random()) / o.count, q = 0.5 + t * (last - 0.42), k = Math.min(last - 1, Math.floor(q)), f = q - k, a = neck[k], b = neck[k + 1], at: Vec = [0, 1, 2].map((c) => a.at[c] + (b.at[c] - a.at[c]) * f) as Vec;
    const dir = unit([b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2]]), up: Vec = [0, dir[2], -dir[1]], x = (random() - 0.5) * 0.02, p = ashore(flesh, [x, at[1], at[2]], up), side = random() < 0.86 ? -1 : 1;
    out.push({ p: [p[0] - up[0] * 0.004, p[1] - up[1] * 0.004, p[2] - up[2] * 0.004], n: up, way: unit([side * 1.1, 0.15, -0.35 + random() * 0.3]), length: o.length * (0.72 + 0.4 * random()) * (0.62 + 0.38 * step(0, 0.3, t)) , width: o.width * (0.8 + 0.5 * random()), lift: 0.25, droop: 0.75, hold: hold(p) });
  }
  const { poll, pitch, length: L } = plan.head, a = (pitch * Math.PI) / 180;
  for (let i = 0; i < (o.forelock ?? 0); i++) {
    const x = (random() - 0.5) * 0.09 * L, p = ashore(flesh, [x, poll.y - 0.05 * L, poll.z + 0.03 * L], unit([0, Math.cos(a), Math.sin(a)]));
    out.push({ p, n: unit([0, Math.cos(a), Math.sin(a)]), way: unit([x * 8 + (random() - 0.5) * 0.4, -Math.sin(a), Math.cos(a)]), length: o.length * (0.62 + 0.3 * random()), width: o.width, lift: 0.18, droop: 0.4, hold: hold(p) });
  }
  return out;
}
/** Long hair from the root of the tail to its end. `ground` is how far above the soles it stops. */
export function tail(flesh: Body, plan: Plan, hold: Hold, o: { count: number; width: number; ground: number; from?: number; to?: number; spread?: number; seed?: number }): Root[] {
  const random = stream(o.seed ?? 5), out: Root[] = [], { tail: t } = plan, last = t.length - 1;
  for (let i = 0; i < o.count; i++) {
    const q = last * ((o.from ?? 0.12) + ((o.to ?? 1) - (o.from ?? 0.12)) * random() ** 0.8), k = Math.min(last - 1, Math.floor(q)), f = q - k, a = t[k], b = t[k + 1], at: Vec = [0, 1, 2].map((c) => a.at[c] + (b.at[c] - a.at[c]) * f) as Vec;
    const dir = unit([b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2]]), turn = random() * 6.28, u: Vec = [1, 0, 0], v = cross(dir, u), n = unit([0, 1, 2].map((c) => u[c] * Math.cos(turn) + v[c] * Math.sin(turn)) as Vec), r = (a.side + (b.side - a.side) * f) * 0.7;
    const p: Vec = [at[0] + n[0] * r, at[1] + n[1] * r, at[2] + n[2] * r];
    out.push({ p, n, way: dir, length: Math.max(0.05, (p[1] - o.ground) * (0.82 + 0.25 * random())), width: o.width * (0.75 + 0.5 * random()), lift: (o.spread ?? 0.16) * random(), droop: 0.62, hold: hold(p), free: true });
  }
  return out;
}
/** Locks all over a surface, as long and as dense as `field` says at each point. */
export function scatter(surface: Surface, count: number, field: (i: number) => { length: number; density: number; lift?: number; droop?: number }, way: (i: number) => Vec, width: number, seed = 9): Root[] {
  const random = stream(seed), { index, position: p, normal: q } = surface, sums = new Float64Array(index.length / 3 + 1);
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = [index[t], index[t + 1], index[t + 2]], e: Vec = [p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1], p[j * 3 + 2] - p[i * 3 + 2]], g: Vec = [p[k * 3] - p[i * 3], p[k * 3 + 1] - p[i * 3 + 1], p[k * 3 + 2] - p[i * 3 + 2]];
    sums[t / 3 + 1] = sums[t / 3] + Math.hypot(...cross(e, g)) * field(i).density;
  }
  const all = sums.at(-1)!, out: Root[] = [];
  for (let n = 0; n < count; n++) {
    const want = ((n + random()) / count) * all;
    let low = 0, high = sums.length - 2;
    while (low < high) { const mid = (low + high) >> 1; if (sums[mid + 1] < want) low = mid + 1; else high = mid; }
    let a = random(), b = random(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    const [i, j, k] = [index[low * 3], index[low * 3 + 1], index[low * 3 + 2]], c = 1 - a - b, mix = (x: Float32Array, d: number) => x[i * 3 + d] * a + x[j * 3 + d] * b + x[k * 3 + d] * c, f = field(i);
    if (f.length <= 0) continue;
    const m = unit([mix(q, 0), mix(q, 1), mix(q, 2)]), w = way(i), dot = w[0] * m[0] + w[1] * m[1] + w[2] * m[2], at: Vec = [mix(p, 0), mix(p, 1), mix(p, 2)];
    out.push({ p: [at[0] - m[0] * width * 0.08, at[1] - m[1] * width * 0.08, at[2] - m[2] * width * 0.08], n: m, way: unit([w[0] - m[0] * dot, w[1] - m[1] * dot, w[2] - m[2] * dot]), length: f.length * (0.7 + 0.5 * random()), width: width * (0.8 + 0.5 * random()), lift: f.lift ?? 0.3, droop: f.droop ?? 0.35, hold: i });
  }
  return out;
}

/** Locks of hair as a picture: lightness and cover for `strips` strips side by side, tips at the bottom. */
export function locks(size = 512, strips = 4, seed = 2): Uint8Array {
  const out = new Uint8Array(size * size * 4), random = stream(seed), w = size / strips, light = new Float32Array(size * size), cover = new Float32Array(size * size);
  for (let s = 0; s < strips; s++) for (let h = 0; h < 95; h++) {
    const spread = (random() + random() + random()) / 3, x0 = 0.05 + spread * 0.9, lean = (x0 - 0.5) * (0.25 - 0.75 * random()), wave = random() * 6.28, amp = 0.02 * random(), end = 0.55 + 0.45 * random() ** 0.6, thick = (0.011 + 0.014 * random()) * w, tone = 0.55 + 0.45 * random();
    for (let y = 0; y < size; y++) {
      const t = y / size;
      if (t > end) break;
      const x = (x0 + lean * t * t * 0.8 + amp * Math.sin(wave + t * 7)) * w, r = thick * (1 - 0.85 * step(end * 0.55, end, t)) + 0.35;
      for (let i = Math.max(1, Math.floor(x - r - 1)); i <= Math.min(w - 2, Math.ceil(x + r + 1)); i++) {
        const c = clamp(r - Math.abs(i + 0.5 - x) + 0.5), o = y * size + s * w + i;
        if (c <= 0) continue;
        const shade = tone * (0.78 + 0.3 * (1 - Math.abs(i + 0.5 - x) / (r + 1))) * (0.72 + 0.34 * step(0, 0.35, t));
        light[o] += (shade - light[o]) * Math.min(1, c * 1.2); cover[o] = Math.max(cover[o], c);
      }
    }
  }
  for (let i = 0; i < light.length; i++) { const v = cover[i] > 0.02 ? light[i] : 0.6, k = Math.min(255, 255 * v ** (1 / 1.6)); out.set([k, k, k, Math.min(255, 255 * cover[i])], i * 4); }
  return out;
}

/** Fur in shells: copies of the skin, each a little further out, cut by strands that reach different heights. One picture
 * and the cover of each point decide what is seen, so a plain glTF material can draw it. */
export function shells(surface: Surface & { uv: Float32Array }, length: (i: number) => number, way: (i: number) => Vec, colour: (i: number) => Vec, layers: number, density: number): Surface & { uv: Float32Array; colour: Float32Array; hold: Uint32Array } {
  const keep: number[] = [], { index, position: p, normal: n, uv } = surface;
  for (let t = 0; t < index.length; t += 3) if (length(index[t]) + length(index[t + 1]) + length(index[t + 2]) > 0) keep.push(index[t], index[t + 1], index[t + 2]);
  const order = new Map<number, number>(); for (const i of keep) if (!order.has(i)) order.set(i, order.size);
  const m = order.size, position = new Float32Array(m * layers * 3), normal = new Float32Array(m * layers * 3), out = new Float32Array(m * layers * 2), tint = new Float32Array(m * layers * 4), hold = new Uint32Array(m * layers), faces = new Uint32Array(keep.length * layers);
  for (const [i, j] of order) {
    const l = length(i), w = way(i), c = colour(i);
    for (let s = 0; s < layers; s++) {
      const h = (s + 1) / layers, o = s * m + j, out1 = l * h * (1 - 0.35 * h), lie = l * h * h * 0.75;
      for (let d = 0; d < 3; d++) { position[o * 3 + d] = p[i * 3 + d] + n[i * 3 + d] * out1 + w[d] * lie; normal[o * 3 + d] = n[i * 3 + d]; tint[o * 4 + d] = c[d] * (0.5 + 0.62 * h); }
      out.set([uv[i * 2] * density, uv[i * 2 + 1] * density], o * 2);
      // Strands store their height as cover from 0.5 to 1. This factor brings it below the cut for all that are shorter than the layer.
      tint[o * 4 + 3] = l > 0 ? 0.5 / (0.5 + 0.5 * h * 0.96) : 0; hold[o] = i;
    }
  }
  for (let s = 0; s < layers; s++) keep.forEach((i, t) => { faces[s * keep.length + t] = s * m + order.get(i)!; });
  return { position, normal, uv: out, index: faces, colour: tint, hold };
}
/** The picture that shells are cut by: dots of hair with their height as cover. It repeats without an edge. */
export function stubble(size = 256, count = 2600, seed = 4): Uint8Array {
  const out = new Uint8Array(size * size * 4), random = stream(seed), high = new Float32Array(size * size), light = new Float32Array(size * size).fill(0.7);
  for (let i = 0; i < count; i++) {
    const x = random() * size, y = random() * size, h = 0.25 + 0.75 * random(), r = 1.3 + random() * 1.4, tone = 0.6 + 0.4 * random();
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const d = Math.hypot(a, b) / r, v = h * (1 - d * d * 0.75); if (d >= 1.15 || v <= 0) continue; const o = ((Math.floor(y + b) + size) % size) * size + ((Math.floor(x + a) + size) % size); if (v > high[o]) { high[o] = v; light[o] = tone; } }
  }
  for (let i = 0; i < high.length; i++) { const k = 255 * light[i] ** (1 / 1.5); out.set([k, k, k, Math.round(255 * (high[i] > 0 ? 0.5 + 0.5 * high[i] : 0))], i * 4); }
  return out;
}
export { noise };
