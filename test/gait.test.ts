import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import { cruise, dutyFactor, froude, type GaitName, gaitName, mixAt, straight, strideLength, Track } from "../src/gait.ts";
import { flat, type Ground, type Pose, Walker } from "../src/pose.ts";
import type { Plan } from "../src/quadruped.ts";
import { boneOf, legs, type Leg, rigOf } from "../src/rig.ts";
import { cattle } from "../src/species/cattle.ts";
import { deer } from "../src/species/deer.ts";
import { horse } from "../src/species/horse.ts";
import { wolf } from "../src/species/wolf.ts";

const animals: Record<string, Plan> = { horse, deer, wolf, cattle }, names: GaitName[] = ["walk", "trot", "canter", "gallop"];
/** The tip of a foot as the posed bones put it, not as the plan promised it. */
function toe(walker: Walker, pose: Pose, leg: Leg) {
  const { rig } = walker, end = leg.slice(0, 4) as "fore" | "hind", side = leg.slice(4) as "L" | "R", at = (i: number) => new THREE.Vector3(...rig.bones[i].at);
  const i = rig.index[boneOf(end, "foot", side)], chain: number[] = [];
  for (let b = i; b >= 0; b = rig.bones[b].parent) chain.unshift(b);
  const q = new THREE.Quaternion(), p = new THREE.Vector3();
  chain.forEach((b, n) => { if (b === 0) p.copy(pose.root); else if (rig.bones[b].name === "loin") p.add(pose.waist.clone().applyQuaternion(q)); else p.add(at(b).sub(at(chain[n - 1])).applyQuaternion(q)); q.multiply(pose.turns[b]); });
  const plan = rig.plan[end], size = rig.plan.foot[end], front = rig.plan.foot.kind === "hoof" ? 0.56 : 0.5;
  return p.add(new THREE.Vector3(0, -plan.foot.y, size[1] * front).applyQuaternion(q));
}
const hills: Ground = (x, z) => 0.09 * Math.sin(x * 1.3 + 0.4) + 0.12 * Math.sin(z * 0.9) + 0.03 * Math.sin(z * 3.1 + x * 2);

/** How far each foot moves on the ground while it carries weight, and how far it is from the ground. */
function slide(walker: Walker, track: Track, ground: Ground, from: number, until: number) {
  let slip = 0, off = 0, count = 0; const held = new Map<Leg, { on: number; at: THREE.Vector3 }>();
  for (let t = from; t < until; t += 1 / 50) {
    const pose = walker.pose(track, t, { ground });
    for (const leg of legs) {
      const f = track.foot(leg, t);
      if (!f.planted) { held.delete(leg); continue; }
      const at = toe(walker, pose, leg), h = held.get(leg);
      count++; off = Math.max(off, Math.abs(at.y - ground(at.x, at.z)));
      if (h?.on === f.now.on) slip = Math.max(slip, Math.hypot(at.x - h.at.x, at.z - h.at.z)); else held.set(leg, { on: f.now.on, at });
    }
  }
  return { slip, off, count };
}

for (const [name, plan] of Object.entries(animals)) describe(name, () => {
  const walker = new Walker(rigOf(plan)), hip = walker.hip;
  // Two thousandths of the leg are two millimetres for a horse.
  for (const gait of names) test(`${gait}: feet stay where they come down, also on hills`, () => {
    const track = straight(hip, cruise(gait, hip), 5), level = slide(walker, track, flat, 0.5, 2.5), rough = slide(walker, track, hills, 0.5, 2.5);
    if (process.env.SHOW) console.log(name, gait, "slip mm", (level.slip * 1000).toFixed(1), (rough.slip * 1000).toFixed(1), "off mm", (level.off * 1000).toFixed(1), (rough.off * 1000).toFixed(1));
    expect(level.count).toBeGreaterThan(40);
    expect(level.slip).toBeLessThan(0.002 * hip); expect(level.off).toBeLessThan(0.002 * hip);
    expect(rough.slip).toBeLessThan(0.002 * hip); expect(rough.off).toBeLessThan(0.002 * hip);
  });
  test("feet hold in a turn and while the gait changes", () => {
    const r = 8 * hip, ring = new Track((d) => ({ x: r * (1 - Math.cos(d / r)), z: r * Math.sin(d / r), heading: d / r }), (t) => Math.max(0, Math.min(cruise("canter", hip), t * 0.9)), 8, { hip, from: -1 }), got = slide(walker, ring, flat, 0, 7);
    if (process.env.SHOW) console.log(name, "turn slip mm", (got.slip * 1000).toFixed(1), "off", (got.off * 1000).toFixed(1));
    expect(got.slip).toBeLessThan(0.02 * hip); expect(got.off).toBeLessThan(0.02 * hip);
  });
  test("no bone jumps: a moment that is ten times shorter moves every bone that much less", () => {
    const track = new Track((d) => ({ x: 0, z: d, heading: 0 }), (t) => Math.max(0, Math.min(cruise("gallop", hip), (t - 0.5) * 1.6)), 9, { hip });
    const fastest = (step: number) => { let most = 0, where = "", before: Pose | undefined; for (let t = 0.8; t < 7.5; t += step) { const pose = walker.pose(track, t); if (before) pose.turns.forEach((q, i) => { const a = q.angleTo(before!.turns[i]); if (a > most) { most = a; where = `${walker.rig.bones[i].name} at ${t.toFixed(2)}`; } }); before = pose; } return { degrees: (most * 180) / Math.PI, where }; };
    const slow = fastest(1 / 60), quick = fastest(1 / 600);
    if (process.env.SHOW) console.log(name, "fastest turn", slow, quick);
    expect(slow.degrees).toBeLessThan(42); expect(quick.degrees).toBeLessThan(9);
  });
  test("the same moment gives the same pose, in any order", () => {
    const track = straight(hip, 1.4, 5), a = walker.pose(track, 2.2, { ground: hills }); walker.pose(track, 0.4); const b = walker.pose(track, 2.2, { ground: hills });
    expect(b.turns.map((q) => q.toArray())).toEqual(a.turns.map((q) => q.toArray()));
  });
});

test("support by gait: a walk keeps two to three feet down, a trot pairs them crosswise, a gallop leaves the ground", () => {
  const hip = horse.hind.top.y, feet = (gait: GaitName) => { const track = straight(hip, cruise(gait, hip), 6), out: string[] = []; for (let t = 1; t < 5; t += 0.01) out.push(legs.filter((l) => track.foot(l, t).planted).join("+")); return out; };
  const count = (s: string) => (s ? s.split("+").length : 0), walk = feet("walk"), trot = feet("trot"), gallop = feet("gallop");
  expect(Math.min(...walk.map(count))).toBeGreaterThanOrEqual(2); expect(Math.max(...walk.map(count))).toBeLessThanOrEqual(3);
  const pairs = trot.filter((s) => count(s) === 2);
  expect(pairs.filter((s) => s === "hindL+foreR" || s === "foreL+hindR").length / pairs.length).toBeGreaterThan(0.9);
  expect(gallop.filter((s) => count(s) === 0).length / gallop.length).toBeGreaterThan(0.1);
});
test("gaits follow from size and speed: small animals change to a trot at a lower speed, at the same Froude number", () => {
  const change = (hip: number) => { for (let v = 0; v < 12; v += 0.01) if (gaitName(v, hip) === "trot") return v; return 0; }, w = wolf.hind.top.y, h = horse.hind.top.y;
  expect(change(w)).toBeLessThan(change(h)); expect(froude(change(w), w)).toBeCloseTo(froude(change(h), h), 1);
  // Alexander and Jayes: a horse walks with strides of about 1.6 to 2 m, gallops with 5 to 7 m, and a foot is down for less than a quarter of it.
  expect(strideLength(1.6, h)).toBeWithin(1.5, 2.2); expect(strideLength(cruise("gallop", h), h)).toBeWithin(5, 7.5); expect(dutyFactor(cruise("gallop", h), h)).toBeLessThan(0.25);
  for (let v = 0; v < 15; v += 0.05) expect(Object.values(mixAt(v, h)).reduce((a, b) => a + b)).toBeCloseTo(1, 6);
});
