// Styles: what an animal is made of. A style may change the measures, carve the body, and paint its skin. The skeleton and
// the gaits stay the same, so a creature of any style walks.
import { type Colour, ink } from "./coat.ts";
import type { Shape, Vec } from "./flesh.ts";
import { clamp, hash, noise, rough, step } from "./noise.ts";
import type { Plan } from "./quadruped.ts";
import type { Site } from "./site.ts";

export type Finish = { colour: Colour; rough: number; metal: number; /** Height above the skin in metres. */ height: number; glow?: Colour; /** 0 is clear, 1 is solid. */ cover?: number };
/** A photographed surface that repeats: linear colour and height, `span` metres wide. */
export type Photograph = { size: number; colour: Float32Array; height: Float32Array; span: number };
export type Style = {
  id: string; title: string; text: string;
  /** Other proportions, and parts that this material cannot leave out. */ plan?(plan: Plan): Plan;
  /** Changes the distance to the skin. `h` is the height of the hip. */ carve?(d: number, x: number, y: number, z: number, h: number): number;
  /** Paints a place. Without it the coat of the animal is used. */ finish?(s: Site, h: number, photograph?: Photograph): Finish;
  /** Number of triangles against the natural animal, and flat faces as a knife leaves them. */ share?: number; facets?: boolean;
  /** Hair that stands off is left out. */ bald?: boolean; /** Colour and roughness of the eyes, if they are not real ones. */ eye?: [string, number]; glows?: boolean; clear?: boolean; photograph?: string; wings?(row: number, along: number, across: number, luck: number): Colour;
};
const mix = (a: Colour, b: Colour, t: number): Colour => { const k = clamp(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
const times = (a: Colour, k: number): Colour => [a[0] * k, a[1] * k, a[2] * k];

/** Mane and tail as solid shapes, for materials in which single hairs cannot be made. */
export function solidHair(plan: Plan): Plan {
  if (!plan.switch) return plan;
  const end = plan.tail.at(-1)!, root = plan.tail[1], h = plan.hind.top.y, extra: Shape[] = [...plan.extra ?? []], z = end.at[2] - 0.012 * h, at = (t: number): Vec => [0, end.at[1] + (plan.switch! - end.at[1]) * t, z - 0.03 * h * Math.sin(t * 3)], bush = plan.foot.kind === "hoof" ? 1 : 0.62;
  extra.push({ kind: "tube", mark: "mane", k: 0.02 * h, cap: 1.4, bone: [`tail${plan.tail.length - 1}`, "switch1", "switch1", "switch2", "switch2"], stations: [{ at: root.at, side: 0.03 * h, up: 0.03 * h, down: 0.03 * h }, { at: at(0.05), side: 0.05 * h * bush, up: 0.045 * h * bush, down: 0.05 * h * bush }, { at: at(0.35), side: 0.062 * h * bush, up: 0.055 * h * bush, down: 0.06 * h * bush }, { at: at(0.7), side: 0.055 * h * bush, up: 0.05 * h * bush, down: 0.05 * h * bush }, { at: at(1), side: 0.016 * h, up: 0.016 * h, down: 0.016 * h }] });
  if (plan.foot.kind === "hoof") {
    const n = plan.neck, top = n.slice(1).map((s, i) => { const a = n[i].at, b = n[Math.min(n.length - 1, i + 2)].at, d = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1; return { at: [0, s.at[1] + ((b[2] - a[2]) / d) * s.up * 0.96, s.at[2] - ((b[1] - a[1]) / d) * s.up * 0.96] as Vec, side: 0.036 * h, up: 0.075 * h, down: 0.075 * h }; });
    extra.push({ kind: "tube", mark: "mane", k: 0.012 * h, cap: 1, bone: top.map((_, i) => `neck${Math.min(3, i + 1)}`), stations: top });
    const p = plan.head.poll, a = (plan.head.pitch * Math.PI) / 180, L = plan.head.length, on = (s: number, u: number): Vec => [0, p.y - Math.sin(a) * s * L + Math.cos(a) * u * L, p.z + Math.cos(a) * s * L + Math.sin(a) * u * L];
    extra.push({ kind: "tube", mark: "mane", k: 0.012 * h, cap: 1, bone: "head", stations: [{ at: on(-0.05, 0.08), side: 0.04 * h, up: 0.03 * h, down: 0.03 * h }, { at: on(0.12, 0.11), side: 0.036 * h, up: 0.026 * h, down: 0.026 * h }, { at: on(0.34, 0.1), side: 0.012 * h, up: 0.012 * h, down: 0.012 * h }] });
  }
  return { ...plan, extra };
}

export const natural: Style = { id: "natural", title: "Natural", text: "Hair, hide, hoof and horn." };
/** Limewood from one block: the rings run through the whole animal, so end grain shows on nose and rump. */
export const carved: Style = {
  id: "carved", title: "Carved wood", text: "One block of limewood, cut in flat facets, with stain on hooves, mane and horns.", bald: true, eye: ["#1a0f08", 0.22], facets: true, share: 0.16,
  plan: (p) => solidHair({ ...p, k: p.k * 0.8 }),
  // A knife leaves thin legs stout, and never quite follows the round.
  carve: (d, x, y, z, h) => d - 0.012 * h * step(0.55 * h, 0.2 * h, y) - 0.004 * h - 0.004 * h * noise((x / h) * 9, (y / h) * 9, (z / h) * 9, 5),
  finish(s, h) {
    const [x, y, z] = s.p.map((v) => v / h), wander = rough(x * 1.5, y * 1.5, z * 0.8, 2, 3) * 0.12, r = Math.hypot(x * 0.9 + 0.35 + wander, y - 0.2 + wander * 0.6) + z * 0.05, ring = (r * 26) % 1, late = step(0.45, 0.96, ring) * step(1, 0.97, ring), fibre = noise(x * 260, y * 260, z * 9, 8) * 0.6 + noise(x * 620, y * 620, z * 30, 9) * 0.4, pore = hash(Math.floor(x * 520), Math.floor(y * 520), Math.floor(z * 26), 4) > 0.985 ? 1 : 0;
    let c = mix(ink("#d9ae74"), ink("#a8713c"), late * 0.62 + 0.16 * fibre + 0.12);
    c = mix(c, ink("#6e4522"), pore * 0.4);
    // Stain gathers in the hollows, and hands have rubbed the high places bright.
    c = mix(c, ink("#4a2a14"), step(0.8, 0.35, s.ao) * 0.62);
    const stain = clamp(Math.max(s.horn * (s.p[1] < 0.5 * h ? 1 : 0.35), s.dark, s.bare * 0.6, s.plate) + s.ear * 0.3); c = mix(c, times(ink("#3a2012"), 0.8 + 0.5 * fibre), stain * 0.86);
    const knife = noise(x * 34, y * 60, z * 34, 6);
    return { colour: c, rough: 0.5 - 0.1 * late + 0.1 * (1 - s.ao), metal: 0, height: h * (0.0009 * fibre - 0.0011 * late + 0.0016 * Math.abs(knife) - pore * 0.0006) };
  },
  wings: (row, along, _a, luck) => times(mix(ink("#c79758"), ink("#6e4522"), 0.25 + 0.35 * step(0.5, 1, along) + 0.12 * row), 1.1 * (0.8 + 0.4 * luck)),
};
const lookUp = (g: Photograph, u: number, v: number, out: Float32Array, w: number) => {
  const n = g.size, x = (((u / g.span) % 1) + 1) % 1 * n, y = (((v / g.span) % 1) + 1) % 1 * n, i = Math.floor(x) % n, j = Math.floor(y) % n, a = x - Math.floor(x), b = y - Math.floor(y), i1 = (i + 1) % n, j1 = (j + 1) % n;
  for (const [p, q, k] of [[i, j, (1 - a) * (1 - b)], [i1, j, a * (1 - b)], [i, j1, (1 - a) * b], [i1, j1, a * b]] as const) { const o = q * n + p, f = k * w; out[0] += g.colour[o * 3] * f; out[1] += g.colour[o * 3 + 1] * f; out[2] += g.colour[o * 3 + 2] * f; out[3] += g.height[o] * f; }
};
const taken = new Float32Array(4);
/** Stone that has stood in the rain: worn on what sticks out, streaked below edges, with moss where water stays. */
export const stone: Style = {
  id: "stone", title: "Stone gargoyle", text: "Weathered stone with lichen, chipped edges and moss on the backs.", bald: true, eye: ["#4b4a40", 0.9], share: 0.7, photograph: "Rock043S",
  plan: (p) => solidHair(p),
  carve(d, x, y, z, h) {
    if (d > 0.06 * h || d < -0.06 * h) return d;
    const [a, b, c] = [x / h, y / h, z / h], chip = Math.max(0, rough(a * 5 + 3, b * 5, c * 5, 3, 21) - 0.2) * 0.05, pit = Math.max(0, noise(a * 26, b * 26, c * 26, 22) - 0.35) * 0.007, crack = step(0.028, 0, Math.abs(noise(a * 2.6 + 9, b * 2.6, c * 2.6, 23))) * 0.007 * step(0.05, 0.3, noise(a * 1.7, b * 1.7, c * 1.7, 24));
    return d + h * (chip + pit + crack - 0.004) - 0.01 * h * step(0.5 * h, 0.15 * h, y);
  },
  finish(s, h, photograph) {
    const [x, y, z] = s.p, k = 1.05 / h, w = s.n.map((v) => Math.abs(v) ** 5), sum = w[0] + w[1] + w[2];
    taken.fill(0); if (photograph) { lookUp(photograph, z * k, y * k, taken, w[0] / sum); lookUp(photograph, x * k, z * k, taken, w[1] / sum); lookUp(photograph, x * k + 0.37, y * k, taken, w[2] / sum); }
    let c: Colour = [taken[0], taken[1], taken[2]];
    const streak = step(0.1, 0.6, noise((x / h) * 22, (y / h) * 1.6, (z / h) * 22, 31)) * step(0.4, -0.2, s.n[1]);
    c = times(c, 0.62 + 0.5 * step(0.35, 0.95, s.ao)); c = mix(c, times(c, 0.45), streak * 0.55);
    const wet = step(0.35, 0.95, s.n[1] + 0.35 * noise((x / h) * 9, (y / h) * 9, (z / h) * 9, 32) + 0.4 * (1 - s.ao)), moss = wet * step(-0.15, 0.25, rough((x / h) * 6, (y / h) * 6, (z / h) * 6, 3, 33) + 0.1), blade = noise((x / h) * 160, (y / h) * 160, (z / h) * 160, 34);
    c = mix(c, times(mix(ink("#3f4a1c"), ink("#77803a"), 0.5 + 0.5 * blade), 0.9), moss * 0.88);
    return { colour: c, rough: 0.86 + 0.08 * moss, metal: 0, height: h * (0.012 * (taken[3] - 0.5) + moss * (0.004 + 0.0016 * blade)) };
  },
  wings: (_row, along, _a, luck) => times(mix(ink("#8b8a7c"), ink("#5f6150"), along * 0.5), 1.2 * (0.8 + 0.4 * luck)),
};
/** Threads of light along the lie of the hair. The body is only where they are, and it thins out towards the ground. */
export const spirit: Style = {
  id: "spirit", title: "Spirit", text: "Threads of light that follow the lie of the hair and fade towards the ground.", bald: true, eye: ["#d8fbff", 1], glows: true, clear: true,
  plan: (p) => solidHair(p),
  finish(s, h) {
    const thread = step(0.56, 0.8, s.strand), y = s.p[1] / h, drift = rough((s.p[0] / h) * 3, y * 3, (s.p[2] / h) * 3, 3, 41), fade = step(0.02, 0.5, y + drift * 0.3), bright = step(0.5, 0.95, s.ao), core = clamp(s.dark + s.horn * 0.7 + s.face * 0.25);
    const glow = mix(ink("#1f6fb8"), ink("#9ff2ff"), clamp(thread * 0.6 + core * 0.6 + drift * 0.6)), power = (0.1 + 0.9 * thread + core * 0.5) * (0.35 + 0.65 * bright) * fade;
    return { colour: [0.01, 0.03, 0.05], rough: 0.6, metal: 0, height: 0, glow: times(glow, power), cover: clamp((0.07 + 0.55 * thread * (0.5 + 0.5 * bright) + core * 0.4) * fade) };
  },
  wings: (_row, along, _a, luck) => times(mix(ink("#2f8fd8"), ink("#9ff2ff"), luck * 0.6), 1.1 - 0.7 * along),
};
export const styles: Style[] = [natural, carved, stone, spirit];
