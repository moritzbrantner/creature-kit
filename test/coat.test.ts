import { expect, test } from "bun:test";
import { compose, type Parts } from "../src/compose.ts";
import { recipesOf } from "../src/creatures.ts";
import { body, skin } from "../src/flesh.ts";
import { straight } from "../src/gait.ts";
import { canvasCell, grow, type Growth, linksOf } from "../src/pattern.ts";
import { Walker } from "../src/pose.ts";
import { flesh } from "../src/quadruped.ts";
import { rigOf } from "../src/rig.ts";
import { stripeWay } from "../src/site.ts";
import { horse } from "../src/species/horse.ts";

const pieces = (index: Uint32Array, n: number) => { const up = Int32Array.from({ length: n }, (_, i) => i), find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let t = 0; t < index.length; t += 3) { up[find(index[t])] = find(index[t + 1]); up[find(index[t + 1])] = find(index[t + 2]); } const count = new Map<number, number>(); for (const i of index) count.set(find(i), (count.get(find(i)) ?? 0) + 1); return [...count.values()].sort((a, b) => b - a); };
const shape = body(flesh(horse), { floor: 0 });
for (const growth of [{ kind: "net", scale: 0.15, seed: 4 }, { kind: "stripes", scale: 0.14, seed: 4, along: stripeWay(horse) }, { kind: "spots", scale: 0.15, seed: 4 }] as Growth[]) test(`${growth.kind} grow on the skin, repeat for their seed, and keep their distance`, () => {
  const s = skin(shape, canvasCell(growth)), links = linksOf(s), a = grow(s, growth, links), b = grow(s, growth, links); expect(a).toEqual(b);
  const other = grow(s, { ...growth, seed: 5 }, links); let off = 0; a.forEach((v, i) => { off += Math.abs(v - other[i]); }); expect(off / a.length).toBeGreaterThan(0.08);
  // Marks and gaps both take their part of the skin, and no step between neighbours is as hard as a seam would be.
  const share = a.filter((v) => v > 0.5).length / a.length; expect(share).toBeGreaterThan(0.08); expect(share).toBeLessThan(0.85);
  let hard = 0, all = 0; for (let i = 0; i < a.length; i++) for (let e = links.start[i]; e < links.start[i + 1]; e++) { all++; if (Math.abs(a[i] - a[links.to[e]]) > 0.7) hard++; } expect(hard / all).toBeLessThan(0.01);
  if (process.env.SHOW) console.log(growth.kind, share.toFixed(2), (hard / all).toFixed(4));
}, 60_000);

const mixes: Record<string, Parts> = { ...recipesOf, "bull with an eagle's head": { body: "cattle", head: "eagle", wings: "feather", horns: "long", tail: "brush" }, "wolf with antlers": { body: "wolf", head: "wolf", horns: "antlers", ridge: "plates", tail: "spade" }, "deer with a dragon's head": { body: "stag", head: "dragon", horns: "ram", wings: "web", forelegs: "talons", tail: "whip" }, "horse with a wolf's head": { body: "horse", head: "wolf", forelegs: "lion", neck: 0.8 } };
for (const [name, parts] of Object.entries(mixes)) test(`${name}: one skin, and it walks at once`, () => {
  const plan = compose(parts), H = plan.hind.top.y, s = skin(body(flesh(plan), { floor: 0 }), H * 0.014), [most, next = 0] = pieces(s.index, s.position.length / 3);
  // The skin is one piece. A crumb of a few triangles may be cut off at a tip.
  expect(next / most).toBeLessThan(0.002);
  const walker = new Walker(rigOf(plan)), track = straight(walker.hip, 1.6), ground = (x: number, z: number) => 0.08 * Math.sin(x * 2) + 0.1 * Math.sin(z * 1.3);
  for (let t = 0; t < 4; t += 0.05) { const p = walker.pose(track, t, { ground }); for (const q of p.turns) expect(Number.isFinite(q.x + q.y + q.z + q.w)).toBe(true); expect(p.root.y).toBeGreaterThan(-0.5 * H); }
}, 60_000);
