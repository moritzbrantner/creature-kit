// bun scripts/sculpt.ts <species> [body|face|legs|all] [cell mm]   writes .kit/<species>-<view>.png
import { body, skin, type Vec } from "../src/flesh.ts";
import { flesh, headFrame, type Plan } from "../src/quadruped.ts";
import { clay, type Look } from "./clay.ts";
const [name = "horse", view = "all", mm = "9"] = process.argv.slice(2);
const file = ({ hind: "deer", zebra: "young", foal: "young", fawn: "young", calf: "young", griffin: "../creatures", dragon: "../creatures", pegasus: "../creatures" } as Record<string, string>)[name] ?? name, plan = (await import(`../src/species/${file}.ts`))[name] as Plan;
const t0 = performance.now(), solid = body(flesh(plan), { floor: 0 }), cell = Number(mm) / 1000, h = plan.head.length;
const { at } = headFrame(plan.head), c = at(0.5, -0.1, 0);
const surface = skin(solid, cell, view === "body" ? [] : [{ axis: 2, from: plan.head.poll.z - 0.05, to: 9, cell: h * 0.006 }, { axis: 1, from: at(1, -0.2, 0)[1], to: 9, cell: h * 0.0075 }, { axis: 0, from: -h * 0.2, to: h * 0.2, cell: h * 0.0065 }]);
console.log(`${surface.index.length / 3} triangles in ${Math.round(performance.now() - t0)} ms`);
const size = Math.max(solid.max[2] - solid.min[2], solid.max[1]) * 1.06, mid: Vec = [0, solid.max[1] / 2, (solid.min[2] + solid.max[2]) / 2];
const looks: Record<string, Look[]> = {
  body: [{ yaw: 90, pitch: 3, at: mid, span: size * 1.15 }, { yaw: 40, pitch: 10, at: mid, span: size * 1.1 }, { yaw: 0, pitch: 4, at: mid, span: size * 1.1 }, { yaw: 205, pitch: 10, at: mid, span: size * 1.1 }, { yaw: 90, pitch: 80, at: mid, span: size * 1.15 }, { yaw: 140, pitch: 8, at: mid, span: size * 1.1 }],
  face: [{ yaw: 90, pitch: 0, at: c, span: h * 1.7 }, { yaw: 45, pitch: 8, at: c, span: h * 1.7 }, { yaw: 0, pitch: 8, at: c, span: h * 1.7 }],
  legs: [{ yaw: 90, pitch: 3, at: [0, 0.3 * plan.fore.middle.y / 0.9, plan.fore.ankle.z], span: plan.fore.middle.y * 0.9 }, { yaw: 40, pitch: 8, at: [0, 0.3 * plan.fore.middle.y / 0.9, plan.fore.ankle.z], span: plan.fore.middle.y * 0.9 }, { yaw: 90, pitch: 3, at: [0, plan.hind.middle.y * 0.75, plan.hind.ankle.z], span: plan.hind.upper.y * 1.1 }],
};
const { ball } = { ball(at: Vec, r: number) { const p: number[] = [], i: number[] = []; for (let a = 0; a <= 16; a++) for (let b = 0; b <= 24; b++) { const u = a / 16 * Math.PI, v = b / 12 * Math.PI; p.push(Math.sin(u) * Math.cos(v), Math.cos(u), Math.sin(u) * Math.sin(v)); if (a < 16 && b < 24) { const q = a * 25 + b; i.push(q, q + 1, q + 25, q + 1, q + 26, q + 25); } } const normal = Float32Array.from(p); return { normal, position: normal.map((n, k) => n * r + at[k % 3]), index: Uint32Array.from(i) }; } };
const e = at(plan.head.eye.s, plan.head.eye.up, plan.head.eye.side), eyes = [1, -1].map((s) => ({ surface: ball([e[0] * s, e[1], e[2]], plan.head.eye.size * h), colour: [0.02, 0.012, 0.008] as Vec, gloss: 1 }));
for (const v of view === "all" ? ["body", "face", "legs"] : [view]) await Bun.write(`.kit/${name}-${v}.png`, clay([{ surface }, ...eyes], looks[v]));
console.log(Math.round(performance.now() - t0), "ms");
