// Bodies as signed distances: bones and muscles are tubes and lumps that melt into each other. One function then answers
// everything a body needs: where its skin is, which way it faces, how deep a fold lies and what is underneath.
// A body is given for its left half (x > 0) and mirrored, so that nothing has to be written twice.

export type Vec = [number, number, number];
/** A cross-section: half width to the side, and how far it reaches to the front or top and to the back or bottom. */
export type Station = { at: Vec; side: number; up: number; down: number };
type Common = {
  /** Which part of the coat, hoof or horn this is. */
  mark?: string;
  /** Width of the seam in which it melts into what came before. */
  k?: number;
  /** Take it away instead of adding it. */
  cut?: boolean;
  /** Bone that carries it. Tubes may name one for every station. */
  bone?: string | string[];
};
export type Tube = Common & { kind: "tube"; stations: Station[]; /** 2 is an ellipse, more is boxier. */ power?: number; /** All sections face this way: for a body whose depth changes faster than its middle line could turn. */ facing?: Vec; /** How far the rounded ends reach, in half widths: both, or first and last. */ cap?: number | [number, number] };
export type Lump = Common & { kind: "lump"; at: Vec; size: Vec; /** Direction of its long axis (its third size) and of its second. */ along?: Vec; up?: Vec };
export type Shape = Tube | Lump;

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: Vec): Vec => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export { cross, dot, sub };

/** Distance to an ellipse with half axes a and b, exact on its outline and close to it nearby. */
function ellipse(u: number, v: number, a: number, b: number) {
  const x = u / a, y = v / b, f = Math.sqrt(x * x + y * y);
  if (f < 1e-6) return -Math.min(a, b);
  const gx = x / a, gy = y / b;
  return (f * (f - 1)) / Math.sqrt(gx * gx + gy * gy);
}

export type Compiled = {
  shape: Shape; k: number; cut: boolean;
  distance(x: number, y: number, z: number): number;
  /** Where along a tube, as station number, the nearest point lies. */
  along(x: number, y: number, z: number): number;
  centre: Vec; radius: number;
};

const STEPS = 9;
function tube(shape: Tube): Compiled {
  const s = shape.stations, n = (s.length - 1) * STEPS, rows = new Float64Array((n + 1) * 15), power = shape.power ?? 2;
  const get = (i: number) => s[Math.min(s.length - 1, Math.max(0, i))];
  const spline = (i: number, t: number, f: (q: Station) => number) => {
    const b = f(get(i)), c = f(get(i + 1)), a = i > 0 ? f(get(i - 1)) : 2 * b - c, d = i + 2 < s.length ? f(get(i + 2)) : 2 * c - b;
    // Limited slopes: a thin joint between two muscles must not swing below its own width.
    const limit = (m: number, p: number, q: number) => (p * q <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), 2.2 * Math.min(Math.abs(p), Math.abs(q))));
    const m0 = limit((c - a) / 2, b - a, c - b), m1 = limit((d - b) / 2, c - b, d - c), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c + (t3 - t2) * m1;
  };
  for (let i = 0; i <= n; i++) {
    const k = Math.min(s.length - 2, Math.floor(i / STEPS)), t = i / STEPS - k;
    const row = [spline(k, t, (q) => q.at[0]), spline(k, t, (q) => q.at[1]), spline(k, t, (q) => q.at[2]), spline(k, t, (q) => q.side), spline(k, t, (q) => q.up), spline(k, t, (q) => q.down)];
    rows.set(row, i * 15);
  }
  let lx = 1e9, ly = 1e9, lz = 1e9, hx = -1e9, hy = -1e9, hz = -1e9;
  for (let i = 0; i <= n; i++) {
    // The direction is taken over a longer stretch, because sections that lean too fast would cross inside the body.
    const w = Math.min(STEPS - 2, Math.max(i, 1), Math.max(n - i, 1)), a = Math.max(0, i - w) * 15, b = Math.min(n, i + w) * 15, o = i * 15;
    const t = shape.facing ?? unit([rows[b] - rows[a], rows[b + 1] - rows[a + 1], rows[b + 2] - rows[a + 2]]);
    // The section's width points as far to the side of the animal as the tube allows.
    const side = unit([1 - t[0] * t[0], -t[0] * t[1], -t[0] * t[2]]), up = cross(t, side);
    rows.set([...side, ...up, ...t], o + 6);
    const r = Math.max(rows[o + 3], rows[o + 4], rows[o + 5]);
    lx = Math.min(lx, rows[o] - r); ly = Math.min(ly, rows[o + 1] - r); lz = Math.min(lz, rows[o + 2] - r);
    hx = Math.max(hx, rows[o] + r); hy = Math.max(hy, rows[o + 1] + r); hz = Math.max(hz, rows[o + 2] + r);
  }
  const caps = [shape.cap ?? 0.7].flat(), first = caps[0], last = caps.at(-1)!;
  let foundT = 0;
  const reach = shape.facing ? n : 4;
  // Which side of the plane across the tube at row i. Neighbouring planes lean, so the space between them is shared
  // out without a crease.
  const ahead = (i: number, x: number, y: number, z: number) => { const o = i * 15; return (x - rows[o]) * rows[o + 12] + (y - rows[o + 1]) * rows[o + 13] + (z - rows[o + 2]) * rows[o + 14]; };
  function distance(x: number, y: number, z: number) {
    let best = Infinity, near = 0;
    for (let i = 0; i <= n; i++) {
      const o = i * 15, dx = x - rows[o], dy = y - rows[o + 1], dz = z - rows[o + 2], d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; near = i; }
    }
    // Walk to the pair of planes that the point lies between, or past the end.
    let i = Math.min(near, n - 1), low = ahead(i, x, y, z), high = ahead(i + 1, x, y, z), t = 0, over = 0;
    for (let turn = 0; turn < reach && low < 0 && i > 0; turn++) { high = low; low = ahead(--i, x, y, z); }
    for (let turn = 0; turn < reach && high > 0 && low > 0 && i < n - 1; turn++) { low = high; high = ahead(++i + 1, x, y, z); }
    if (low < 0) { if (i === 0) over = low; } else if (high > 0) { t = 1; if (i === n - 1) over = high; } else t = low / (low - high || 1);
    const o = i * 15, mix = (c: number) => rows[o + c] * (1 - t) + rows[o + 15 + c] * t;
    const px = x - mix(0), py = y - mix(1), pz = z - mix(2);
    const u = Math.abs(px * mix(6) + py * mix(7) + pz * mix(8)), v = px * mix(9) + py * mix(10) + pz * mix(11);
    const a = mix(3), b = v > 0 ? mix(4) : mix(5);
    foundT = (i + t) / STEPS;
    if (over) {
      // Past the end the tube closes with a rounded cap.
      const c = Math.min(a, b) * (over < 0 ? first : last), w = Math.abs(over) / c, g = u / a, h = Math.abs(v) / b, f = (g ** power + h ** power + w ** power) ** (1 / power);
      return f < 1e-6 ? -c : (f - 1) / Math.hypot((g / f) ** (power - 1) / a, (h / f) ** (power - 1) / b, (w / f) ** (power - 1) / c);
    }
    if (power === 2) return ellipse(u, v, a, b);
    const g = u / a, h = Math.abs(v) / b, f = (g ** power + h ** power) ** (1 / power);
    if (f < 1e-6) return -Math.min(a, b);
    const gx = (g / f) ** (power - 1) / a, gy = (h / f) ** (power - 1) / b;
    return (f - 1) / Math.sqrt(gx * gx + gy * gy);
  }
  return {
    shape, k: shape.k ?? 0.02, cut: shape.cut ?? false, distance,
    along(x, y, z) { distance(x, y, z); return foundT; },
    centre: [(lx + hx) / 2, (ly + hy) / 2, (lz + hz) / 2], radius: Math.hypot(hx - lx, hy - ly, hz - lz) / 2,
  };
}

function lump(shape: Lump): Compiled {
  const w = unit(shape.along ?? [0, 0, 1]), want = shape.up ?? (Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]) as Vec;
  const u = unit(cross(want, w)), v = cross(w, u), [a, b, c] = shape.size, [ox, oy, oz] = shape.at;
  return {
    shape, k: shape.k ?? 0.02, cut: shape.cut ?? false, along: () => 0, centre: shape.at, radius: Math.max(a, b, c),
    distance(px, py, pz) {
      const x = px - ox, y = py - oy, z = pz - oz;
      const p = (x * u[0] + y * u[1] + z * u[2]) / a, q = (x * v[0] + y * v[1] + z * v[2]) / b, r = (x * w[0] + y * w[1] + z * w[2]) / c;
      const f = Math.sqrt(p * p + q * q + r * r);
      if (f < 1e-6) return -Math.min(a, b, c);
      return (f * (f - 1)) / Math.sqrt((p / a) ** 2 + (q / b) ** 2 + (r / c) ** 2);
    },
  };
}

export type Body = {
  shapes: Compiled[];
  distance(x: number, y: number, z: number): number;
  /** The same with only the shapes that matter inside a ball. */
  near(centre: Vec, radius: number): (x: number, y: number, z: number) => number;
  min: Vec; max: Vec;
};

const melt = (d: number, e: number, k: number) => { const h = Math.max(k - Math.abs(d - e), 0) / k; return Math.min(d, e) - h * h * k * 0.25; };
const carve = (d: number, e: number, k: number) => -melt(-d, e, k);

/** `floor` cuts the body flat at the ground, for the soles. `extra` changes the distance last, for wear and carving. */
export function body(shapes: Shape[], options: { floor?: number; extra?: (d: number, x: number, y: number, z: number) => number } = {}): Body {
  const list = shapes.map((s) => (s.kind === "tube" ? tube(s) : lump(s)));
  const evaluate = (own: Compiled[]) => (px: number, y: number, z: number) => {
    const x = Math.abs(px);
    let d = 1e3;
    for (const c of own) d = c.cut ? carve(d, c.distance(x, y, z), c.k) : d === 1e3 ? c.distance(x, y, z) : melt(d, c.distance(x, y, z), c.k);
    if (options.floor !== undefined) d = Math.max(d, options.floor - y);
    return options.extra ? options.extra(d, px, y, z) : d;
  };
  const min: Vec = [1e9, 1e9, 1e9], max: Vec = [-1e9, -1e9, -1e9];
  for (const c of list) if (!c.cut) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], c.centre[i] - c.radius); max[i] = Math.max(max[i], c.centre[i] + c.radius); }
  max[0] = Math.max(max[0], -min[0]); min[0] = -max[0];
  return {
    shapes: list, distance: evaluate(list), min, max,
    near(centre, radius) {
      const x = Math.abs(centre[0]), at = list.map((c) => c.distance(x, centre[1], centre[2]));
      let least = Infinity;
      list.forEach((c, i) => { if (!c.cut) least = Math.min(least, at[i]); });
      return evaluate(list.filter((c, i) => at[i] < (c.cut ? 0 : Math.max(0, least)) + 3 * radius + 2 * c.k + 0.01));
    },
  };
}

export function gradient(f: (x: number, y: number, z: number) => number, x: number, y: number, z: number, e: number): Vec {
  return [(f(x + e, y, z) - f(x - e, y, z)) / (2 * e), (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), (f(x, y, z + e) - f(x, y, z - e)) / (2 * e)];
}

export type Surface = { position: Float32Array; normal: Float32Array; index: Uint32Array };
/** Ranges in which the grid is finer than elsewhere: a face needs more points than a flank. */
export type Finer = { axis: 0 | 1 | 2; from: number; to: number; cell: number };

/** Numbers for a grid of which only the cells near the skin are ever touched: memory comes in pages of 64. */
class Sparse<T extends Float32Array | Int32Array> {
  private pages: Int32Array; private data: T; private used = 0;
  constructor(count: number, private kind: new (n: number) => T, private empty: number) { this.pages = new Int32Array((count >> 6) + 1).fill(-1); this.data = new kind(1 << 20); this.data.fill(empty); }
  get(i: number) { const p = this.pages[i >> 6]; return p < 0 ? this.empty : this.data[p + (i & 63)]; }
  set(i: number, v: number) {
    let p = this.pages[i >> 6];
    if (p < 0) { p = this.pages[i >> 6] = this.used; this.used += 64; if (this.used > this.data.length) { const more = new this.kind(this.data.length * 2); more.fill(this.empty); more.set(this.data as never); this.data = more; } }
    this.data[p + (i & 63)] = v;
  }
}

/** The skin of a body as triangles, by surface nets on a grid whose lines may lie closer in some ranges. */
export function skin(flesh: Body, cell: number, finer: Finer[] = []): Surface {
  const lines = [0, 1, 2].map((axis) => {
    const out: number[] = [], to = flesh.max[axis] + cell * 2;
    for (let p = flesh.min[axis] - cell * 2; p < to;) {
      out.push(p);
      let step = cell;
      for (const f of finer) if (f.axis === axis) {
        // The step grows by a quarter from line to line, so that no cell is much longer than its neighbour.
        const away = Math.max(0, f.from - p, p - f.to);
        step = Math.min(step, f.cell + away * 0.22);
      }
      p += step;
    }
    return Float64Array.from(out);
  });
  const [X, Y, Z] = lines, nx = X.length, ny = Y.length, nz = Z.length, layer = nx * ny, value = new Sparse(layer * nz, Float32Array, NaN);
  const C = 6;
  const vertex = new Sparse(layer * nz, Int32Array, -1), points: number[] = [], normals: number[] = [], index: number[] = [];
  const blocks: [number, number, number, (x: number, y: number, z: number) => number][] = [];
  for (let k = 0; k < nz - 1; k += C) for (let j = 0; j < ny - 1; j += C) for (let i = 0; i < nx - 1; i += C) {
    const x1 = Math.min(nx - 1, i + C), y1 = Math.min(ny - 1, j + C), z1 = Math.min(nz - 1, k + C);
    const c: Vec = [(X[i] + X[x1]) / 2, (Y[j] + Y[y1]) / 2, (Z[k] + Z[z1]) / 2], r = Math.hypot(X[x1] - X[i], Y[y1] - Y[j], Z[z1] - Z[k]) / 2;
    // The ellipse distance can be too long by a third far away, so blocks are kept generously.
    if (Math.abs(flesh.distance(...c)) > r * 1.6 + 0.012) continue;
    const f = flesh.near(c, r);
    blocks.push([i, j, k, f]);
    for (let z = k; z <= z1; z++) for (let y = j; y <= y1; y++) for (let x = i; x <= x1; x++) {
      const at = x + y * nx + z * layer;
      if (Number.isNaN(value.get(at))) value.set(at, f(X[x], Y[y], Z[z]));
    }
  }
  const corner = [0, 1, nx, nx + 1, layer, layer + 1, layer + nx, layer + nx + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (const [i, j, k, f] of blocks) {
    const x1 = Math.min(nx - 1, i + C), y1 = Math.min(ny - 1, j + C), z1 = Math.min(nz - 1, k + C);
    for (let z = k; z < z1; z++) for (let y = j; y < y1; y++) for (let x = i; x < x1; x++) {
      const at = x + y * nx + z * layer;
      let inside = 0;
      for (const c of corner) if (value.get(at + c) < 0) inside++;
      if (!inside || inside === 8) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of edges) {
        const p = value.get(at + corner[a]), q = value.get(at + corner[b]);
        if (p < 0 === q < 0) continue;
        const t = p / (p - q);
        sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
      }
      const wx = X[x + 1] - X[x], wy = Y[y + 1] - Y[y], wz = Z[z + 1] - Z[z], e = Math.min(wx, wy, wz) * 0.3;
      let px = X[x] + (sx / n) * wx, py = Y[y] + (sy / n) * wy, pz = Z[z] + (sz / n) * wz, g: Vec = [0, 1, 0];
      for (let turn = 0; turn < 2; turn++) {
        g = gradient(f, px, py, pz, e);
        const l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1, d = Math.max(-0.7 * wx, Math.min(0.7 * wx, f(px, py, pz) / l));
        if (turn === 0) { px -= g[0] * d; py -= g[1] * d; pz -= g[2] * d; }
      }
      vertex.set(at, points.length / 3);
      points.push(px, py, pz);
      normals.push(...unit(g));
    }
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d);
  };
  for (const [i, j, k] of blocks) {
    const x1 = Math.min(nx - 1, i + C), y1 = Math.min(ny - 1, j + C), z1 = Math.min(nz - 1, k + C);
    for (let z = k; z < z1; z++) for (let y = j; y < y1; y++) for (let x = i; x < x1; x++) {
      const at = x + y * nx + z * layer, here = value.get(at) < 0;
      if (y && z && here !== value.get(at + 1) < 0) quad(vertex.get(at - nx - layer), vertex.get(at - layer), vertex.get(at), vertex.get(at - nx), !here);
      if (x && z && here !== value.get(at + nx) < 0) quad(vertex.get(at - 1 - layer), vertex.get(at - 1), vertex.get(at), vertex.get(at - layer), !here);
      if (x && y && here !== value.get(at + layer) < 0) quad(vertex.get(at - 1 - nx), vertex.get(at - nx), vertex.get(at), vertex.get(at - 1), !here);
    }
  }
  return { position: Float32Array.from(points), normal: Float32Array.from(normals), index: Uint32Array.from(index) };
}
