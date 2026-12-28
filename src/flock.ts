// Flocks: birds that sit, rise together, turn as one and come back to their perches. Like a herd, a flock is worked out once
// from its seed and then read at any time.
import { clamp, hash, step } from "./noise.ts";
import type { Wingbeat } from "./bird.ts";
import type { Vec } from "./flesh.ts";

export type FlockOptions = {
  count: number; seed: number; seconds: number; /** One place to sit for each bird, and the way it looks. */ perches: { at: Vec; heading: number }[]; speed?: number;
  /** Middle of the air they circle in, and how wide. */ air: { at: Vec; radius: number };
  calls: ({ at: number; do: "rise"; from?: Vec } | { at: number; do: "roost" })[]; rate?: number;
};
export type Flown = { at: Vec; heading: number; climb: number; bank: number; air: number; effort: number; beats: number };
export type Flock = { count: number; bird(i: number, time: number): Flown; beat(i: number, time: number): Wingbeat; rate: number };
type Bird = { p: Vec; v: Vec; state: "sit" | "fly" | "land"; since: number; from?: Vec; push?: Vec; last?: number };

export function flock(o: FlockOptions): Flock {
  const { count: n, seed, seconds, perches, air, calls, speed = 9, rate = 20 } = o, dt = 1 / rate, rows = Math.ceil(seconds * rate) + 2, W = 10, table = new Float32Array(rows * n * W), luck = (i: number, k: number, a = 0) => hash(i, k, a, seed);
  if (perches.length < n) throw new Error(`${n} birds need as many perches, not ${perches.length}`);
  const list: Bird[] = Array.from({ length: n }, (_, i) => ({ p: [...perches[i].at], v: [0, 0, 0], state: "sit", since: 0 })), heading = perches.slice(0, n).map((p) => p.heading), bank = new Float32Array(n), beats = Float64Array.from({ length: n }, (_, i) => luck(i, 1)), effort = new Float32Array(n), up = new Float32Array(n), go = new Float64Array(n).fill(Infinity), home = new Float64Array(n).fill(Infinity);
  for (let row = 0; row < rows; row++) {
    const t = row * dt;
    for (const c of calls) if (c.at <= t && c.at > t - dt) for (let i = 0; i < n; i++) {
      // Fear spreads from bird to bird. Coming home, each takes its own time.
      if (c.do === "rise") { const f = c.from ?? air.at, d = Math.hypot(list[i].p[0] - f[0], list[i].p[2] - f[2]); go[i] = c.at + d * 0.03 + luck(i, 2, Math.round(c.at)) * 0.6; home[i] = Infinity; } else { home[i] = c.at + 0.5 + luck(i, 3, Math.round(c.at)) * 6; go[i] = Infinity; }
    }
    const before = list.map((b) => ({ p: [...b.p] as Vec, v: [...b.v] as Vec, state: b.state }));
    list.forEach((b, i) => {
      const a = perches[i].at;
      if (b.state === "sit" && t >= go[i]) { b.state = "fly"; b.since = t; go[i] = Infinity; const w = luck(i, 4, row) * 6.28; b.v = [Math.sin(w) * 1.2, 3.4, Math.cos(w) * 1.2]; }
      if (b.state === "fly") {
        const age = t - b.since, me = before[i]; let f: Vec = [0, 0, 0];
        // Round the middle, which itself wanders, at a height of its own.
        const mid: Vec = [air.at[0] + Math.sin(t * 0.21 + seed) * air.radius * 0.35, air.at[1] + Math.sin(t * 0.33) * 1.6 + (luck(i, 5) - 0.5) * 3, air.at[2] + Math.cos(t * 0.17 + seed) * air.radius * 0.35];
        const dx = mid[0] - me.p[0], dz = mid[2] - me.p[2], d = Math.hypot(dx, dz) || 1, spin = seed % 2 ? 1 : -1, pull = (d - air.radius) * 0.55;
        f = [(dx / d) * pull + (dz / d) * 4.2 * spin, (mid[1] - me.p[1]) * 0.9, (dz / d) * pull - (dx / d) * 4.2 * spin];
        let k = 0; const c: Vec = [0, 0, 0], h: Vec = [0, 0, 0];
        before.forEach((q, j) => { if (j === i || q.state === "sit") return; const e: Vec = [q.p[0] - me.p[0], q.p[1] - me.p[1], q.p[2] - me.p[2]], r = Math.hypot(...e) || 0.01; if (r > 7) return; k++; for (let x = 0; x < 3; x++) { c[x] += e[x]; h[x] += q.v[x]; if (r < 1.9) f[x] -= (e[x] / r) * (1.9 - r) * 15; } });
        if (k) for (let x = 0; x < 3; x++) f[x] += (c[x] / k) * 0.35 + (h[x] / k - me.v[x]) * 0.85;
        // Above the trees and the ground
        f[1] += Math.max(0, air.at[1] * 0.45 - me.p[1]) * 3;
        if (t >= home[i] && age > 2) { const e = [a[0] - me.p[0], a[1] + 1.8 - me.p[1], a[2] - me.p[2]], r = Math.hypot(...e); f = f.map((v, x) => v * 0.35 + (e[x] / r) * 13) as Vec; if (Math.hypot(e[0], e[2]) < 8.5 && me.p[1] < a[1] + 7) { b.state = "land"; b.since = t; b.from = [...me.p]; b.push = [...me.v]; b.last = clamp(r / (speed * 0.42), 1.3, 3.2); home[i] = Infinity; } }
        const power = Math.hypot(...f), most = age < 1.2 ? 22 : 15; if (power > most) f = f.map((v) => (v * most) / power) as Vec;
        for (let x = 0; x < 3; x++) b.v[x] += f[x] * dt;
        const now = Math.hypot(...b.v), want = speed * (0.55 + 0.45 * step(0, 1.6, age)) * (0.94 + 0.12 * luck(i, 6)), k2 = 1 + (want / now - 1) * Math.min(1, dt * 3); b.v = b.v.map((v) => v * k2) as Vec; b.v[1] = clamp(b.v[1], -4.5, 5);
        b.p = b.p.map((v, x) => v + b.v[x] * dt) as Vec;
        effort[i] += (clamp(0.35 + b.v[1] * 0.22 + (age < 2 ? 0.7 : 0) + (Math.sin(t * 0.9 + i * 2.1) > 0.55 ? -0.7 : 0.15), 0, 1) - effort[i]) * dt * 3; up[i] += (1 - up[i]) * Math.min(1, dt * 7);
        const c2 = Math.atan2(b.v[0], b.v[2]), off = Math.atan2(Math.sin(c2 - heading[i]), Math.cos(c2 - heading[i])), turn = clamp(off * 9, -5, 5); heading[i] += turn * dt; bank[i] += (clamp(turn * now * 0.075, -1, 1) - bank[i]) * dt * 4;
      } else if (b.state === "land") {
        // The last way is one bow that ends on the perch without speed.
        const T = b.last!, u = clamp((t + dt - b.since) / T), u2 = u * u, u3 = u2 * u, at = b.from!, m = b.push!, lift = Math.sin(Math.PI * u) * 0.35;
        const p = [0, 1, 2].map((x) => (2 * u3 - 3 * u2 + 1) * at[x] + (u3 - 2 * u2 + u) * m[x] * T + (-2 * u3 + 3 * u2) * a[x] + (u3 - u2) * (x === 1 ? -0.6 : 0) * T + (x === 1 ? lift * (1 - u) : 0)) as Vec; b.v = [0, 1, 2].map((x) => (p[x] - b.p[x]) / dt) as Vec; b.p = p;
        const c2 = u < 0.75 ? Math.atan2(b.v[0], b.v[2]) : perches[i].heading, off = Math.atan2(Math.sin(c2 - heading[i]), Math.cos(c2 - heading[i])); heading[i] += clamp(off * 7, -5, 5) * dt; bank[i] *= 1 - dt * 3; effort[i] += (step(0.35, 0.8, u) - effort[i]) * dt * 6; if (u > 0.86) up[i] -= up[i] * dt * 8;
        if (u >= 1) { b.state = "sit"; b.v = [0, 0, 0]; b.p = [...a]; }
      } else { up[i] -= up[i] * Math.min(1, dt * 6); effort[i] -= effort[i] * dt * 5; bank[i] -= bank[i] * dt * 5; const off = Math.atan2(Math.sin(perches[i].heading - heading[i]), Math.cos(perches[i].heading - heading[i])); heading[i] += clamp(off * 4, -4, 4) * dt; }
      beats[i] += (4.4 + 1.4 * effort[i]) * dt * (b.state === "sit" ? 0 : 1);
      const flat = Math.hypot(b.v[0], b.v[2]); table.set([b.p[0], b.p[1], b.p[2], heading[i], b.state === "sit" ? 0 : Math.atan2(b.v[1], Math.max(2, flat)) * 0.8, bank[i], up[i], effort[i], beats[i], 0], (row * n + i) * W);
    });
  }
  const bird = (i: number, time: number): Flown => { const x = clamp(time * rate, 0, rows - 1.001), r = Math.floor(x), f = x - r, a = (r * n + i) * W, b = a + n * W, g = (c: number) => table[a + c] + (table[b + c] - table[a + c]) * f; return { at: [g(0), g(1), g(2)], heading: g(3), climb: g(4), bank: g(5), air: g(6), effort: g(7), beats: g(8) }; };
  return {
    count: n, bird, rate,
    beat(i, t) { const q = bird(i, t), k = Math.floor(t / 2.2 + luck(i, 7) * 9), f = step(0, 0.16, (t / 2.2 + luck(i, 7) * 9) % 1), look = (a: number) => (luck(i, 8, a) - 0.5) * 130; return { air: q.air, beats: q.beats, effort: q.effort, climb: q.climb, bank: q.bank, look: (1 - q.air) * (look(k - 1) + (look(k) - look(k - 1)) * f) }; },
  };
}
