// A quick look at a body without a browser: a small rasteriser that shades by the normal. For sculpting only.
import { deflateSync } from "node:zlib";
import type { Surface, Vec } from "../src/flesh.ts";

export function png(rgb: Uint8Array, w: number, h: number) {
  const n = rgb.length / w / h, raw = new Uint8Array((w * n + 1) * h);
  for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * w * n, (y + 1) * w * n), y * (w * n + 1) + 1);
  const chunk = (name: string, data: Uint8Array) => {
    const out = new Uint8Array(data.length + 12), view = new DataView(out.buffer);
    view.setUint32(0, data.length); out.set(new TextEncoder().encode(name), 4); out.set(data, 8);
    view.setUint32(data.length + 8, Bun.hash.crc32(out.subarray(4, data.length + 8)));
    return out;
  };
  const head = new Uint8Array(13), v = new DataView(head.buffer);
  v.setUint32(0, w); v.setUint32(4, h); head.set([8, n === 4 ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 4 })), chunk("IEND", new Uint8Array())]);
}
export type Look = { yaw: number; pitch: number; at: Vec; span: number };
/** `colour` is three linear numbers for every vertex. */
export function clay(meshes: { surface: Surface; colour?: Float32Array | Vec; gloss?: number }[], looks: Look[], w = 620, h = 520, columns = 3) {
  const rows = Math.ceil(looks.length / columns), W = w * Math.min(columns, looks.length), H = h * rows, out = new Uint8Array(W * H * 3).fill(120);
  looks.forEach((look, n) => {
    const ox = (n % columns) * w, oy = Math.floor(n / columns) * h, depth = new Float32Array(w * h).fill(-1e9), s = w / look.span;
    const cy = Math.cos(look.yaw * Math.PI / 180), sy = Math.sin(look.yaw * Math.PI / 180), cp = Math.cos(look.pitch * Math.PI / 180), sp = Math.sin(look.pitch * Math.PI / 180);
    const right: Vec = [cy, 0, -sy], back: Vec = [sy * cp, sp, cy * cp], up: Vec = [-sy * sp, cp, -cy * sp];
    const D = (a: Vec, x: number, y: number, z: number) => a[0] * x + a[1] * y + a[2] * z;
    for (const { surface: { position: p, normal: q, index }, colour, gloss = 0.12 } of meshes) {
      const m = p.length / 3, sx = new Float32Array(m), syy = new Float32Array(m), sz = new Float32Array(m);
      for (let i = 0; i < m; i++) { const x = p[i * 3] - look.at[0], y = p[i * 3 + 1] - look.at[1], z = p[i * 3 + 2] - look.at[2]; sx[i] = w / 2 + D(right, x, y, z) * s; syy[i] = h / 2 - D(up, x, y, z) * s; sz[i] = D(back, x, y, z); }
      for (let t = 0; t < index.length; t += 3) {
        const a = index[t], b = index[t + 1], c = index[t + 2], area = (sx[b] - sx[a]) * (syy[c] - syy[a]) - (sx[c] - sx[a]) * (syy[b] - syy[a]);
        if (area >= 0) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(sx[a], sx[b], sx[c]) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(sx[a], sx[b], sx[c]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(syy[a], syy[b], syy[c]) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(syy[a], syy[b], syy[c]) - 0.5));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const X = x + 0.5, Y = y + 0.5;
          const u = ((sx[c] - sx[b]) * (Y - syy[b]) - (X - sx[b]) * (syy[c] - syy[b])) / area, v = ((sx[a] - sx[c]) * (Y - syy[c]) - (X - sx[c]) * (syy[a] - syy[c])) / area, r = 1 - u - v;
          if (u < 0 || v < 0 || r < 0) continue;
          const z = sz[a] * u + sz[b] * v + sz[c] * r;
          if (z <= depth[y * w + x]) continue;
          depth[y * w + x] = z;
          let nx = q[a * 3] * u + q[b * 3] * v + q[c * 3] * r, ny = q[a * 3 + 1] * u + q[b * 3 + 1] * v + q[c * 3 + 1] * r, nz = q[a * 3 + 2] * u + q[b * 3 + 2] * v + q[c * 3 + 2] * r;
          const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
          const vx = D(right, nx, ny, nz), vy = D(up, nx, ny, nz), vz = D(back, nx, ny, nz);
          const key = Math.max(0, vx * -0.55 + vy * 0.65 + vz * 0.52), rim = Math.max(0, vx * 0.8 + vy * 0.1 - vz * 0.3), fill = 0.5 + 0.5 * ny, spec = Math.max(0, vx * -0.35 + vy * 0.45 + vz * 0.82) ** 24 * gloss;
          const light = key * 0.85 + rim * 0.25 + fill * 0.28, o = ((oy + y) * W + ox + x) * 3;
          for (let e = 0; e < 3; e++) {
            const col = !colour ? 0.62 : colour.length === 3 ? (colour as Vec)[e] : colour[a * 3 + e] * u + colour[b * 3 + e] * v + colour[c * 3 + e] * r;
            out[o + e] = Math.min(255, 255 * Math.max(0, col * light + spec) ** (1 / 2.2));
          }
        }
      }
    }
  });
  return png(out, W, H);
}
