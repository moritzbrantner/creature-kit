// What a coat may ask about a place on the body: which part it belongs to, how high, how far down the leg, along the face.
import { type Body, type Surface, type Vec, unit } from "./flesh.ts";
import { clamp, step } from "./noise.ts";
import { headFrame, type Plan } from "./quadruped.ts";
import type { Rig } from "./rig.ts";

/** Channels kept for every point of the skin. */
export const channels = ["horn", "bare", "face", "ear", "dark", "plate"] as const;
export type Channel = (typeof channels)[number];
const HORN = new Set(["hoof", "claw", "horn", "antler", "beak"]), BARE = new Set(["nosepad", "pad", "coronet"]), FACE = new Set(["head", "nose", "chin", "lid"]);
/** Scales along a back or belly, and the skin of wings. */
const PLATE = new Set(["plate", "web", "mane"]);

/** Looks at the flesh at one point. `scale` is the size of the animal's head. */
export function surveyor(flesh: Body, scale: number) {
  const w = 0.012 * scale;
  return (px: number, y: number, z: number, out: Record<Channel, number>) => {
    const x = Math.abs(px);
    let horn = 9, bare = 9, face = 9, ear = 9, rest = 9, inside = 9, dark = 9, plate = 9;
    for (const c of flesh.shapes) {
      const dx = x - c.centre[0], dy = y - c.centre[1], dz = z - c.centre[2], far = c.radius + 0.12;
      if (dx * dx + dy * dy + dz * dz > far * far) continue;
      const d = c.distance(x, y, z), mark = c.shape.mark ?? "";
      if (c.cut) { if (mark === "earInside") inside = Math.min(inside, Math.abs(d)); else if (mark === "nostril" || mark === "mouth" || mark === "lid") dark = Math.min(dark, Math.abs(d) * (mark === "lid" ? 1.4 : 1)); continue; }
      if (HORN.has(mark)) horn = Math.min(horn, d); else if (PLATE.has(mark)) plate = Math.min(plate, d); else if (BARE.has(mark)) bare = Math.min(bare, d); else if (mark === "ear") ear = Math.min(ear, d); else if (FACE.has(mark)) face = Math.min(face, d); else rest = Math.min(rest, d);
    }
    const soft = Math.min(bare, face, ear, rest, plate);
    out.horn = step(w * 0.25, -w * 0.25, horn - soft);
    out.bare = step(w, -w * 0.4, bare - Math.min(face, rest));
    out.face = step(0.1 * scale, -0.05 * scale, Math.min(face, ear) - rest);
    out.ear = step(w * 0.7, 0, inside) * step(w * 2, 0, ear);
    out.dark = step(w * 0.9, 0, dark);
    out.plate = step(w * 0.6, -w * 0.6, plate - Math.min(face, rest));
    return out;
  };
}
export const blank = (): Record<Channel, number> => ({ horn: 0, bare: 0, face: 0, ear: 0, dark: 0, plate: 0 });
export function survey(flesh: Body, surface: Surface, scale: number): Record<Channel, Float32Array> {
  const p = surface.position, n = p.length / 3, out = Object.fromEntries(channels.map((c) => [c, new Float32Array(n)])) as Record<Channel, Float32Array>, look = surveyor(flesh, scale), at = blank();
  for (let i = 0; i < n; i++) { look(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], at); for (const c of channels) out[c][i] = at[c]; }
  return out;
}

export type Site = Record<Channel, number> & {
  p: Vec; n: Vec;
  /** 0 at the belly line, 1 on the back. */ back: number;
  /** 0 at elbow and knee, 1 at the sole. */ leg: number; fore: boolean;
  /** Along and up the head in head lengths. */ s: number; u: number;
  /** 0 to 1: how hollow the place is, how light the strand of hair here. */ ao: number; strand: number;
  /** 1 on the rump around the tail. */ rump: number; /** 1 on the midline of the back */ spine: number; /** 1 on the tail */ tail: number; /** 1 along the crest of the neck */ neck: number;
  /** 1 on head, neck and shoulders, 0 behind the ribs. */ front: number; /** A number of its own for every scale and feather. */ tile: number;
  /** The grown pattern, if the coat has one. */ mark: number;
};
export function siter(plan: Plan) {
  const f = headFrame(plan.head), o = f.at(0, 0, 0), L = plan.head.length, belly = Math.min(...plan.trunk.map((r) => r.bottom)), top = Math.max(...plan.trunk.map((r) => r.top)), t0 = plan.tail[0].at, t1 = plan.tail.at(-1)!.at, elbow = plan.fore.middle.y, knee = plan.hind.upper.y;
  const ring = (z: number) => { let i = 1; while (i < plan.trunk.length - 1 && plan.trunk[i].z < z) i++; const a = plan.trunk[i - 1], b = plan.trunk[i], t = clamp((z - a.z) / (b.z - a.z)); return [a.bottom + (b.bottom - a.bottom) * t, a.top + (b.top - a.top) * t]; };
  return (p: Vec, n: Vec, c: Record<Channel, number>, ao = 1, strand = 0.5, mark = 0): Site => {
    const [x, y, z] = p, [lo, hi] = ring(z), fore = z > 0, q: Vec = [0, y - o[1], z - o[2]];
    const s = (q[1] * f.along[1] + q[2] * f.along[2]) / L, u = (q[1] * f.up[1] + q[2] * f.up[2]) / L / (plan.head.fat ?? 1);
    return {
      ...c, p, n, ao, strand, mark, s, u, fore, tile: 0.5, front: step(plan.fore.middle.z - 0.75 * (plan.fore.top.z - plan.hind.top.z) * 0.5, plan.fore.top.z, z),
      back: clamp(((y - lo) / (hi - lo)) * 0.8 + 0.1 + n[1] * 0.22), leg: clamp(((fore ? elbow : knee) - y) / (fore ? elbow : knee)) * (y < lo + 0.02 * top ? 1 : step(0.05, 0.4, Math.abs(x) / (plan.fore.low.x * 2))),
      rump: step(0.24 * top, 0.12 * top, Math.hypot(x * 0.9, y - t0[1] + 0.1 * top, (z - t0[2]) * 1.6)) , spine: step(0.035 * top, 0.006 * top, Math.abs(x)) * step(0.55, 0.85, n[1]) * (1 - c.face),
      tail: step(t0[2] - 0.02 * top, t0[2] - 0.07 * top, z) * step(0.09 * top, 0.05 * top, Math.abs(x)) * step(t1[1] - 0.1 * top, t1[1], y), neck: step(plan.neck[0].at[2], plan.neck[1].at[2], z) * (1 - c.face),
    };
  };
}

/** The way the hair lies: from the nose to the tail and down the legs. */
export function layOf(rig: Rig) {
  const { bones, plan } = rig, f = headFrame(plan.head);
  const way = bones.map((b): Vec => {
    if (b.name === "head" || b.name === "jaw") return [0, -f.along[1] , -f.along[2]];
    if (b.name.startsWith("ear")) { const e = f.way(...plan.head.ear.way); return unit([e[0] * (b.name.endsWith("R") ? -1 : 1), e[1], e[2]]); }
    if (b.name.startsWith("neck")) return unit([0, -0.75, -0.65]);
    if (/^(fore|hind)/.test(b.name)) return /Scapula|Femur/.test(b.name) ? unit([0, -1, -0.45]) : [0, -1, -0.05];
    if (b.name.startsWith("tail")) { const c = bones.find((o) => o.parent === bones.indexOf(b)); return c ? unit([0, c.at[1] - b.at[1], c.at[2] - b.at[2]]) : [0, -1, 0]; }
    return unit([0, -0.35, -1]);
  });
  return (joints: ArrayLike<number>, weights: ArrayLike<number>, i: number): Vec => {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 4; k++) { const w = weights[i * 4 + k], b = way[joints[i * 4 + k]]; x += b[0] * w; y += b[1] * w; z += b[2] * w; }
    return [x, y, z];
  };
}

/** The way stripes run: down the flanks, round the legs, along the face, and slanting back over the rump. */
export function stripeWay(plan: Plan) {
  const f = headFrame(plan.head), { fore, hind, trunk } = plan, belly = Math.min(...trunk.map((r) => r.bottom)), poll = f.at(0.05, 0, 0), smooth = (a: number, b: number, x: number) => step(a, b, x);
  return (x: number, y: number, z: number): Vec => {
    const face = smooth(-0.05 * plan.head.length, 0.15 * plan.head.length, (y - poll[1]) * f.along[1] + (z - poll[2]) * f.along[2]) * smooth(poll[2] - 0.1, poll[2], z);
    const leg = smooth(belly + 0.12 * belly, belly - 0.12 * belly, y), l = z > 0 ? fore : hind, joints = [l.middle, l.ankle, l.foot], mid = joints.find((j) => j.y < y) ?? l.foot, round = unit([-(z - mid.z), 0, Math.abs(x) - mid.x]);
    const rump = smooth(hind.upper.z + 0.12, hind.top.z - 0.12, z) * (1 - leg), sign = x < 0 ? -1 : 1;
    const flank: Vec = unit([0, 1 - rump * 0.62, rump * 0.78]);
    return unit([0, 1, 2].map((c) => (flank[c] * (1 - leg) + round[c] * leg * (c === 0 ? sign : 1)) * (1 - face) + f.along[c] * face) as Vec);
  };
}

/** How much sky each point sees, from the distance function alone: a hollow has skin closer than its distance promises. */
export function hollow(flesh: Body, surface: Surface, size: number): Float32Array {
  const n = surface.position.length / 3, out = new Float32Array(n), { position: p, normal: q } = surface;
  for (let i = 0; i < n; i++) {
    let dark = 0;
    for (const [h, w] of [[0.012, 0.35], [0.035, 0.4], [0.09, 0.35], [0.2, 0.25]]) { const r = h * size, d = flesh.distance(p[i * 3] + q[i * 3] * r, p[i * 3 + 1] + q[i * 3 + 1] * r, p[i * 3 + 2] + q[i * 3 + 2] * r); dark += w * Math.min(1, Math.max(0, 1 - d / r)); }
    // The ground takes light from what lies low and faces down.
    const low = Math.max(0, -q[i * 3 + 1]) * 0.35;
    out[i] = Math.max(0.12, 1 - dark) * (1 - low * 0.5);
  }
  return out;
}
