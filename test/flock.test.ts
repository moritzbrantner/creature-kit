import { expect, test } from "bun:test";
import { flock, type FlockOptions } from "../src/flock.ts";
import type { Vec } from "../src/flesh.ts";
const options = (seed: number): FlockOptions => ({ count: 40, seed, seconds: 50, perches: Array.from({ length: 40 }, (_, i) => ({ at: [(i % 10) * 0.9 - 4, 5 + Math.floor(i / 10) * 0.8, 6 + (i % 3) * 0.7] as Vec, heading: i })), air: { at: [0, 13, 0], radius: 14 }, calls: [{ at: 4, do: "rise", from: [0, 0, 0] }, { at: 26, do: "roost" }] });
const flocks = [1, 2, 3].map((s) => flock(options(s)));
test("the same seed flies the same way", () => { const again = flock(options(1)); for (const t of [2, 14.33, 40]) for (let i = 0; i < 40; i++) expect(again.bird(i, t)).toEqual(flocks[0].bird(i, t)); });
test("they sit, all rise, stay together without touching, and every bird comes back to its perch", () => {
  flocks.forEach((f, s) => {
    const o = options(s + 1); let least = Infinity, wide = 0, fast = 0, low = Infinity;
    for (let i = 0; i < 40; i++) { expect(f.bird(i, 3.5).at.map((v) => +v.toFixed(3))).toEqual(o.perches[i].at.map((v) => +v.toFixed(3))); expect(f.bird(i, 49).at.map((v) => +v.toFixed(3))).toEqual(o.perches[i].at.map((v) => +v.toFixed(3))); expect(f.bird(i, 49).air).toBeLessThan(0.02); }
    for (let t = 9; t < 26; t += 0.1) { const p = Array.from({ length: 40 }, (_, i) => f.bird(i, t)); p.forEach((a, i) => { wide = Math.max(wide, Math.hypot(a.at[0], a.at[2])); low = Math.min(low, a.at[1]); const q = f.bird(i, t + 0.1); fast = Math.max(fast, Math.hypot(...a.at.map((v, x) => q.at[x] - v)) / 0.1); p.forEach((b, j) => { if (j > i) least = Math.min(least, Math.hypot(...a.at.map((v, x) => b.at[x] - v))); }); expect(a.air).toBeGreaterThan(0.95); }); }
    if (process.env.SHOW) console.log("nearest", least.toFixed(2), "widest", wide.toFixed(1), "lowest", low.toFixed(1), "fastest", fast.toFixed(1));
    expect(least).toBeGreaterThan(0.35); expect(wide).toBeLessThan(36); expect(low).toBeGreaterThan(4); expect(fast).toBeLessThan(12);
  });
});
test("no bird jumps, on the wing or while it lands", () => { for (const f of flocks) for (let i = 0; i < 40; i++) for (let t = 0; t < 48; t += 0.05) { const a = f.bird(i, t), b = f.bird(i, t + 0.05); expect(Math.hypot(...a.at.map((v, x) => b.at[x] - v))).toBeLessThan(0.75); } });
