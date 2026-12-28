// An eye: a ball under the lids, with an iris that faces out.
import type { Surface, Vec } from "./flesh.ts";
import { cross, unit } from "./flesh.ts";
import { ink } from "./coat.ts";
import { clamp, noise, step } from "./noise.ts";
import { headFrame, type Plan } from "./quadruped.ts";

export function eyes(plan: Plan, rings = 9, around = 20): Surface & { uv: Float32Array } {
  const f = headFrame(plan.head), { eye, length } = plan.head, a = (eye.forward * Math.PI) / 180, r = eye.size * length * 0.985, position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  for (const m of [1, -1]) {
    const c = f.at(eye.s, eye.up, eye.side), w = unit(f.way(Math.sin(a), 0.06, Math.cos(a))), out: Vec = [w[0] * m, w[1], w[2]], at: Vec = [c[0] * m, c[1], c[2]];
    const far = unit(cross(f.way(0.15, 1, 0), out)), up = cross(out, far), base = position.length / 3;
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= around; j++) {
      const t = (i / rings) * 1.75, b = (j / around) * Math.PI * 2, s = Math.sin(t), n: Vec = [0, 1, 2].map((k) => out[k] * Math.cos(t) + s * (far[k] * Math.cos(b) + up[k] * Math.sin(b))) as Vec;
      // The cornea stands a little proud of the ball.
      const bulge = 1 + 0.05 * step(0.75, 0.1, t);
      position.push(at[0] + n[0] * r * bulge, at[1] + n[1] * r * bulge, at[2] + n[2] * r * bulge); normal.push(...n);
      uv.push(0.5 + (t / 1.75) * 0.5 * Math.cos(b), 0.5 - (t / 1.75) * 0.5 * Math.sin(b));
      if (i < rings && j < around) { const q = base + i * (around + 1) + j; index.push(q, q + around + 1, q + 1, q + 1, q + around + 1, q + around + 2); }
    }
  }
  return { position: Float32Array.from(position), normal: Float32Array.from(normal), uv: Float32Array.from(uv), index: Uint32Array.from(index) };
}
/** Colour of the eye as linear RGB rows. Grazers have a wide lying pupil, hunters a round one. */
export function iris(colour: string, pupil: "round" | "lying", size = 128): Float32Array {
  const out = new Float32Array(size * size * 3), main = ink(colour), rim = main.map((c) => c * 0.18);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size * 2 - 1, v = 1 - (y + 0.5) / size * 2, r = Math.hypot(u, v), b = Math.atan2(v, u), edge = 0.46, fibre = 0.75 + 0.5 * noise(b * 9 + Math.sin(r * 9), r * 5, 1.5, 4) + 0.3 * noise(b * 30, r * 3, 2, 9);
    const hole = pupil === "round" ? r / 0.17 : (Math.abs(u) / 0.27) ** 2.6 + (Math.abs(v) / 0.13) ** 2.6;
    for (let c = 0; c < 3; c++) {
      let k = main[c] * fibre * (1.25 - 0.9 * step(0.2, edge, r));
      k += (rim[c] - k) * step(edge * 0.86, edge * 1.02, r);
      const white = [0.12, 0.085, 0.07][c]; k += (white - k) * step(edge * 1.05, edge * 1.35, r) * 0.7;
      k *= pupil === "round" ? step(0.85, 1.12, hole) : step(0.8, 1.2, hole);
      out[(y * size + x) * 3 + c] = clamp(k + 0.0015);
    }
  }
  return out;
}
