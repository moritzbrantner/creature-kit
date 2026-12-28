// Creatures from parts. Every part is a piece of a plan, so joining two animals means joining their measures. The skin is
// grown over the result afterwards, which is why there is no seam to hide, and the rig comes out of the same measures.
import type { Shape, Station, Vec } from "./flesh.ts";
import { type HeadPlan, headFrame, type LegPlan, type Plan } from "./quadruped.ts";
import { cattle } from "./species/cattle.ts";
import { antlers, deer, hind } from "./species/deer.ts";
import { horse } from "./species/horse.ts";
import { lion } from "./species/lion.ts";
import { wolf } from "./species/wolf.ts";
import { wing } from "./wing.ts";

export type Parts = {
  body: keyof typeof bodies; /** Size of the finished creature. */ scale?: number;
  head: keyof typeof heads; /** Size of head and neck against what fits the body. */ headSize?: number;
  /** Length of the neck. */ neck?: number;
  forelegs?: keyof typeof bodies | "talons"; hindlegs?: keyof typeof bodies;
  horns?: "none" | "antlers" | "ram" | "long" | "crown"; wings?: "none" | "feather" | "web"; wingSpan?: number;
  tail?: "own" | "whip" | "spade" | "brush" | "none"; ridge?: "none" | "spikes" | "plates";
};
export const bodies = { horse, stag: hind, wolf, cattle, lion };
const ring = (at: Vec, r: number, flat = 1): Station => ({ at, side: r, up: r * flat, down: r * flat });

/** An eagle's head: a round skull, a heavy brow over eyes that look ahead, and a hooked beak. */
const eagle: HeadPlan = {
  poll: { y: 0, z: 0 }, length: 0.4, pitch: 16, power: 2.1,
  rings: [{ s: -0.06, top: 0.06, bottom: -0.3, side: 0.2 }, { s: 0.14, top: 0.15, bottom: -0.35, side: 0.25 }, { s: 0.36, top: 0.15, bottom: -0.32, side: 0.225 }, { s: 0.52, top: 0.1, bottom: -0.27, side: 0.16 }, { s: 0.6, top: 0.07, bottom: -0.22, side: 0.12 }],
  eye: { s: 0.42, up: 0.0, side: 0.175, size: 0.058, forward: 34 }, brow: 1.2, smooth: true,
  ear: { s: 0.02, up: 0.1, side: 0.13, length: 0.3, width: 0.05, way: [-0.75, 0.65, 0.3], open: [0.3, 0, 1], tip: 0.1 },
  nostril: { s: 0.66, up: 0.03, side: 0.07, size: 0.014, way: [0.8, 0.3, 0.1] },
  mouth: [[0.5, -0.13], [0.6, -0.125], [0.7, -0.118], [0.84, -0.108], [0.93, -0.105]],
  cheek: { s: 0.3, up: -0.12, side: 0.12, size: [0.09, 0.13, 0.15] },
  extra: (at, way, L) => [
    { kind: "tube", mark: "beak", bone: "head", k: 0.02 * L, cap: 0.8, power: 2.2, stations: [
      { at: at(0.52, -0.02, 0), side: 0.125 * L, up: 0.115 * L, down: 0.105 * L }, { at: at(0.66, 0.0, 0), side: 0.098 * L, up: 0.095 * L, down: 0.1 * L }, { at: at(0.8, -0.022, 0), side: 0.07 * L, up: 0.078 * L, down: 0.08 * L },
      { at: at(0.92, -0.085, 0), side: 0.046 * L, up: 0.055 * L, down: 0.06 * L }, { at: at(0.975, -0.18, 0), side: 0.024 * L, up: 0.026 * L, down: 0.03 * L }, { at: at(0.965, -0.255, 0), side: 0.007 * L, up: 0.007 * L, down: 0.007 * L }] },
    { kind: "tube", mark: "beak", bone: "head", k: 0.012 * L, cap: 0.8, stations: [{ at: at(0.48, -0.185, 0), side: 0.085 * L, up: 0.045 * L, down: 0.05 * L }, { at: at(0.68, -0.18, 0), side: 0.066 * L, up: 0.04 * L, down: 0.045 * L }, { at: at(0.87, -0.165, 0), side: 0.026 * L, up: 0.02 * L, down: 0.026 * L }] },
    // The brow that makes an eagle look stern
    { kind: "tube", mark: "head", bone: "head", k: 0.03 * L, cap: 1, stations: [ring(at(0.28, 0.075, 0.175), 0.03 * L), ring(at(0.42, 0.075, 0.18), 0.036 * L), ring(at(0.54, 0.045, 0.125), 0.022 * L)] },
  ],
};
/** A dragon's head: long jaws, ridged brow, nostrils on a raised snout. */
const drake: HeadPlan = {
  poll: { y: 0, z: 0 }, length: 0.5, pitch: 24, power: 2.7,
  rings: [{ s: -0.04, top: 0.05, bottom: -0.24, side: 0.17 }, { s: 0.14, top: 0.11, bottom: -0.31, side: 0.21 }, { s: 0.34, top: 0.1, bottom: -0.29, side: 0.195 }, { s: 0.52, top: 0.035, bottom: -0.225, side: 0.135 }, { s: 0.7, top: 0.012, bottom: -0.2, side: 0.108 }, { s: 0.86, top: 0.028, bottom: -0.2, side: 0.106 }, { s: 0.95, top: 0.01, bottom: -0.18, side: 0.082 }, { s: 1, top: -0.05, bottom: -0.15, side: 0.045 }],
  eye: { s: 0.4, up: 0.03, side: 0.158, size: 0.036, forward: 32 }, brow: 1.4,
  ear: { s: 0.02, up: -0.06, side: 0.16, length: 0.26, width: 0.07, way: [-0.85, 0.1, 0.5], open: [0.4, 0, 0.9], tip: 0.08 },
  nostril: { s: 0.93, up: -0.008, side: 0.055, size: 0.024, way: [0.4, 0.9, 0.3] },
  mouth: [[0.36, -0.15], [0.52, -0.135], [0.68, -0.115], [0.82, -0.12], [0.94, -0.115], [1.02, -0.11]],
  cheek: { s: 0.22, up: -0.12, side: 0.13, size: [0.08, 0.12, 0.16] },
  extra: (at, _way, L) => [
    ...[0.3, 0.43].map((s, i): Shape => ({ kind: "tube", mark: "horn", bone: "head", k: 0.018 * L, cap: 1, stations: [ring(at(s, 0.09 - i * 0.02, 0.15 - i * 0.01), 0.03 * L), ring(at(s - 0.07, 0.15 - i * 0.02, 0.18), 0.018 * L), ring(at(s - 0.13, 0.18 - i * 0.02, 0.2), 0.005 * L)] })),
    ...[0.86, 0.68, 0.56].map((s, i): Shape => ({ kind: "lump", mark: "claw", bone: "head", k: 0.006 * L, at: at(s, -0.142 + (i === 2 ? 0.006 : 0), 0.1 - i * -0.008), size: [0.011 * L, 0.036 * L * (1 - i * 0.15), 0.013 * L] })),
    ...[-0.02, -0.12].map((u, i): Shape => ({ kind: "tube", mark: "horn", bone: "head", k: 0.02 * L, cap: 1, stations: [ring(at(0.04, u - 0.08, 0.17), 0.028 * L), ring(at(-0.1, u - 0.09, 0.23), 0.02 * L), ring(at(-0.2 - i * 0.02, u - 0.06, 0.27), 0.004 * L)] })),
  ],
};
export const heads = { horse, stag: hind, wolf, cattle: { ...cattle, head: { ...cattle.head, extra: (...a: Parameters<NonNullable<HeadPlan["extra"]>>) => cattle.head.extra!(...a).filter((s) => s.mark !== "horn") } } as Plan, lion, eagle, dragon: drake };
/** Head and neck of an animal that has none of its own here: how the neck rises, and how thick it is. */
const necks: Record<"eagle" | "dragon", { neck: Station[]; rise: Vec; size: number }> = {
  eagle: { neck: [ring([0, 0, 0], 0.17, 1.15), ring([0, 0.16, 0.16], 0.145, 1.1), ring([0, 0.34, 0.26], 0.122, 1.05), ring([0, 0.47, 0.32], 0.108, 1)], rise: [0, 0.53, 0.35], size: 1 },
  dragon: { neck: [ring([0, 0, 0], 0.16, 1.3), ring([0, 0.17, 0.24], 0.118, 1.2), ring([0, 0.42, 0.42], 0.094, 1.15), ring([0, 0.68, 0.55], 0.08, 1.12), ring([0, 0.88, 0.71], 0.075, 1.05)], rise: [0, 0.93, 0.77], size: 1 },
};
/** Height of the shoulder, which decides how large a part has to be. */
const tall = (p: Plan) => p.fore.top.y;

export function compose(parts: Parts): Plan {
  const { body, head, headSize = 1, neck = 1, forelegs = body, hindlegs = body, horns = "none", wings = "none", wingSpan = 1.45, tail = "own", ridge = "none", scale = 1 } = parts, base = bodies[body] as Plan;
  let plan: Plan = { ...base, extra: undefined, head: { ...base.head } };
  const extra: Shape[] = [], from = base.neck[0];
  // Head and neck
  const own = head in necks ? undefined : (heads as unknown as Record<string, Plan>)[head];
  if (head !== body || neck !== 1 || headSize !== 1) {
    const made = own ? { neck: own.neck.map((s) => ({ ...s, at: [0, s.at[1] - own.neck[0].at[1], s.at[2] - own.neck[0].at[2]] as Vec })), rise: [0, own.head.poll.y - own.neck[0].at[1], own.head.poll.z - own.neck[0].at[2]] as Vec } : necks[head as "eagle"], k = (own ? tall(base) / tall(own) : tall(base) / 1.05) * headSize, last = made.neck.length - 1;
    const place = (p: Vec): Vec => [p[0], from.at[1] + p[1] * k * neck, from.at[2] + p[2] * k * neck];
    // The first ring is the body's own, the last one is the neck's.
    plan.neck = made.neck.map((s, i) => { const t = Math.min(1, i / Math.max(1, last - 1)), mix = (a: number, b: number) => b * (1 - t) + a * k * t; return { at: place(s.at), side: mix(s.side, from.side), up: mix(s.up, from.up), down: mix(s.down, from.down) }; });
    const poll = place(made.rise), end = place(made.neck[last].at), gap: Vec = [0, (made.rise[1] - made.neck[last].at[1]) * k, (made.rise[2] - made.neck[last].at[2]) * k], h = own ? own.head : (heads as unknown as Record<string, HeadPlan>)[head]; void poll;
    plan.head = { ...h, poll: { y: end[1] + gap[1], z: end[2] + gap[2] }, length: h.length * k };
  }
  // Legs keep the joints of their own animal and take the height and width of this body.
  const limb = (end: "fore" | "hind", other: Plan): LegPlan => {
    const l = other[end], b = base[end], k = b.top.y / l.top.y, wide = b.upper.x - l.upper.x * k, joint = (j: { x: number; y: number; z: number }) => ({ x: j.x * k + wide, y: j.y * k, z: b.top.z + (j.z - l.top.z) * k });
    return { top: joint(l.top), upper: joint(l.upper), middle: joint(l.middle), low: joint(l.low), ankle: joint(l.ankle), foot: joint(l.foot), girth: Object.fromEntries(Object.entries(l.girth).map(([n, g]) => [n, g.map((v) => v * k)])) as LegPlan["girth"] };
  };
  const foot = { ...base.foot };
  if (forelegs === "talons") {
    const l = limb("fore", lion), thin = (g: [number, number, number], f: number) => g.map((v) => v * f) as typeof g;
    plan.fore = { ...l, girth: { ...l.girth, forearmLow: thin(l.girth.forearmLow, 0.72), knee: thin(l.girth.knee, 0.74), cannon: thin(l.girth.cannon, 0.7), cannonLow: thin(l.girth.cannonLow, 0.68), ankle: thin(l.girth.ankle, 0.72), pastern: thin(l.girth.pastern, 0.74) } };
    foot.front = "talon"; foot.fore = lion.foot.fore.map((v, i) => (v * tall(base) / tall(lion)) * [1.15, 1.35, 1][i]) as Vec;
  } else if (forelegs !== body) { const o = bodies[forelegs] as Plan; plan.fore = limb("fore", o); foot.front = o.foot.kind; foot.fore = o.foot.fore.map((v) => (v * base.fore.top.y) / o.fore.top.y) as Vec; }
  if (hindlegs !== body) { const o = bodies[hindlegs] as Plan; plan.hind = limb("hind", o); foot.front ??= base.foot.kind; foot.kind = o.foot.kind; foot.hind = o.foot.hind.map((v) => (v * base.hind.top.y) / o.hind.top.y) as Vec; }
  plan.foot = foot;
  // Horns stand on the head, whichever it is.
  const { at } = headFrame(plan.head), L = plan.head.length, tube = (points: [number, number, number, number][]): Shape => ({ kind: "tube", mark: "horn", bone: "head", k: 0.02 * L, cap: 1, stations: points.map(([s, u, x, r]) => ring(at(s, u, x), r * L)) });
  if (horns === "antlers") { const d = headFrame(deer.head), o = d.at(0, 0, 0), k = (tall(base) / tall(deer)) * headSize * 0.95, n = at(0, 0, 0); extra.push(...antlers.map((s): Shape => (s.kind === "tube" ? { ...s, k: s.k! * k, stations: s.stations.map((q) => ({ at: [q.at[0] * k, n[1] + (q.at[1] - o[1]) * k, n[2] + (q.at[2] - o[2]) * k] as Vec, side: q.side * k, up: q.up * k, down: q.down * k })) } : s))); }
  if (horns === "ram") extra.push(tube([[0.12, 0.08, 0.1, 0.1], [0.0, 0.2, 0.2, 0.1], [-0.18, 0.16, 0.32, 0.092], [-0.22, -0.06, 0.4, 0.08], [-0.06, -0.22, 0.43, 0.065], [0.12, -0.18, 0.46, 0.046], [0.17, -0.04, 0.5, 0.024], [0.1, 0.05, 0.54, 0.008]]));
  if (horns === "long") extra.push(tube([[0.08, 0.06, 0.11, 0.062], [-0.06, 0.2, 0.18, 0.054], [-0.28, 0.3, 0.25, 0.042], [-0.52, 0.34, 0.27, 0.026], [-0.7, 0.42, 0.25, 0.007]]));
  if (horns === "crown") extra.push(tube([[0.1, 0.06, 0.1, 0.055], [-0.08, 0.17, 0.17, 0.046], [-0.34, 0.24, 0.23, 0.032], [-0.55, 0.36, 0.24, 0.007]]), tube([[0.06, 0.0, 0.16, 0.042], [-0.12, 0.03, 0.26, 0.034], [-0.34, 0.05, 0.34, 0.02], [-0.46, 0.12, 0.36, 0.005]]));
  // Tail
  const t0 = base.tail[0].at, h = tall(base), long = (n: number, reach: number, drop: number, r: number, rise = 0): Station[] => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return ring([0, t0[1] - drop * h * Math.sin((t * Math.PI) / 2) + rise * h * t * t, t0[2] - reach * h * t], h * (r * (1 - t) ** 1.15 + 0.011)); });
  if (tail === "whip") plan.tail = long(6, 0.95, 0.5, 0.045, 0.12);
  if (tail === "spade") { plan.tail = long(7, 1.75, 0.62, 0.1, 0.16); const [a, b] = plan.tail.slice(-2).map((s) => s.at), way: Vec = [0, b[1] - a[1], b[2] - a[2]]; extra.push({ kind: "lump", mark: "trunk", bone: "tail6", at: [0, b[1] + way[1] * 0.1, b[2] + way[2] * 0.1], size: [h * 0.085, h * 0.012, h * 0.13], along: way, k: 0.02 }); }
  if (tail === "brush") plan.tail = wolf.tail.map((s) => { const k = h / tall(wolf), o = wolf.tail[0].at; return { at: [0, t0[1] + (s.at[1] - o[1]) * k, t0[2] + (s.at[2] - o[2]) * k], side: s.side * k, up: s.up * k, down: s.down * k }; });
  if (tail !== "own") plan.switch = undefined;
  // A ridge from the neck to the tail, on the bones below it.
  if (ridge !== "none") {
    const line: { at: Vec; bone: string }[] = [...plan.neck.slice(1).reverse().map((s, i, all) => ({ at: [0, s.at[1] + s.up * 0.8, s.at[2] - s.up * 0.55] as Vec, bone: `neck${Math.min(3, all.length - i)}` })), ...[...plan.trunk].reverse().slice(1).map((r) => ({ at: [0, r.top, r.z] as Vec, bone: r.z < base.hind.upper.z ? "pelvis" : r.z < base.fore.middle.z * 0.3 ? "loin" : "chest" })), ...plan.tail.slice(0, -1).map((s, i) => ({ at: [0, s.at[1] + s.up * 0.8, s.at[2]] as Vec, bone: `tail${i + 1}` }))];
    line.forEach((p, i) => { if (!i) return; const o = line[i - 1]; for (const t of [0.25, 0.75]) { const q: Vec = [0, o.at[1] + (p.at[1] - o.at[1]) * t, o.at[2] + (p.at[2] - o.at[2]) * t], way: Vec = [0, p.at[1] - o.at[1], p.at[2] - o.at[2]], l = Math.hypot(...way) || 1, up: Vec = [0, -way[2] / l, way[1] / l], size = h * 0.085 * (0.55 + 0.45 * Math.sin((Math.PI * (i + t)) / line.length)) * (ridge === "plates" ? 1.5 : 1), back = ridge === "plates" ? 0.25 : 0.9;
      extra.push({ kind: "tube", mark: "horn", bone: p.bone, k: 0.008, cap: 0.6, stations: [0, 0.5, 1].map((u) => ({ at: [0, q[1] + up[1] * size * (u * 1.15 - 0.15) + (way[1] / l) * size * back * u * u, q[2] + up[2] * size * (u * 1.15 - 0.15) + (way[2] / l) * size * back * u * u] as Vec, side: size * 0.13 * (1 - u * 0.85), up: size * (ridge === "plates" ? 0.42 : 0.26) * (1 - u * 0.9), down: size * (ridge === "plates" ? 0.42 : 0.26) * (1 - u * 0.9) })) }); } });
  }
  if (wings !== "none") { const c = base.trunk.at(-3)!; plan.wings = wing(wings, [c.side * 0.72, c.top - (c.top - c.bottom) * 0.2, base.fore.top.z - 0.09 * h], wingSpan * h); }
  plan = { ...plan, extra: extra.length ? extra : undefined };
  return scale === 1 ? plan : resize(plan, scale);
}

/** The whole plan larger or smaller. */
export function resize(plan: Plan, s: number): Plan {
  const v = (p: Vec): Vec => [p[0] * s, p[1] * s, p[2] * s], st = (q: Station): Station => ({ at: v(q.at), side: q.side * s, up: q.up * s, down: q.down * s }), j = (q: { x: number; y: number; z: number }) => ({ x: q.x * s, y: q.y * s, z: q.z * s });
  const leg = (l: LegPlan): LegPlan => ({ top: j(l.top), upper: j(l.upper), middle: j(l.middle), low: j(l.low), ankle: j(l.ankle), foot: j(l.foot), girth: Object.fromEntries(Object.entries(l.girth).map(([k, g]) => [k, g.map((x) => x * s)])) as LegPlan["girth"] });
  const shape = (q: Shape): Shape => (q.kind === "tube" ? { ...q, k: q.k && q.k * s, stations: q.stations.map(st) } : { ...q, k: q.k && q.k * s, at: v(q.at), size: v(q.size) });
  return {
    ...plan, k: plan.k * s, trunk: plan.trunk.map((r) => ({ ...r, z: r.z * s, top: r.top * s, bottom: r.bottom * s, side: r.side * s })), neck: plan.neck.map(st), head: { ...plan.head, poll: { y: plan.head.poll.y * s, z: plan.head.poll.z * s }, length: plan.head.length * s },
    fore: leg(plan.fore), hind: leg(plan.hind), foot: { ...plan.foot, fore: v(plan.foot.fore), hind: v(plan.foot.hind) }, tail: plan.tail.map(st), switch: plan.switch && plan.switch * s, muscle: Object.fromEntries(Object.entries(plan.muscle).map(([k, x]) => [k, x * s])) as Plan["muscle"], extra: plan.extra?.map(shape),
    wings: plan.wings && { ...plan.wings, arm: plan.wings.arm.map(v) as [Vec, Vec, Vec, Vec], thick: plan.wings.thick.map((x) => x * s) as [number, number, number, number], rays: plan.wings.rays.map((r) => ({ ...r, at: v(r.at), tip: v(r.tip) })) },
  };
}
