// Birds: a small body on two legs, with the wings of `wing.ts`. They perch, take off, beat and glide.
import * as THREE from "three";
import { type Colour, ink } from "./coat.ts";
import { type Shape, type Station, type Vec, unit } from "./flesh.ts";
import { noise, step } from "./noise.ts";
import type { Wing } from "./quadruped.ts";
import type { Bone, Rig } from "./rig.ts";
import { carryWings, plumage, Quills, wing, type WingPart } from "./wing.ts";

export type BirdPlan = {
  name: string; /** Height of the hips when it stands, and length of the body. */ hip: number; body: number; /** Depth of the breast against the length. */ deep: number;
  /** Points of the neck from the breast to the head, in body lengths, and the size of the head. */ neck: [number, number][]; throat: number; head: number; beak: number; /** How far the beak bends down. */ hook: number;
  span: number; tail: number; /** Degrees the body is raised when it stands. */ upright: number;
  iris: string;
  paint(at: Vec, part: "body" | "head" | "beak" | "leg" | "wing" | "tail", along: number): Colour;
};
const mix = (a: Colour, b: Colour, t: number): Colour => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const rook: BirdPlan = {
  name: "rook", iris: "#2b1d14", hip: 0.13, body: 0.23, deep: 0.46, neck: [[0.42, 0.06], [0.6, 0.2], [0.72, 0.3]], throat: 0.17, head: 0.25, beak: 0.28, hook: 0.12, span: 0.44, tail: 0.17, upright: 32,
  paint: (_p, part, along) => (part === "beak" ? mix(ink("#8c857c"), ink("#2a2624"), step(0.1, 0.8, along)) : part === "leg" ? ink("#1b1918") : mix(ink("#15151b"), ink("#2b2c40"), part === "wing" ? 0.25 + 0.35 * along : 0.3)),
};
/** A small white heron. Its neck is an S that is laid back in flight. */
export const egret: BirdPlan = {
  name: "egret", iris: "#d8b13a", hip: 0.31, body: 0.27, deep: 0.36, neck: [[0.42, 0.06], [0.68, 0.2], [0.62, 0.5], [0.5, 0.74], [0.6, 0.98], [0.74, 1.06]], throat: 0.08, head: 0.17, beak: 0.4, hook: 0.03, span: 0.52, tail: 0.1, upright: 26,
  paint: (_p, part, along) => (part === "beak" ? mix(ink("#2a2723"), ink("#151311"), along) : part === "leg" ? ink("#1d1c1a") : part === "wing" ? ink("#e4e1d8") : ink("#eceae2")),
};
export const birds = { rook, egret };

export function birdRig(b: BirdPlan): Rig {
  const bones: Bone[] = [], index: Record<string, number> = {}, L = b.body, add = (name: string, parent: string | undefined, at: Vec) => { index[name] = bones.length; bones.push({ name, parent: parent === undefined ? -1 : index[parent], at }); }, y = b.hip;
  add("root", undefined, [0, 0, 0]); add("chest", "root", [0, y + 0.06 * L, 0]);
  b.neck.forEach(([z, up], i) => { if (i < b.neck.length - 1) add(`neck${i + 1}`, i ? `neck${i}` : "chest", [0, y + (0.06 + up) * L, z * L]); });
  const top = b.neck.at(-1)!; add("head", `neck${b.neck.length - 1}`, [0, y + (0.06 + top[1]) * L, top[0] * L]);
  add("tail1", "chest", [0, y + 0.1 * L, -0.5 * L]);
  const wings = birdWing(b);
  for (const [i, s] of (["L", "R"] as const).entries()) {
    const m = i ? -1 : 1, x = 0.13 * L * m, at = ([a, c, d]: Vec): Vec => [a * m, c, d];
    add(`thigh${s}`, "chest", [x, y, 0]); add(`shin${s}`, `thigh${s}`, [x, y * 0.56, 0.1 * y]); add(`foot${s}`, `shin${s}`, [x, 0.012, 0]);
    add(`wing1${s}`, "chest", at(wings.arm[0])); add(`wing2${s}`, `wing1${s}`, at(wings.arm[1])); add(`wing3${s}`, `wing2${s}`, at(wings.arm[2])); wings.rays.forEach((r, n) => add(`ray${n + 1}${s}`, `wing${r.on}${s}`, at(r.at)));
  }
  return { bones, index, plan: { wings } as Rig["plan"] };
}
const birdWing = (b: BirdPlan): Wing => { const w = wing("feather", [0.13 * b.body, b.hip + 0.2 * b.body, 0.22 * b.body], b.span, b.span * 0.028); return w; };
export function birdFlesh(b: BirdPlan): { shapes: Shape[]; part(p: Vec): "body" | "head" | "beak" | "leg"; eye: { at: Vec; size: number; colour: Colour } } {
  const L = b.body, y = b.hip + 0.06 * L, r = (at: Vec, side: number, up = side, down = side): Station => ({ at, side, up, down }), D = b.deep * L * 0.5, w = birdWing(b), top = b.neck.at(-1)!, h: Vec = [0, y + top[1] * L, top[0] * L], H = b.head * L;
  const shapes: Shape[] = [
    { kind: "tube", mark: "trunk", k: 0.03 * L, cap: [1.2, 0.9], stations: [r([0, y + 0.06 * L, -0.56 * L], 0.22 * D, 0.15 * D), r([0, y + 0.03 * L, -0.36 * L], 0.58 * D, 0.5 * D), r([0, y, -0.08 * L], 0.88 * D, 0.78 * D, 0.95 * D), r([0, y - 0.01 * L, 0.2 * L], 0.9 * D, 0.82 * D, D), r([0, y + 0.03 * L, 0.4 * L], 0.6 * D, 0.6 * D, 0.66 * D)], bone: "chest" },
    { kind: "tube", mark: "neck", k: 0.08 * L, cap: 0.8, bone: ["chest", ...b.neck.slice(1).map((_, i) => `neck${i + 1}`)], stations: b.neck.map(([z, up], i) => { const t = i / (b.neck.length - 1), q = (0.46 * D) * (1 - t) ** 1.6 + b.throat * L * (0.6 + 0.4 * (1 - t)); return r([0, y + up * L, z * L], q * (b.neck.length > 3 ? 0.62 : 1)); }) },
    { kind: "lump", mark: "head", bone: "head", at: [0, h[1] + 0.12 * H, h[2] + 0.16 * H], size: [0.36 * H, 0.42 * H, 0.56 * H], k: 0.3 * H },
    { kind: "tube", mark: "beak", bone: "head", k: 0.07 * H, cap: 1, stations: [0, 0.35, 0.7, 1].map((t) => r([0, h[1] + 0.1 * H - b.hook * t * t * b.beak * L, h[2] + 0.55 * H + t * b.beak * L * 0.82], H * 0.17 * (1 - 0.92 * t ** 1.4), H * 0.18 * (1 - 0.9 * t ** 1.3))) },
    { kind: "lump", mark: "eye", bone: "head", at: [0.31 * H, h[1] + 0.2 * H, h[2] + 0.36 * H], size: [0.07 * H, 0.08 * H, 0.08 * H], k: 0.02 * H },
    { kind: "tube", mark: "leg", k: 0.03 * L, cap: 0.8, bone: ["thigh", "thigh", "thigh+shin"], stations: [r([0.13 * L, b.hip + 0.02 * L, 0.02 * L], 0.13 * L), r([0.13 * L, b.hip * 0.76, 0.05 * b.hip], 0.075 * L), r([0.13 * L, b.hip * 0.56, 0.1 * b.hip], 0.024 * L)] },
    { kind: "tube", mark: "leg", k: 0.01 * L, cap: 0.8, bone: ["thigh+shin", "shin", "shin+foot"], stations: [r([0.13 * L, b.hip * 0.56, 0.1 * b.hip], 0.026 * L), r([0.13 * L, b.hip * 0.3, 0.05 * b.hip], 0.018 * L), r([0.13 * L, 0.012, 0], 0.022 * L)] },
    ...([[-0.75, 0.7], [0, 1], [0.75, 0.7], [0.15, -0.75]] as const).map(([x, z]): Shape => ({ kind: "tube", mark: "leg", bone: "foot", k: 0.008 * L, cap: 1, stations: [0, 0.6, 1].map((t) => r([(0.13 + x * 0.16 * t) * L, 0.012 - 0.004 * t, z * 0.24 * L * t], 0.02 * L * (1 - 0.6 * t))) })),
    { kind: "tube", mark: "trunk", bone: ["wing1", "wing1+wing2", "wing2+wing3", "wing3"], k: 0.03 * L, cap: 0.9, stations: w.arm.map((p, i) => r(p, w.thick[i])) },
  ];
  return { shapes, eye: { at: [0.33 * H, h[1] + 0.2 * H, h[2] + 0.36 * H], size: 0.075 * H, colour: ink(b.iris) }, part: ([x, py, z]) => (z > h[2] + 0.6 * H && Math.abs(py - h[1]) < H ? "beak" : py < b.hip * 0.72 && Math.abs(x) < 0.4 * L ? "leg" : z > h[2] - 0.2 * H && py > h[1] - 0.4 * H ? "head" : "body") };
}
/** Wing and tail feathers. */
export function birdFeathers(b: BirdPlan, rig: Rig, detail = 1): WingPart {
  const quills = new Quills(), L = b.body, y = b.hip + 0.12 * L, n = detail === 1 ? 10 : detail > 0.4 ? 6 : 3;
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n - 0.5) * 2; quills.add([a * 0.05 * L, y + (1 - Math.abs(a)) * 0.012 * L, -0.42 * L], unit([a * 0.24, 0.02, -1]), [0, 1, 0], b.tail + 0.16 * L, ((L * 0.36) / n) * 1.5, rig.index.tail1, detail === 1 ? 4 : 2, 0.5, (u) => b.paint([0, 0, 0], "tail", u)); }
  return plumage(rig, rig.plan.wings!, (row, u, _out, luck) => { const c = b.paint([0, 0, 0], "wing", u), k = (0.85 + 0.3 * luck) * (1 - 0.08 * row); return [c[0] * k, c[1] * k, c[2] * k]; }, { detail, quills, count: 19 });
}
export const birdColour = (b: BirdPlan, p: Vec, part: ReturnType<ReturnType<typeof birdFlesh>["part"]>): Colour => { const c = b.paint(p, part, part === "beak" ? step(0, b.beak * b.body, p[2] - (b.neck.at(-1)![0] + 0.55 * b.head) * b.body) : 0.3), k = 0.9 + 0.16 * noise(p[0] * 90, p[1] * 90, p[2] * 60, 2); return [c[0] * k, c[1] * k, c[2] * k]; };

export type Wingbeat = { /** 0 stands with folded wings, 1 flies. */ air: number; /** Turns of the wings since the beginning. */ beats: number; /** 0 glides, 1 beats fully. */ effort: number; /** Radians: up, and into the bow. */ climb?: number; bank?: number; /** Standing: head turned and lowered, in degrees and 0 to 1. */ look?: number; peck?: number };
/** Turns of all bones, and how high the hips are above the feet. */
export function birdPose(b: BirdPlan, rig: Rig, o: Wingbeat): THREE.Quaternion[] {
  const out = rig.bones.map(() => new THREE.Quaternion()), R = Math.PI / 180, fly = o.air * o.air * (3 - 2 * o.air), set = (name: string, x: number, yy = 0, z = 0) => { const i = rig.index[name]; if (i !== undefined) out[i].setFromEuler(new THREE.Euler(x, yy, z, "YXZ")); };
  const lean = -b.upright * R * (1 - fly) + (o.peck ?? 0) * 58 * R * (1 - fly), swing = Math.sin(o.beats * Math.PI * 2), down = 0.5 - 0.5 * Math.cos(o.beats * Math.PI * 2);
  set("root", -(o.climb ?? 0) * fly, 0, -(o.bank ?? 0) * fly); set("chest", lean + fly * 0.06 * swing * o.effort);
  // The neck of a heron is laid back in the air, and held in an S on the ground.
  const n = b.neck.length - 1, long = n > 2; let bent = lean;
  for (let i = 1; i <= n; i++) { const x = long ? fly * [0.9, -1.15, -0.55, 1.15, 0.2][Math.min(4, i - 1)] + (o.peck ?? 0) * (1 - fly) * [0.5, 0.4, 0.3, 0.2, 0][Math.min(4, i - 1)] : (o.peck ?? 0) * 0.35; const y = ((o.look ?? 0) * R * 0.5) / n; set(`neck${i}`, x - (i === 1 ? lean * 0.35 : 0), y); bent += x - (i === 1 ? lean * 0.35 : 0); }
  set("head", -bent + (o.peck ?? 0) * 0.9 * (1 - fly), (o.look ?? 0) * R * 0.6);
  set("tail1", lean * -0.25 + fly * -0.05 * swing);
  for (const s of ["L", "R"]) { set(`thigh${s}`, -lean + fly * 1.25); set(`shin${s}`, fly * 0.35); set(`foot${s}`, fly * 1.1); }
  carryWings(rig, fly * (1 - 0.22 * o.effort * down * (swing < 0 ? 1 : 0.3)), 6 + o.effort * (42 * swing + 4), out);
  return out;
}
