// A texture painted from what is known at each place of the body. It works the same in the build and in the browser.
import type { Surface } from "./flesh.ts";

export type Skin = Surface & { uv: Float32Array };
/** For every texel, the triangle that covers it and where in the triangle it lies. Empty texels say -1. */
export type Cover = { size: number; triangle: Int32Array; a: Float32Array; b: Float32Array };
export function cover({ uv, index }: Skin, size: number): Cover {
  const triangle = new Int32Array(size * size).fill(-1), A = new Float32Array(size * size), B = new Float32Array(size * size);
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = [index[t], index[t + 1], index[t + 2]], x0 = uv[i * 2] * size, y0 = uv[i * 2 + 1] * size, x1 = uv[j * 2] * size, y1 = uv[j * 2 + 1] * size, x2 = uv[k * 2] * size, y2 = uv[k * 2 + 1] * size;
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (!area) continue;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2) - 0.5)); y <= Math.min(size - 1, Math.ceil(Math.max(y0, y1, y2) - 0.5)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2) - 0.5)); x <= Math.min(size - 1, Math.ceil(Math.max(x0, x1, x2) - 0.5)); x++) {
      const px = x + 0.5, py = y + 0.5, a = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area, b = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area, c = 1 - a - b;
      if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue;
      const o = y * size + x;
      triangle[o] = t; A[o] = a; B[o] = b;
    }
  }
  return { size, triangle, a: A, b: B };
}
/** Grows the painted islands outward, so that smaller copies of the texture do not pick up what lies between them. */
export function bleed(data: Uint8Array | Uint8ClampedArray, channels: number, { size, triangle }: Cover, rounds = 12) {
  let edge: number[] = [];
  const filled = new Uint8Array(size * size);
  for (let i = 0; i < triangle.length; i++) if (triangle[i] >= 0) filled[i] = 1;
  const ways = [1, -1, size, -size], can = (i: number, w: number) => (w === 1 ? i % size < size - 1 : w === -1 ? i % size > 0 : i + w >= 0 && i + w < size * size);
  for (let i = 0; i < triangle.length; i++) if (filled[i] && ways.some((w) => can(i, w) && !filled[i + w])) edge.push(i);
  for (let r = 0; r < rounds * (size / 1024) && edge.length; r++) {
    const next: number[] = [];
    for (const i of edge) for (const w of ways) if (can(i, w) && !filled[i + w]) { filled[i + w] = 1; for (let c = 0; c < channels; c++) data[(i + w) * channels + c] = data[i * channels + c]; next.push(i + w); }
    edge = next;
  }
  // What is left takes the mean colour.
  const sum = new Float64Array(channels); let n = 0;
  for (let i = 0; i < triangle.length; i += 7) if (triangle[i] >= 0) { n++; for (let c = 0; c < channels; c++) sum[c] += data[i * channels + c]; }
  for (let i = 0; i < triangle.length; i++) if (!filled[i]) for (let c = 0; c < channels; c++) data[i * channels + c] = sum[c] / Math.max(1, n);
}
