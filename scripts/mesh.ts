// Steps of the bake that need tools which the browser does not have, or time that a visitor should not wait for.
import { MeshoptSimplifier } from "meshoptimizer";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Skin } from "../src/atlas.ts";
import type { Body, Surface, Vec } from "../src/flesh.ts";
import * as THREE from "three";
import { png } from "./clay.ts";

const root = join(import.meta.dir, "..");
/** Fewer triangles, spent where the normals change. */
export async function thin(surface: Surface, triangles: number, uv?: Float32Array, error = 0.02): Promise<Surface & { uv?: Float32Array; from: Uint32Array }> {
  await MeshoptSimplifier.ready;
  const n = surface.position.length / 3, wide = uv ? 5 : 3, extra = new Float32Array(n * wide);
  for (let i = 0; i < n; i++) { extra.set(surface.normal.subarray(i * 3, i * 3 + 3), i * wide); if (uv) extra.set(uv.subarray(i * 2, i * 2 + 2), i * wide + 3); }
  const [index] = MeshoptSimplifier.simplifyWithAttributes(surface.index, surface.position, 3, extra, wide, uv ? [0.35, 0.35, 0.35, 0.6, 0.6] : [0.4, 0.4, 0.4], null, triangles * 3, error, []);
  const order = new Map<number, number>(), from: number[] = [], next = Uint32Array.from(index, (i) => { let at = order.get(i); if (at === undefined) { order.set(i, at = from.length); from.push(i); } return at; });
  const pick = (a: Float32Array, k: number) => { const out = new Float32Array(from.length * k); from.forEach((i, j) => out.set(a.subarray(i * k, i * k + k), j * k)); return out; };
  return { position: pick(surface.position, 3), normal: pick(surface.normal, 3), index: next, from: Uint32Array.from(from), ...(uv ? { uv: pick(uv, 2) } : {}) };
}
/** Loose crumbs and pockets inside the body go: only the largest connected parts stay. */
export function largest(surface: Surface, share = 0.02): Surface {
  const n = surface.position.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), find = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const { index } = surface;
  for (let t = 0; t < index.length; t += 3) { const a = find(index[t]), b = find(index[t + 1]), c = find(index[t + 2]); up[b] = a; up[find(c)] = a; }
  const count = new Map<number, number>();
  for (let t = 0; t < index.length; t += 3) { const r = find(index[t]); count.set(r, (count.get(r) ?? 0) + 1); }
  const most = Math.max(...count.values());
  return { ...surface, index: index.filter((_, i) => count.get(find(index[i - (i % 3)]))! >= most * share) };
}
export function unwrap(surface: Surface, size: number, name: string, warp: (p: Vec) => Vec = (p) => p): Skin & { from: Uint32Array } {
  const dir = join(root, ".kit/bake"); mkdirSync(dir, { recursive: true });
  const [a, b] = [join(dir, `${name}.in`), join(dir, `${name}.uv`)], n = surface.position.length / 3;
  const raw = new Uint8Array(8 + n * 24 + surface.index.length * 4);
  raw.set(new Uint8Array(Int32Array.of(n, surface.index.length / 3).buffer)); const sent = surface.position.slice(); for (let i = 0; i < n; i++) sent.set(warp([sent[i * 3], sent[i * 3 + 1], sent[i * 3 + 2]]), i * 3);
  raw.set(new Uint8Array(sent.buffer), 8); raw.set(new Uint8Array(surface.normal.slice().buffer), 8 + n * 12); raw.set(new Uint8Array(surface.index.slice().buffer), 8 + n * 24);
  Bun.write(a, raw);
  const run = Bun.spawnSync([join(root, ".kit/venv/bin/python"), "-I", join(import.meta.dir, "unwrap.py"), a, b, String(size)]);
  if (run.exitCode) throw new Error(run.stderr.toString());
  console.log("  unwrap:", run.stdout.toString().trim());
  const out = new Uint8Array(require("node:fs").readFileSync(b)).buffer, [m, f] = new Int32Array(out, 0, 2), from = new Uint32Array(out, 8, m).slice(), index = new Uint32Array(out, 8 + m * 4, f * 3).slice(), uv = new Float32Array(out, 8 + m * 4 + f * 12, m * 2).slice();
  rmSync(a); rmSync(b);
  const pick = (x: Float32Array) => { const y = new Float32Array(m * 3); from.forEach((i, j) => y.set(x.subarray(i * 3, i * 3 + 3), j * 3)); return y; };
  return { position: pick(surface.position), normal: pick(surface.normal), index, uv, from };
}
/** How much sky each point sees, from the distance function alone: a hollow has skin closer than its distance promises. */
export function hollow(flesh: Body, surface: Surface, size: number): Float32Array {
  const n = surface.position.length / 3, out = new Float32Array(n), { position: p, normal: q } = surface;
  for (let i = 0; i < n; i++) {
    let dark = 0;
    for (const [h, w] of [[0.012, 0.35], [0.035, 0.4], [0.09, 0.35], [0.2, 0.25]]) { const r = h * size, d = flesh.distance(p[i * 3] + q[i * 3] * r, p[i * 3 + 1] + q[i * 3 + 1] * r, p[i * 3 + 2] + q[i * 3 + 2] * r); dark += w * Math.min(1, Math.max(0, 1 - d / r)); }
    // The ground takes light from what lies low and faces down.
    const low = Math.max(0, -q[i * 3 + 1]) * 0.35;
    out[i] = Math.max(0.12, 1 - dark) * (1 - low * 0.5);
  }
  return out;
}
/** A picture as KTX2, which a graphics card reads as it is. Colour is small, relief is close to exact. `cut` carries cover. */
export async function picture(data: Uint8Array, from: number, to: number, kind: "color" | "normal" | "orm" | "cut"): Promise<THREE.Texture> {
  const dir = join(root, ".kit/ktx"), channels = kind === "cut" ? 4 : 3; mkdirSync(dir, { recursive: true });
  let bytes = data;
  if (to < from) { const f = from / to; bytes = new Uint8Array(to * to * channels); for (let y = 0; y < to; y++) for (let x = 0; x < to; x++) for (let c = 0; c < channels; c++) { let sum = 0; for (let v = 0; v < f; v++) for (let u = 0; u < f; u++) sum += data[((y * f + v) * from + x * f + u) * channels + c]; bytes[(y * to + x) * channels + c] = sum / f / f; } }
  const id = `${kind}-${to}-${new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 16)}`, out = join(dir, `${id}.ktx2`), srgb = kind === "color" || kind === "cut";
  if (!await Bun.file(out).exists()) {
    const file = join(dir, `${id}.png`); await Bun.write(file, png(bytes, to, to));
    const how = ["--format", `R8G8B8${kind === "cut" ? "A8" : ""}_${srgb ? "SRGB" : "UNORM"}`, "--assign-tf", srgb ? "srgb" : "linear", "--assign-primaries", "bt709", "--generate-mipmap", "--threads", "2", ...(kind === "normal" || kind === "cut" ? ["--encode", "uastc", "--uastc-quality", "1", "--uastc-rdo", "--uastc-rdo-l", kind === "cut" ? "1" : "3", "--zstd", "20"] : ["--encode", "basis-lz", "--clevel", "2", "--qlevel", kind === "color" ? "190" : "150"])];
    const run = Bun.spawn(["ktx", "create", ...how, file, out], { stderr: "pipe" });
    if (await run.exited) throw new Error(await new Response(run.stderr).text());
    rmSync(file);
  }
  const map = new THREE.Texture(); map.name = kind; map.flipY = false; map.wrapS = map.wrapT = kind === "cut" ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  map.userData.image = { bytes: new Uint8Array(await Bun.file(out).arrayBuffer()), mimeType: "image/ktx2" };
  return map;
}
