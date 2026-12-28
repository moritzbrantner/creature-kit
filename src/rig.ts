// The skeleton under the flesh, and the skin's hold on it. Every bone rests without a turn, so a pose is the turn of
// each bone against its parent and nothing else.
import * as THREE from "three";
import type { Body, Surface, Vec } from "./flesh.ts";
import { headFrame, type LegPlan, type Plan } from "./quadruped.ts";

export type Bone = { name: string; parent: number; at: Vec };
export type Rig = { bones: Bone[]; index: Record<string, number>; plan: Plan };
export const sides = ["L", "R"] as const;
export type Side = (typeof sides)[number];
export const legs = ["hindL", "foreL", "hindR", "foreR"] as const;
export type Leg = (typeof legs)[number];
export const forePart = ["scapula", "humerus", "radius", "cannon", "pastern", "foot"] as const;
export const hindPart = ["femur", "tibia", "cannon", "pastern", "foot"] as const;
/** Bone names say the end, the part and the side: `foreRadiusL`. */
export const boneOf = (end: "fore" | "hind", part: string, side: Side) => `${end}${part[0].toUpperCase()}${part.slice(1)}${side}`;

export function rigOf(plan: Plan): Rig {
  const bones: Bone[] = [], index: Record<string, number> = {};
  const add = (name: string, parent: string | undefined, at: Vec) => { index[name] = bones.length; bones.push({ name, parent: parent === undefined ? -1 : index[parent], at }); };
  const { fore, hind, neck, trunk, tail, head } = plan;
  const ring = (z: number) => { let i = 1; while (i < trunk.length - 1 && trunk[i].z < z) i++; const a = trunk[i - 1], b = trunk[i], t = (z - a.z) / (b.z - a.z); return { top: a.top + (b.top - a.top) * t, bottom: a.bottom + (b.bottom - a.bottom) * t }; };
  const back = (z: number): Vec => { const r = ring(z); return [0, r.top - (r.top - r.bottom) * 0.3, z]; };
  add("root", undefined, [0, 0, 0]);
  const waist = (hind.top.z + fore.middle.z) / 2;
  add("loin", "root", back(waist));
  add("pelvis", "loin", back(hind.top.z * 0.62 + waist * 0.38));
  add("chest", "loin", back(waist * 0.35 + fore.middle.z * 0.65));
  add("neck1", "chest", neck[0].at);
  const last = neck.length - 1;
  add("neck2", "neck1", neck[Math.max(1, Math.round(last * 0.34))].at);
  add("neck3", "neck2", neck[Math.max(2, Math.round(last * 0.7))].at);
  const f = headFrame(head);
  add("head", "neck3", f.at(0.03, -0.06, 0));
  add("jaw", "head", f.at(0.2, -0.14, 0));
  for (const [i, s] of sides.entries()) add(`ear${s}`, "head", (([x, y, z]) => [x * (i ? -1 : 1), y, z] as Vec)(f.at(head.ear.s, head.ear.up, head.ear.side)));
  tail.forEach((t, i) => { if (i < tail.length - 1) add(`tail${i + 1}`, i ? `tail${i}` : "pelvis", t.at); });
  // The hair of a long tail
  if (plan.switch) { add("switch1", `tail${tail.length - 1}`, tail.at(-1)!.at); add("switch2", "switch1", [0, (tail.at(-1)!.at[1] + plan.switch) / 2, tail.at(-1)!.at[2] - 0.02]); }
  for (const [i, s] of sides.entries()) {
    const put = (end: "fore" | "hind", leg: LegPlan, parts: readonly string[], joints: (keyof LegPlan)[], from: string) => parts.forEach((part, n) => {
      const j = leg[joints[n]] as { x: number; y: number; z: number };
      // The blade turns about its middle, not about its upper edge.
      const pivot = part === "scapula" ? { x: j.x, y: j.y * 0.75 + leg.upper.y * 0.25, z: j.z * 0.75 + leg.upper.z * 0.25 } : j;
      add(boneOf(end, part, s), n ? boneOf(end, parts[n - 1], s) : from, [pivot.x * (i ? -1 : 1), pivot.y, pivot.z]);
    });
    put("fore", fore, forePart, ["top", "upper", "middle", "low", "ankle", "foot"], "chest");
    put("hind", hind, hindPart, ["top", "upper", "middle", "ankle", "foot"], "pelvis");
  }
  if (plan.wings) for (const [i, s] of sides.entries()) {
    const at = ([x, y, z]: Vec): Vec => [x * (i ? -1 : 1), y, z], { arm, rays } = plan.wings;
    add(`wing1${s}`, "chest", at(arm[0])); add(`wing2${s}`, `wing1${s}`, at(arm[1])); add(`wing3${s}`, `wing2${s}`, at(arm[2]));
    rays.forEach((r, n) => add(`ray${n + 1}${s}`, `wing${r.on}${s}`, at(r.at)));
  }
  return { bones, index, plan };
}

/** How strongly each point of a surface hangs on each bone: four bones a point, as every engine wants it. */
export function weigh(rig: Rig, flesh: Body, surface: Surface, smooth = 6) {
  const { index: at, bones, plan } = rig, n = surface.position.length / 3, m = bones.length, full = new Float32Array(n * m), p = surface.position;
  const common = new Set(["cannon", "pastern", "foot"]), own = new Set<string>([...forePart, ...hindPart]), middle = 0;
  const resolve = (name: string, x: number, z: number) => {
    if (name === "ear") return at[`ear${x >= 0 ? "L" : "R"}`];
    if (/^(wing|ray)/.test(name)) return at[`${name}${x >= 0 ? "L" : "R"}`];
    if (!own.has(name)) return at[name] ?? at[`tail${(plan.tail?.length ?? 2) - 1}`];
    const end = common.has(name) ? (z > middle ? "fore" : "hind") : (forePart as readonly string[]).includes(name) ? "fore" : "hind";
    return at[boneOf(end, name, x >= 0 ? "L" : "R")];
  };
  const face = plan.head && { ...headFrame(plan.head), hinge: headFrame(plan.head).at(0.2, -0.14, 0) };
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], ax = Math.abs(x);
    for (const c of flesh.shapes) {
      if (c.cut || !c.shape.bone) continue;
      const d = c.distance(ax, y, z), soft = Math.max(0.35 * c.k, 0.004);
      if (d > 4 * soft) continue;
      const w = Math.exp(-((Math.max(0, d) / soft) ** 2)), list = c.shape.bone;
      const give = (name: string, share: number) => { const both = name.split("+"); for (const b of both) full[i * m + resolve(b, x, z)] += share / both.length; };
      if (typeof list === "string") give(list, w);
      else {
        const t = c.along(ax, y, z), k = Math.min(list.length - 1, Math.floor(t)), f = t - k, e = f * f * (3 - 2 * f);
        give(list[k], w * (1 - e));
        if (k + 1 < list.length) give(list[k + 1], w * e);
      }
    }
    // Lower lip and chin follow the jaw.
    const s = face ? ((y - face.hinge[1]) * face.along[1] + (z - face.hinge[2]) * face.along[2]) / plan.head.length : 0;
    const row = full.subarray(i * m, i * m + m);
    if (row[at.head] > 0 && s > 0) {
      const u = plan.head.mouth, q = s + 0.2; let j = 1; while (j < u.length - 1 && u[j][0] < q) j++;
      const [a, b] = [u[j - 1], u[j]], line = a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (q - a[0]) / (b[0] - a[0]))), f = headFrame(plan.head), c = f.at(0, 0, 0);
      const up = ((y - c[1]) * f.up[1] + (z - c[2]) * f.up[2]) / plan.head.length / (plan.head.fat ?? 1), share = Math.min(1, Math.max(0, (line - up) / 0.02)) * Math.min(1, Math.max(0, s / 0.35));
      row[at.jaw] += row[at.head] * share; row[at.head] *= 1 - share;
    }
    let sum = 0; for (let b = 0; b < m; b++) sum += row[b];
    if (!sum) row[at.chest] = sum = 1;
    for (let b = 0; b < m; b++) row[b] /= sum;
  }
  // Neighbours share their hold, so that skin slides over a joint instead of folding at a line. Points that lie on each
  // other (seams of the texture) count as one.
  const same = new Map<string, number>(), lead = new Int32Array(n);
  for (let i = 0; i < n; i++) { const key = `${Math.round(p[i * 3] * 2e4)},${Math.round(p[i * 3 + 1] * 2e4)},${Math.round(p[i * 3 + 2] * 2e4)}`; lead[i] = same.get(key) ?? i; if (lead[i] === i) same.set(key, i); }
  const near: Set<number>[] = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < surface.index.length; t += 3) for (let c = 0; c < 3; c++) { const a = lead[surface.index[t + c]], b = lead[surface.index[t + ((c + 1) % 3)]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  let now = full;
  const lidded = new Set([at.head, at.jaw]);
  for (let turn = 0; turn < smooth; turn++) {
    const next = new Float32Array(now);
    for (let i = 0; i < n; i++) if (lead[i] === i && near[i].size) {
      // Mouth and lids stay crisp.
      let face = 0; for (const b of lidded) face += now[i * m + b];
      if (face > 0.98) continue;
      for (let b = 0; b < m; b++) { let sum = 0; for (const j of near[i]) sum += now[j * m + b]; next[i * m + b] = now[i * m + b] * 0.4 + (sum / near[i].size) * 0.6; }
    }
    now = next;
  }
  const joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const row = now.subarray(lead[i] * m, lead[i] * m + m), best = Array.from(row.keys()).sort((a, b) => row[b] - row[a]).slice(0, 4);
    const sum = best.reduce((q, b) => q + row[b], 0);
    best.forEach((b, k) => { if (row[b] / sum > 0.004) { joints[i * 4 + k] = b; weights[i * 4 + k] = row[b] / sum; } });
    const total = weights[i * 4] + weights[i * 4 + 1] + weights[i * 4 + 2] + weights[i * 4 + 3];
    for (let k = 0; k < 4; k++) weights[i * 4 + k] /= total;
  }
  return { joints, weights };
}

/** The rig as three.js bones, posed by their names. */
export function skeletonOf(rig: Rig) {
  const bones = rig.bones.map((b) => { const bone = new THREE.Bone(); bone.name = b.name; return bone; });
  rig.bones.forEach((b, i) => {
    if (b.parent < 0) return void bones[i].position.set(...b.at);
    const from = rig.bones[b.parent].at;
    bones[i].position.set(b.at[0] - from[0], b.at[1] - from[1], b.at[2] - from[2]);
    bones[b.parent].add(bones[i]);
  });
  const inverse = rig.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2]));
  return { root: bones[0], bones, skeleton: new THREE.Skeleton(bones, inverse) };
}
