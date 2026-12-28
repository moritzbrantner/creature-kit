// Spots, stripes and nets grown on the skin itself. Two substances react and spread from point to point over the mesh
// (Gray and Scott), as Turing proposed for real coats. There is no texture plane, so there is no seam.
import type { Surface, Vec } from "./flesh.ts";
import { noise } from "./noise.ts";

export type Growth = {
  /** `spots` are islands, `stripes` long bands, `net` leaves light islands in a dark mesh (dapples, giraffe). */
  kind: "spots" | "stripes" | "net";
  /** Metres from one mark to the next. */
  scale: number;
  seed: number;
  /** For stripes: the way they run, at a point of the skin. */
  along?: (x: number, y: number, z: number) => Vec;
  steps?: number;
};
export const recipes: Record<Growth["kind"], readonly [number, number]> = { spots: [0.03, 0.062], stripes: [0.046, 0.0625], net: [0.039, 0.058] };
/** Edges of the mesh between neighbouring marks when the substances spread at full speed. */
const REACH = 11;

export type Links = { start: Uint32Array; to: Uint32Array; edge: number };
export function linksOf(surface: Surface): Links {
  const n = surface.position.length / 3, near: number[][] = Array.from({ length: n }, () => []), { index, position: p } = surface;
  let sum = 0, count = 0;
  for (let t = 0; t < index.length; t += 3) for (let c = 0; c < 3; c++) {
    const a = index[t + c], b = index[t + ((c + 1) % 3)];
    if (!near[a].includes(b)) near[a].push(b);
    if (!near[b].includes(a)) { near[b].push(a); sum += Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]); count++; }
  }
  const start = new Uint32Array(n + 1);
  near.forEach((l, i) => { start[i + 1] = start[i] + l.length; });
  const to = new Uint32Array(start[n]);
  near.forEach((l, i) => to.set(l, start[i]));
  return { start, to, edge: sum / Math.max(1, count) };
}

/** Size of the mesh's cells that a pattern of this scale wants. */
export const canvasCell = (growth: Growth) => growth.scale / (REACH * 0.8);

/** Grows a pattern and returns how strongly each point is marked, 0 to 1. */
export function grow(surface: Surface, growth: Growth, links = linksOf(surface)): Float32Array {
  const n = surface.position.length / 3, p = surface.position, { start, to, edge } = links, [feed, kill] = recipes[growth.kind];
  // Weights of the ways out of each point. They add up to one, so that nothing is lost.
  const weight = new Float32Array(to.length);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    const way = growth.along?.(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    for (let e = start[i]; e < start[i + 1]; e++) {
      const j = to[e], d: Vec = [p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1], p[j * 3 + 2] - p[i * 3 + 2]], l = Math.hypot(...d) || 1e-6;
      const c = way ? (d[0] * way[0] + d[1] * way[1] + d[2] * way[2]) / l : 0;
      sum += weight[e] = way ? 0.3 + 1.7 * c * c : 1;
    }
    for (let e = start[i]; e < start[i + 1]; e++) weight[e] /= sum;
  }
  // The substances spread slower on a coarse mesh and faster on a fine one, so that the marks keep their size.
  const spread = Math.min(1, (growth.scale / (REACH * edge)) ** 2), du = 0.95 * spread, dv = 0.475 * spread;
  let u = new Float32Array(n).fill(1), v = new Float32Array(n), u2 = new Float32Array(n), v2 = new Float32Array(n);
  // Stripes need one substance that runs along them and one that spreads evenly. If both ran, they would only be stretched.
  // An island must begin larger than it ends, or it dies.
  const f = (growth.kind === "spots" ? 1.15 : 2.6) / growth.scale;
  for (let i = 0; i < n; i++) if (noise(p[i * 3] * f, p[i * 3 + 1] * f, p[i * 3 + 2] * f, growth.seed) > (growth.kind === "spots" ? 0.24 : 0.18)) { v[i] = 0.5; u[i] = 0.4; }
  const steps = growth.steps ?? (growth.kind === "spots" ? 3600 : 2600);
  for (let turn = 0; turn < steps; turn++) {
    for (let i = 0; i < n; i++) {
      let a = 0, b = 0;
      for (let e = start[i], end = start[i + 1]; e < end; e++) { const j = to[e]; a += u[j]; b += v[j] * weight[e]; }
      a /= start[i + 1] - start[i];
      const r = u[i] * v[i] * v[i];
      u2[i] = u[i] + du * (a - u[i]) - r + feed * (1 - u[i]);
      v2[i] = v[i] + dv * (b - v[i]) + r - (feed + kill) * v[i];
    }
    [u, u2, v, v2] = [u2, u, v2, v];
  }
  const sorted = Float32Array.from(v).sort(), low = sorted[Math.floor(n * 0.03)], high = sorted[Math.floor(n * 0.97)], out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.min(1, Math.max(0, (v[i] - low) / (high - low || 1)));
  return out;
}

/** Finds values between the points of a surface: the mean of the nearest ones, near ones counting more. */
export class Nearby {
  private cells = new Map<number, number[]>(); private size: number;
  constructor(private readonly points: Float32Array, size: number) {
    this.size = size;
    for (let i = 0; i < points.length / 3; i++) { const k = this.key(Math.floor(points[i * 3] / size), Math.floor(points[i * 3 + 1] / size), Math.floor(points[i * 3 + 2] / size)), l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]); }
  }
  private key(i: number, j: number, k: number) { return (i + 2048) * 16777216 + (j + 2048) * 4096 + (k + 2048); }
  /** Up to `ids.length` nearest points with weights that add up to one. A normal keeps out points on the far side of a thin part. */
  find(x: number, y: number, z: number, ids: Int32Array, weights: Float32Array, normals?: Float32Array, nx = 0, ny = 0, nz = 0): number {
    const s = this.size, p = this.points, m = ids.length, i0 = Math.floor(x / s), j0 = Math.floor(y / s), k0 = Math.floor(z / s);
    let n = 0;
    for (let ring = 1; ring <= 3 && !n; ring++) for (let i = i0 - ring; i <= i0 + ring; i++) for (let j = j0 - ring; j <= j0 + ring; j++) for (let k = k0 - ring; k <= k0 + ring; k++) for (const q of this.cells.get(this.key(i, j, k)) ?? []) {
      if (normals && normals[q * 3] * nx + normals[q * 3 + 1] * ny + normals[q * 3 + 2] * nz < 0.2) continue;
      const d = (p[q * 3] - x) ** 2 + (p[q * 3 + 1] - y) ** 2 + (p[q * 3 + 2] - z) ** 2;
      if (n === m && d >= weights[m - 1]) continue;
      let at = n < m ? n++ : m - 1;
      while (at > 0 && weights[at - 1] > d) { weights[at] = weights[at - 1]; ids[at] = ids[at - 1]; at--; }
      weights[at] = d; ids[at] = q;
    }
    let sum = 0;
    for (let i = 0; i < n; i++) sum += weights[i] = 1 / (weights[i] + 1e-7);
    for (let i = 0; i < n; i++) weights[i] /= sum;
    return n;
  }
}
