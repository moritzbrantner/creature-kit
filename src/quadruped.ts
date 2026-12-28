// The anatomy every four-legged animal shares. A species is a set of measures: where its joints are, how deep and wide
// it is there, and how heavy each muscle. Lengths are metres, the animal faces +Z and stands with its left side at +X.
import { type Shape, type Station, type Vec, cross, unit } from "./flesh.ts";

/** Top and bottom line of the body at one place, how wide it is there, and how high above the bottom it is widest. */
export type Ring = { z: number; top: number; bottom: number; side: number; wide?: number };
/** A joint in the side view with its distance from the middle, and the limb's thickness there. */
export type Joint = { y: number; z: number; x: number };
export type Girth = [side: number, front: number, back: number];

export type HeadPlan = {
  /** Where the skull meets the neck, how long it is to the lips, and how far it points down, in degrees. */
  poll: { y: number; z: number }; length: number; pitch: number;
  /** Cross-sections from poll (0) to lips (1), in head lengths: distance along, height of the brow line and the jaw line, half width. */
  rings: { s: number; top: number; bottom: number; side: number }[];
  power?: number;
  eye: { s: number; up: number; side: number; size: number; /** degrees the eye looks forward */ forward: number; lid?: number };
  ear: { s: number; up: number; side: number; length: number; width: number; /** direction in head space: along, up, side */ way: Vec; open: Vec; tip?: number };
  nostril: { s: number; up: number; side: number; size: number; long?: number; way?: Vec };
  /** Line of the mouth from its corner to the front: distance along and height. */
  mouth: [number, number][];
  /** Mass of the chewing muscle. */
  cheek: { s: number; up: number; side: number; size: Vec };
  brow?: number;
  /** Without the bony ridge that runs from the eye to the muzzle. */
  smooth?: boolean;
  /** Height and width of the head against its length. A young head is short. */
  fat?: number;
  extra?: (at: (s: number, up: number, side: number) => Vec, way: (s: number, up: number, side: number) => Vec, length: number) => Shape[];
};
export type LegPlan = {
  top: Joint; upper: Joint; middle: Joint; low: Joint; ankle: Joint; foot: Joint;
  /** Thickness at half of the first long bone, at the joints and between them, from top to foot. */
  girth: Record<"arm" | "forearm" | "forearmLow" | "knee" | "cannon" | "cannonLow" | "ankle" | "pastern", Girth>;
};
export type Foot = "hoof" | "cloven" | "paw" | "talon";
/** A wing half spread: shoulder, elbow, wrist and the end of the hand, and the rays that carry feathers or skin. */
export type Wing = {
  kind: "feather" | "web"; arm: [Vec, Vec, Vec, Vec]; thick: [number, number, number, number];
  /** Each ray starts on a bone of the arm (1 upper, 2 fore, 3 hand), at a place, and points to its tip. */
  rays: { on: 1 | 2 | 3; at: Vec; tip: Vec }[];
};
export type Plan = {
  trunk: Ring[]; neck: Station[]; head: HeadPlan;
  /** top = top of the shoulder blade, upper = point of the shoulder, middle = elbow, low = knee */
  fore: LegPlan;
  /** top = hip joint, upper = stifle, middle = hock, low = unused */
  hind: LegPlan;
  foot: { kind: Foot; /** Kind of the forefeet, if they are others. */ front?: Foot; fore: Vec; hind: Vec };
  wings?: Wing;
  tail: Station[];
  /** Height of the end of the tail's hair, if it is long enough to swing. */
  switch?: number;
  muscle: { shoulder: number; triceps: number; rump: number; thigh: number; gaskin: number; chest: number };
  k: number;
  extra?: Shape[];
};

export const ringsOf = (rings: Ring[]): Station[] => rings.map(({ z, top, bottom, side, wide = 0.48 }) => {
  const y = bottom + (top - bottom) * wide;
  return { at: [0, y, z], side, up: top - y, down: y - bottom };
});
const mix = (a: Joint, b: Joint, t: number, x = 0, y = 0, z = 0): Vec => [a.x + (b.x - a.x) * t + x, a.y + (b.y - a.y) * t + y, a.z + (b.z - a.z) * t + z];
const vec = (j: Joint): Vec => [j.x, j.y, j.z];
const minus = (a: Joint, b: Joint): Vec => [a.x - b.x, a.y - b.y, a.z - b.z];
const st = (at: Vec, [side, up, down]: Girth): Station => ({ at, side, up, down });

/** Frame of the head: `s` runs from the poll to the lips, `up` out of the forehead. */
export function headFrame(plan: HeadPlan) {
  const a = (plan.pitch * Math.PI) / 180, L = plan.length, fat = plan.fat ?? 1, along: Vec = [0, -Math.sin(a), Math.cos(a)], up: Vec = [0, Math.cos(a), Math.sin(a)];
  const way = (s: number, u: number, x: number): Vec => [x, along[1] * s + up[1] * u, along[2] * s + up[2] * u];
  const at = (s: number, u: number, x: number): Vec => { const w = way(s * L, u * L * fat, x * L * fat); return [w[0], w[1] + plan.poll.y, w[2] + plan.poll.z]; };
  return { at, way, along, up };
}

function headShapes(plan: HeadPlan, k: number): Shape[] {
  const { at, way } = headFrame(plan), L = plan.length, fat = plan.fat ?? 1, out: Shape[] = [];
  const rings: Station[] = plan.rings.map((r) => { const c = r.bottom + (r.top - r.bottom) * 0.52; return { at: at(r.s, c, 0), side: r.side * L * fat, up: (r.top - c) * L * fat, down: (c - r.bottom) * L * fat }; });
  out.push({ kind: "tube", stations: rings, k, mark: "head", bone: "head", power: plan.power ?? 2.3, cap: [0.9, 0.6] });
  const { cheek, eye, ear, nostril, brow = 1 } = plan;
  out.push({ kind: "lump", at: at(cheek.s, cheek.up, cheek.side), size: [cheek.size[0] * L * fat, cheek.size[1] * L * fat, cheek.size[2] * L], along: way(1, 0.12, -0.08), up: way(0, 1, 0.1), k: 0.05 * L, mark: "head", bone: "head" });
  // The eye lies in a ring of bone: the brow above, the cheekbone running on from below it.
  const e = at(eye.s, eye.up, eye.side), r = eye.size * L, a = (eye.forward * Math.PI) / 180, look = way(Math.sin(a), 0.1, Math.cos(a)), lid = eye.lid ?? 1;
  out.push({ kind: "lump", at: at(eye.s - 0.02, eye.up + eye.size * 0.62, eye.side - eye.size * 0.55), size: [r * 1.0, r * 0.85, r * 1.75], along: way(1, -0.15, 0.28), up: way(0, 1, 0), k: r * 1.1 * brow, mark: "head", bone: "head" });
  if (!plan.smooth) out.push({ kind: "tube", stations: [
    { at: at(eye.s - 0.1, eye.up - eye.size * 0.7, eye.side - eye.size * 0.9), side: r * 0.5, up: r * 0.5, down: r * 0.5 },
    { at: at(eye.s + 0.02, eye.up - eye.size * 1.25, eye.side - eye.size * 0.55), side: r * 0.55, up: r * 0.55, down: r * 0.55 },
    { at: at(eye.s + 0.16, eye.up - eye.size * 1.7, eye.side - 0.03), side: r * 0.38, up: r * 0.38, down: r * 0.38 },
    { at: at(eye.s + 0.3, eye.up - eye.size * 2, eye.side - 0.072), side: r * 0.2, up: r * 0.2, down: r * 0.2 },
  ], k: r * 1.7, mark: "head", bone: "head" });
  // Lids: a ball around the eye with an almond cut out of it.
  out.push({ kind: "lump", at: e, size: [r * 1.2 * lid, r * 1.2 * lid, r * 1.2 * lid], k: r * 0.7, mark: "lid", bone: "head" });
  const gaze = unit(look), front: Vec = [e[0] + gaze[0] * r * 1.05, e[1] + gaze[1] * r * 1.05, e[2] + gaze[2] * r * 1.05];
  const slant = way(1, -0.22, -Math.tan(a) * 0.9);
  out.push({ kind: "lump", at: front, size: [r * 0.62, r * 0.6, r * 1.02], along: slant, up: way(0.2, 1, 0), k: r * 0.16, cut: true, mark: "lid" });
  // Nostril
  const n = nostril.size * L;
  out.push({ kind: "lump", at: at(nostril.s, nostril.up, nostril.side - nostril.size * 0.3), size: [n * 1.25, n * 1.45, n * 1.5 * (nostril.long ?? 1)], along: way(1, 0.25, 0.1), up: way(0, 1, 0), k: n * 1.2, mark: "nose", bone: "head" });
  out.push({ kind: "lump", at: at(nostril.s + nostril.size * 0.35, nostril.up, nostril.side + nostril.size * 0.75), size: [n * 0.95, n * 0.62, n * 1.05 * (nostril.long ?? 1)], along: nostril.way ? way(...nostril.way) : way(0.8, 0.6, 0.1), up: way(-0.6, 0.8, 0), k: n * 0.5, cut: true, mark: "nostril" });
  // Mouth: a shallow groove where the lips meet.
  const m = plan.mouth, w = 0.0075 * L;
  const half = (s: number) => { let i = 1; while (i < plan.rings.length - 1 && plan.rings[i].s < s) i++; const p = plan.rings[i - 1], q = plan.rings[i], t = Math.min(1, Math.max(0, (s - p.s) / (q.s - p.s))); return p.side + (q.side - p.side) * t; };
  out.push({ kind: "tube", stations: m.map(([s, u], i) => ({ at: at(s, u, i === m.length - 1 ? 0 : half(s) * 0.99), side: w, up: w, down: w })), k: w * 1.8, cut: true, mark: "mouth" });
  // Ears: a leaf of skin, hollowed from the side it listens to.
  const el = ear.length * L, ew = ear.width * L, dir = unit(way(...ear.way)), open = unit(way(...ear.open)), wide = unit(cross(open, dir)), root = at(ear.s, ear.up, ear.side);
  const spot = (t: number, o: number, c = 0): Vec => [root[0] + dir[0] * el * t + open[0] * ew * o + wide[0] * ew * c, root[1] + dir[1] * el * t + open[1] * ew * o + wide[1] * ew * c, root[2] + dir[2] * el * t + open[2] * ew * o + wide[2] * ew * c];
  const tip = ear.tip ?? 0.12;
  out.push({ kind: "tube", stations: [
    { at: spot(-0.08, -0.1), side: ew * 0.55, up: ew * 0.55, down: ew * 0.55 }, { at: spot(0.18, -0.05), side: ew * 0.8, up: ew * 0.8, down: ew * 0.8 }, { at: spot(0.45, 0), side: ew * 0.92, up: ew * 0.92, down: ew * 0.92 },
    { at: spot(0.75, 0), side: ew * 0.62, up: ew * 0.62, down: ew * 0.62 }, { at: spot(1, 0.02), side: ew * tip, up: ew * tip, down: ew * tip },
  ], k: 0.022 * L, mark: "ear", bone: "ear" });
  out.push({ kind: "tube", stations: [
    { at: spot(0.1, 0.55), side: ew * 0.3, up: ew * 0.3, down: ew * 0.3 }, { at: spot(0.28, 0.42), side: ew * 0.75, up: ew * 0.75, down: ew * 0.75 }, { at: spot(0.5, 0.38), side: ew * 0.9, up: ew * 0.9, down: ew * 0.9 },
    { at: spot(0.76, 0.3), side: ew * 0.6, up: ew * 0.6, down: ew * 0.6 }, { at: spot(1.02, 0.24), side: ew * tip, up: ew * tip, down: ew * tip },
  ], k: 0.02 * L, cut: true, mark: "earInside" });
  out.push(...plan.extra?.(at, way, L) ?? []);
  return out;
}

function foreShapes({ fore: leg, muscle: m, k }: Plan): Shape[] {
  const { top, upper, middle, low, ankle, foot, girth: g } = leg, blade = Math.hypot(top.y - upper.y, top.z - upper.z);
  return [
    // Shoulder blade and the muscle over it, then the upper arm and the triceps that fills the angle between them.
    { kind: "lump", at: mix(top, upper, 0.5, -0.01), size: [0.06 * m.shoulder, blade * 0.27, blade * 0.58], along: minus(upper, top), up: [0, 0.4, 1], k: k * 1.9, mark: "shoulder", bone: "scapula" },
    { kind: "lump", at: vec(upper), size: [blade * 0.13 * m.shoulder, blade * 0.2, blade * 0.16], k: k * 2.2, mark: "shoulder", bone: "humerus" },
    { kind: "lump", at: mix(top, middle, 0.66, 0.008, 0, -0.01), size: [0.062 * m.triceps, blade * 0.24, blade * 0.42], along: minus(middle, top), up: [0, 0, 1], k: k * 1.3, mark: "shoulder", bone: "humerus" },
    { kind: "tube", mark: "leg", k: k * 1.3, cap: 0.8, bone: ["humerus", "humerus+radius", "radius", "radius", "radius", "radius+cannon"], stations: [
      st(mix(upper, middle, 0.2), g.arm), st(vec(middle), [g.arm[0] * 0.92, g.arm[1] * 0.95, g.arm[2] * 0.9]), st(mix(middle, low, 0.2), g.forearm), st(mix(middle, low, 0.62), g.forearmLow), st(mix(middle, low, 0.86), [g.knee[0] * 0.9, g.knee[1] * 0.9, g.knee[2] * 0.92]), st(vec(low), [g.knee[0] * 0.96, g.knee[1] * 0.96, g.knee[2] * 0.96]),
    ] },
    { kind: "tube", mark: "shank", k: k * 0.35, cap: 0.8, bone: ["radius", "radius+cannon", "cannon", "cannon", "cannon", "cannon+pastern"], stations: [
      st(mix(middle, low, 0.9), [g.knee[0] * 0.9, g.knee[1] * 0.9, g.knee[2] * 0.9]), st(vec(low), g.knee), st(mix(low, ankle, 0.14), [(g.knee[0] + g.cannon[0]) / 2, (g.knee[1] + g.cannon[1]) / 2, (g.knee[2] + g.cannon[2]) / 2]), st(mix(low, ankle, 0.34), g.cannon), st(mix(low, ankle, 0.65), g.cannonLow), st(mix(ankle, low, 0.02), g.ankle),
    ] },
    // The back of the knee
    { kind: "lump", at: mix(low, ankle, -0.03, 0, 0, -g.knee[2] * 0.72), size: [g.knee[0] * 0.55, g.knee[2] * 0.62, g.knee[2] * 1.05], along: [0, 1, 0], up: [0, 0, 1], k: k * 0.4, mark: "shank", bone: "radius" },
    { kind: "lump", at: mix(ankle, foot, -0.02, 0, 0, -g.ankle[2] * 0.3), size: [g.ankle[0] * 0.9, g.ankle[2] * 0.95, g.ankle[2] * 0.95], k: k * 0.4, mark: "shank", bone: "cannon" },
    { kind: "tube", mark: "shank", k: k * 0.35, cap: 0.8, bone: ["cannon+pastern", "pastern", "pastern+foot"], stations: [st(vec(ankle), g.ankle), st(mix(ankle, foot, 0.45), g.pastern), st(mix(ankle, foot, 0.9), [g.pastern[0] * 1.12, g.pastern[1] * 1.1, g.pastern[2] * 1.1])] },
    // Forearm: the bulge of the extensor in front, high up.
    { kind: "lump", at: mix(middle, low, 0.2, g.forearm[0] * 0.3, 0, g.forearm[1] * 0.42), size: [g.forearm[0] * 0.72, g.forearm[1] * 0.7, Math.abs(middle.y - low.y) * 0.36], along: minus(low, middle), up: [0, 0, 1], k: k * 0.9, mark: "leg", bone: "radius" },
  ];
}

function hindShapes({ hind: leg, muscle: m, k }: Plan): Shape[] {
  const { top: hip, upper: stifle, middle: hock, ankle, foot, girth: g } = leg, thigh = Math.hypot(hip.y - stifle.y, hip.z - stifle.z), shin = Math.hypot(stifle.y - hock.y, stifle.z - hock.z);
  const heel: Joint = { x: hock.x, y: hock.y + g.knee[2] * 0.95, z: hock.z - g.knee[2] * 1.15 };
  return [
    // Rump, the front of the thigh down to the kneecap, and the long muscles behind it.
    { kind: "lump", at: mix(hip, stifle, 0.02, -0.02, thigh * 0.12, 0.02), size: [0.115 * m.rump, thigh * 0.5, thigh * 0.72], along: [0, 0.25, 1], up: [0, 1, 0], k: k * 2, mark: "rump", bone: "pelvis" },
    { kind: "lump", at: mix(hip, stifle, 0.55, 0.004), size: [g.arm[0] * 1.02 * m.thigh, thigh * 0.4, thigh * 0.62], along: minus(stifle, hip), up: [0, 1, 0.6], k: k * 2, mark: "thigh", bone: "femur" },
    { kind: "lump", at: [hip.x + 0.004, hip.y - thigh * 0.34, hip.z - thigh * 0.52], size: [g.arm[0] * 0.92 * m.thigh, thigh * 0.4, thigh * 0.82], along: [0, 1, -0.12], up: [0, 0, 1], k: k * 1.8, mark: "thigh", bone: "femur" },
    { kind: "lump", at: mix(stifle, hock, 0.24, 0.002, 0, -thigh * 0.2), size: [g.arm[0] * 0.74 * m.thigh, thigh * 0.38, shin * 0.42], along: minus(hock, stifle), up: [0, 0, -1], k: k * 1.7, mark: "thigh", bone: "tibia" },
    { kind: "lump", at: vec(stifle), size: [g.arm[0] * 0.62, thigh * 0.17, thigh * 0.2], along: [0, 1, 0.3], up: [0, 0, 1], k: k * 1.3, mark: "thigh", bone: "femur+tibia" },
    { kind: "tube", mark: "leg", k: k * 1.1, cap: 0.8, bone: ["femur+tibia", "tibia", "tibia", "tibia+cannon"], stations: [
      st(mix(stifle, hock, 0.04), g.forearm), st(mix(stifle, hock, 0.34), [g.forearm[0] * 0.98, g.forearm[1] * 0.95, g.forearm[2]]), st(mix(stifle, hock, 0.7), g.forearmLow), st(mix(stifle, hock, 1), [g.knee[0] * 0.94, g.knee[1] * 0.9, g.knee[2] * 0.75]),
    ] },
    { kind: "lump", at: mix(stifle, hock, 0.3, 0.004, 0, -g.forearm[2] * 0.55), size: [g.forearm[0] * 0.8 * m.gaskin, g.forearm[2] * 0.75, shin * 0.36], along: minus(hock, stifle), up: [0, 0, -1], k: k * 1.2, mark: "leg", bone: "tibia" },
    // The fold of skin from the belly to the knee
    { kind: "lump", at: [stifle.x * 0.86, stifle.y + thigh * 0.24, stifle.z + thigh * 0.34], size: [g.arm[0] * 0.3, thigh * 0.2, thigh * 0.42], along: [-0.25, 0.75, 1], up: [0, 1, -0.7], k: k * 1.6, mark: "trunk", bone: "loin" },
    // Achilles tendon to the point of the hock
    { kind: "tube", mark: "leg", k: k * 0.55, cap: 1, bone: ["tibia", "tibia", "tibia+cannon"], stations: [
      st(mix(stifle, hock, 0.48, 0, 0, -g.forearm[2] * 0.9), [g.knee[0] * 0.42, g.knee[2] * 0.3, g.knee[2] * 0.3]), st([hock.x, (heel.y + stifle.y * 0.35 + hock.y * 0.65) / 2 + 0.005, heel.z + g.knee[2] * 0.32], [g.knee[0] * 0.3, g.knee[2] * 0.24, g.knee[2] * 0.22]), st(vec(heel), [g.knee[0] * 0.48, g.knee[2] * 0.3, g.knee[2] * 0.28]),
    ] },
    { kind: "lump", at: mix(stifle, hock, 0.74, 0, 0, -g.knee[2] * 0.62), size: [g.knee[0] * 0.34, g.knee[2] * 1.0, shin * 0.3], along: minus(hock, stifle), up: [0, 0, -1], k: k * 0.5, mark: "leg", bone: "tibia" },
    { kind: "tube", mark: "shank", k: k * 0.45, cap: 1, bone: ["cannon", "cannon", "cannon"], stations: [
      st(vec(heel), [g.knee[0] * 0.5, g.knee[2] * 0.3, g.knee[2] * 0.28]), st([hock.x, hock.y + g.knee[2] * 0.05, heel.z + g.knee[2] * 0.45], [g.knee[0] * 0.68, g.knee[2] * 0.5, g.knee[2] * 0.36]), st(mix(hock, ankle, 0.28, 0, 0, -g.cannon[2] * 0.5), [g.cannon[0] * 0.8, g.cannon[2] * 0.6, g.cannon[2] * 0.6]),
    ] },
    { kind: "tube", mark: "shank", k: k * 0.4, cap: 0.8, bone: ["tibia", "tibia+cannon", "cannon", "cannon", "cannon+pastern"], stations: [
      st(mix(hock, ankle, -0.1, 0, 0, 0.004), [g.knee[0] * 0.95, g.knee[1], g.knee[2] * 0.7]), st(mix(hock, ankle, 0.06), [g.knee[0], g.knee[1] * 0.95, g.knee[2] * 0.75]), st(mix(hock, ankle, 0.28), g.cannon), st(mix(hock, ankle, 0.7), g.cannonLow), st(vec(ankle), g.ankle),
    ] },
    { kind: "lump", at: mix(ankle, foot, -0.02, 0, 0, -g.ankle[2] * 0.3), size: [g.ankle[0] * 0.9, g.ankle[2] * 0.95, g.ankle[2] * 0.95], k: k * 0.4, mark: "shank", bone: "cannon" },
    { kind: "tube", mark: "shank", k: k * 0.35, cap: 0.8, bone: ["cannon+pastern", "pastern", "pastern+foot"], stations: [st(vec(ankle), g.ankle), st(mix(ankle, foot, 0.45), g.pastern), st(mix(ankle, foot, 0.9), [g.pastern[0] * 1.12, g.pastern[1] * 1.1, g.pastern[2] * 1.1])] },
  ];
}

/** Sole at the ground, wall rising to the pastern. `size` is half its width, its length and its height. */
function footShapes(kind: Plan["foot"]["kind"], foot: Joint, ankle: Joint, [w, l, h]: Vec, bone: string, k: number): Shape[] {
  const slope = Math.min(1, (foot.z - ankle.z) / Math.max(0.02, ankle.y - foot.y));
  if (kind === "hoof") return [
    { kind: "tube", mark: "hoof", k: 0.008, cap: 0.35, bone, power: 2.2, stations: [
      { at: [foot.x, h * 0.92, foot.z - h * slope * 0.4], side: w * 0.8, up: l * 0.4, down: l * 0.4 },
      { at: [foot.x, h * 0.45, foot.z - h * slope * 0.08], side: w * 0.93, up: l * 0.48, down: l * 0.43 },
      { at: [foot.x, -0.012, foot.z + h * slope * 0.22], side: w * 1.06, up: l * 0.56, down: l * 0.46 },
    ] },
    // The band of soft skin above the horn, and the heel bulbs
    { kind: "lump", mark: "coronet", at: [foot.x, h * 1.08, foot.z - h * slope * 0.5], size: [w * 0.84, l * 0.42, h * 0.26], along: [0, 1, 0.3], up: [0, 0, 1], k: h * 0.3, bone },
    { kind: "lump", mark: "coronet", at: [foot.x, h * 0.95, foot.z - l * 0.4], size: [w * 0.6, h * 0.42, l * 0.14], k: h * 0.25, bone },
  ];
  if (kind === "cloven") return [-1, 1].flatMap((s): Shape[] => {
    const x = (t: number) => foot.x + s * w * t;
    return [
      { kind: "tube", mark: "hoof", k: 0.2 * h, cap: 0.3, bone, power: 2.2, stations: [
        { at: [x(0.44), h * 1.05, foot.z - l * 0.12], side: w * 0.44, up: l * 0.3, down: l * 0.32 },
        { at: [x(0.47), h * 0.55, foot.z - l * 0.04], side: w * 0.46, up: l * 0.42, down: l * 0.36 },
        { at: [x(0.5), -0.004, foot.z + l * 0.04], side: w * 0.45, up: l * 0.55, down: l * 0.42 },
      ] },
      { kind: "lump", mark: "shank", at: [x(0.42), h * 1.3, foot.z - l * 0.22], size: [w * 0.5, h * 0.6, l * 0.32], k: k * 0.35, bone },
      // Dew claws
      { kind: "lump", mark: "hoof", at: [foot.x + s * w * 0.42, ankle.y - (ankle.y - foot.y) * 0.18, ankle.z - l * 0.46], size: [w * 0.24, l * 0.12, h * 0.4], along: [0, 1, 0.3], up: [0, 0, 1], k: 0.004, bone },
    ];
  });
  if (kind === "talon") return [[-0.62, 1], [0, 1.18], [0.62, 1], [0.1, -0.72]].flatMap(([x, far]): Shape[] => {
    // Three toes ahead and one behind, each arched over two knuckles, with a hooked claw.
    const at = (t: number, up: number): Vec => [foot.x + x * w * t, h * up, foot.z - l * 0.16 + l * 0.62 * far * t], r = w * 0.24, ring = (p: Vec, q: number): Station => ({ at: p, side: r * q, up: r * q, down: r * q });
    return [
      { kind: "tube", mark: "talon", bone, k: k * 0.3, cap: 0.9, stations: [ring(at(0, 1), 1.15), ring(at(0.3, 0.92), 1), ring(at(0.42, 0.62), 0.92), ring(at(0.62, 0.62), 1.02), ring(at(0.76, 0.36), 0.86), ring(at(0.95, 0.4), 0.92)] },
      { kind: "tube", mark: "claw", bone, k: 0.004, cap: 1, stations: [ring(at(0.93, 0.44), 0.7), ring(at(1.12, 0.5), 0.52), ring(at(1.26, 0.28), 0.3), ring(at(1.31, 0.02), 0.08)] },
    ];
  });
  // Paw: four toes, each a knuckle and a pad, under a low wrist.
  const toes: Shape[] = [
    { kind: "lump", mark: "paw", at: [foot.x, h * 0.72, foot.z - l * 0.2], size: [w * 0.86, h * 0.72, l * 0.5], along: [0, -0.18, 1], k: k * 0.4, bone },
    { kind: "lump", mark: "pad", at: [foot.x, h * 0.18, foot.z - l * 0.16], size: [w * 0.62, h * 0.24, l * 0.26], k: 0.006, bone },
  ];
  for (const [i, x] of [-0.72, -0.26, 0.26, 0.72].entries()) {
    const ahead = i === 1 || i === 2 ? 0.34 : 0.14;
    toes.push(
      { kind: "tube", mark: "paw", k: k * 0.22, cap: 0.9, bone, stations: [
        { at: [foot.x + x * w * 0.75, h * 0.85, foot.z + l * (ahead - 0.42)], side: w * 0.27, up: h * 0.36, down: h * 0.4 },
        { at: [foot.x + x * w * 0.94, h * 0.74, foot.z + l * (ahead - 0.1)], side: w * 0.3, up: h * 0.36, down: h * 0.42 },
        { at: [foot.x + x * w, h * 0.36, foot.z + l * (ahead + 0.14)], side: w * 0.27, up: h * 0.3, down: h * 0.32 },
      ] },
      { kind: "tube", mark: "claw", k: 0.002, cap: 0.8, bone, stations: [
        { at: [foot.x + x * w * 1.0, h * 0.5, foot.z + l * (ahead + 0.2)], side: w * 0.075, up: w * 0.09, down: w * 0.09 },
        { at: [foot.x + x * w * 1.02, h * 0.42, foot.z + l * (ahead + 0.33)], side: w * 0.055, up: w * 0.07, down: w * 0.07 },
        { at: [foot.x + x * w * 1.02, h * 0.2, foot.z + l * (ahead + 0.4)], side: w * 0.02, up: w * 0.02, down: w * 0.02 },
      ] },
    );
  }
  return toes;
}

function wingShapes({ kind, arm, thick, rays }: Wing, k: number): Shape[] {
  const ring = (at: Vec, r: number, flat = 0.75): Station => ({ at, side: r, up: r * flat, down: r * flat }), between = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return [
    { kind: "lump", mark: "trunk", bone: "chest+wing1", at: between(arm[0], arm[1], 0.1), size: [thick[0] * 1.5, thick[0] * 1.25, thick[0] * 2.1], k: k * 2.2 },
    { kind: "tube", mark: "wing", bone: ["wing1", "wing1", "wing1+wing2", "wing2", "wing2+wing3", "wing3"], k: k * 0.9, cap: 0.9, stations: [ring(arm[0], thick[0]), ring(between(arm[0], arm[1], 0.5), thick[0] * 0.92), ring(arm[1], thick[1]), ring(between(arm[1], arm[2], 0.45), thick[1] * 0.95), ring(arm[2], thick[2]), ring(arm[3], thick[3])] },
    ...(kind === "web" ? rays.flatMap(({ at, tip, on }, i): Shape[] => (on < 3 ? [] : [{ kind: "tube", mark: "wing", bone: `ray${i + 1}`, k: 0.01, cap: 1, stations: [0, 0.33, 0.66, 1].map((t) => { const p = between(at, tip, t); return ring([p[0], p[1] + Math.sin(t * Math.PI) * 0.03, p[2]], thick[3] * (0.85 - 0.62 * t), 1); }) }])) : []),
  ];
}

export function flesh(plan: Plan): Shape[] {
  const { k, muscle: m, fore, hind } = plan, bones = plan.trunk.map((r) => (r.z < hind.upper.z - 0.02 ? "pelvis" : r.z < fore.middle.z * 0.3 ? "loin" : "chest"));
  const breast = plan.trunk.at(-1)!;
  return [
    { kind: "tube", mark: "trunk", stations: ringsOf(plan.trunk), facing: [0, 0, 1], k, power: 2.15, cap: [0.7, 1], bone: bones },
    { kind: "tube", mark: "neck", stations: plan.neck, k: k * 2.6, power: 2.1, cap: [2.2, 0.8], bone: plan.neck.map((_, i) => (i === 0 ? "chest" : `neck${Math.min(3, i)}`)) },
    // Breast muscles between the forelegs
    { kind: "lump", mark: "trunk", at: [fore.upper.x * 0.48, breast.bottom + (breast.top - breast.bottom) * 0.3, breast.z - 0.02], size: [fore.upper.x * 0.55, (breast.top - breast.bottom) * 0.36, 0.07 * m.chest], k: k * 1.8, bone: "chest" },
    ...foreShapes(plan), ...hindShapes(plan),
    ...footShapes(plan.foot.front ?? plan.foot.kind, fore.foot, fore.ankle, plan.foot.fore, "foot", k), ...footShapes(plan.foot.kind, hind.foot, hind.ankle, plan.foot.hind, "foot", k),
    { kind: "tube", mark: "tail", stations: plan.tail, k: k * 0.9, cap: [2.5, 0.8], bone: plan.tail.map((_, i) => `tail${Math.min(4, i + 1)}`) },
    ...headShapes(plan.head, k * 1.2), ...(plan.wings ? wingShapes(plan.wings, k) : []),
    ...plan.extra ?? [],
  ];
}
