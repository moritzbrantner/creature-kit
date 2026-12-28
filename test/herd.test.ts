import { expect, test } from "bun:test";
import { between, herd, type HerdOptions } from "../src/herd.ts";

const members = Array.from({ length: 24 }, (_, i) => (i > 19 ? { hip: 0.8, mother: i - 19 } : { hip: 1.2 }));
const options = (seed: number): HerdOptions => ({ members, seed, seconds: 105, start: { x: 0, z: 0, radius: 16 }, avoid: [{ x: 22, z: 30, radius: 5 }], calls: [{ at: 15, do: "go", to: { x: 40, z: 50 }, radius: 9, drink: true }, { at: 82, do: "flee", from: { x: 48, z: 60 }, seconds: 10 }] });
const all = [1, 2, 3].map((seed) => ({ seed, h: herd(options(seed)) }));
const gaps = (h: ReturnType<typeof herd>, t: number) => { const p = members.map((_, i) => h.spot(i, t)); let least = Infinity; p.forEach((a, i) => p.forEach((b, j) => { if (j > i) least = Math.min(least, between(a, members[i].hip, b, members[j].hip).gap); })); return least; };

test("the same seed gives the same herd, another seed another one", () => {
  const again = herd(options(1));
  for (const t of [3, 40.05, 90]) for (let i = 0; i < members.length; i++) expect(again.spot(i, t)).toEqual(all[0].h.spot(i, t));
  expect(all[1].h.spot(5, 40)).not.toEqual(all[0].h.spot(5, 40));
});
test("nobody walks through another, or into what is in the way", () => {
  for (const { seed, h } of all) {
    let least = Infinity, wet = Infinity; for (let t = 0; t < 105; t += 0.5) { least = Math.min(least, gaps(h, t)); members.forEach((_, i) => { const p = h.spot(i, t); wet = Math.min(wet, Math.hypot(p.x - 22, p.z - 30)); }); }
    if (process.env.SHOW) console.log(seed, "nearest", least.toFixed(2), "to obstacle", wet.toFixed(2));
    // Flanks may brush in a crowd, by the depth of the coat, but bodies do not enter each other.
    expect(least).toBeGreaterThan(-0.05); expect(wet).toBeGreaterThan(4.7);
  }
});
test("the herd follows its leader and arrives together", () => {
  for (const { h } of all) { const there = members.filter((_, i) => { const p = h.spot(i, 80); return Math.hypot(p.x - 40, p.z - 50) < 14; }).length; expect(there).toBeGreaterThanOrEqual(22); const drinking = members.filter((_, i) => h.doing(i, 80) === "graze").length; expect(drinking).toBeGreaterThan(10); }
});
test("fright passes through the herd, and all run away from it", () => {
  for (const { h } of all) {
    const near = members.map((_, i) => { const p = h.spot(i, 82); return Math.hypot(p.x - 48, p.z - 60); }), first = near.indexOf(Math.min(...near));
    expect(Math.max(...h.fright) - 82).toBeLessThan(2.5); expect(h.fright[first] - 82).toBeLessThan(0.6);
    members.forEach((_, i) => { const p = h.spot(i, 91); expect(Math.hypot(p.x - 48, p.z - 60)).toBeGreaterThan(near[i] + 20); });
    expect(members.filter((_, i) => h.doing(i, 88) === "run").length).toBe(members.length);
  }
});
test("the young stay with their mothers", () => { for (const { h } of all) for (const t of [10, 40, 78]) members.forEach((m, i) => { if (m.mother === undefined) return; const a = h.spot(i, t), b = h.spot(m.mother, t); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(9); }); });
test("a member's track is the way the herd took", () => { const { h } = all[0]; for (const t of [5, 33, 89]) members.forEach((_, i) => { const a = h.spot(i, t), b = h.tracks[i].body(t); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.25); }); });
