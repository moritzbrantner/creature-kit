// A new coat for a body that is already baked: breed, age, season and luck, painted into a texture at run time. The mesh,
// its relief and its hair stay. The pattern grows on the skin first, so it has no seam.
import * as THREE from "three";
import { bleed, cover } from "./atlas.ts";
import { type Coat, type Colour, grown, ink, type Look, screen, strands } from "./coat.ts";
import { body, skin, type Surface, type Vec } from "./flesh.ts";
import { clamp, hash } from "./noise.ts";
import { canvasCell, grow, Nearby } from "./pattern.ts";
import { flesh, type Plan } from "./quadruped.ts";
import type { Rig } from "./rig.ts";
import { blank, channels, hollow, layOf, siter, survey } from "./site.ts";

export type Baked = Surface & { uv: Float32Array; joints: Uint8Array; weights: Float32Array };
/** The skin of an animal as a file gives it, with its bones in the order of the rig. */
export function bakedOf(mesh: THREE.SkinnedMesh, rig: Rig): Baked {
  const g = mesh.geometry, all = (name: string, size: number) => { const a = g.getAttribute(name), out = new Float32Array(a.count * size); for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) out[i * size + c] = a.getComponent(i, c); return out; }, names = mesh.skeleton.bones.map((b) => rig.index[b.name]);
  return { position: all("position", 3), normal: all("normal", 3), uv: all("uv", 2), index: Uint32Array.from(g.index!.array), joints: Uint8Array.from(all("skinIndex", 4), (j) => names[j]), weights: all("skinWeight", 4) };
}
/** What does not change from coat to coat, so that a second coat takes half the time. */
export type Canvas = { size: number; plan: Plan; mesh: Baked; map: ReturnType<typeof cover>; marks: ReturnType<typeof survey>; lay: Float32Array; ao: Float32Array; smooth: ReturnType<typeof body> };
export function canvas(mesh: Baked, plan: Plan, rig: Rig, size = 1024): Canvas {
  const smooth = body(flesh(plan), { floor: 0 }), way = layOf(rig), n = mesh.position.length / 3, lay = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) lay.set(way(mesh.joints, mesh.weights, i), i * 3);
  return { size, plan, mesh, smooth, lay, map: cover(mesh, size), marks: survey(smooth, mesh, plan.head.length), ao: hollow(smooth, mesh, plan.hind.top.y) };
}
export type Painted = { /** Four bytes for each texel, in the colours of a screen. */ data: Uint8Array<ArrayBuffer>; size: number; /** Colour of the skin at a point, in linear light. */ at(p: Vec): Colour; mane: Colour };
export function paint(c: Canvas, coat: Coat, look: Look = {}): Painted {
  const { mesh, map, size, plan, marks, lay, ao } = c, { position: P, normal: N, uv: U, index: I } = mesh, full = grown({ seed: 4, ...look }), growth = coat.growth?.(full, plan), site = siter(plan), wide = plan.hind.top.y * 0.0016, data = new Uint8Array(size * size * 4).fill(255), ids = new Int32Array(3), ws = new Float32Array(3);
  let near: Nearby | undefined, mark: Float32Array | undefined;
  if (growth) { const cell = canvasCell(growth), s = skin(c.smooth, cell); near = new Nearby(s.position, cell * 1.6); mark = grow(s, growth); }
  const ch = blank();
  for (let o = 0; o < size * size; o++) {
    const t = map.triangle[o]; if (t < 0) continue;
    const i = I[t], j = I[t + 1], k = I[t + 2], a = map.a[o], b = map.b[o], d = 1 - a - b, mix = (x: Float32Array, e: number) => x[i * 3 + e] * a + x[j * 3 + e] * b + x[k * 3 + e] * d, one = (x: Float32Array) => x[i] * a + x[j] * b + x[k] * d;
    const p: Vec = [mix(P, 0), mix(P, 1), mix(P, 2)], n: Vec = [mix(N, 0), mix(N, 1), mix(N, 2)], w: Vec = [mix(lay, 0), mix(lay, 1), mix(lay, 2)];
    let l = Math.hypot(...n) || 1; for (let x = 0; x < 3; x++) n[x] /= l;
    const dot = w[0] * n[0] + w[1] * n[1] + w[2] * n[2]; for (let x = 0; x < 3; x++) w[x] -= n[x] * dot; l = Math.hypot(...w) || 1; for (let x = 0; x < 3; x++) w[x] /= l;
    for (const key of channels) ch[key] = one(marks[key]);
    let m = 0; if (near && mark) { const got = near.find(...p, ids, ws); for (let x = 0; x < got; x++) m += mark[ids[x]] * ws[x]; }
    const strand = strands(p, w, wide), sky = one(ao), hair = (1 - ch.horn) * (1 - ch.bare) * (1 - ch.dark), rgb = coat.paint(site(p, n, ch, sky, strand, m), full), lit = (0.55 + 0.45 * sky) * (0.84 + 0.16 * strand * hair + 0.08 * (1 - hair));
    for (let x = 0; x < 3; x++) data[o * 4 + x] = screen(rgb[x] * lit);
  }
  bleed(data, 4, map);
  const points = new Nearby(P, plan.hind.top.y * 0.03), linear = (v: number) => (v / 255) ** 2.2;
  return { data, size, mane: ink(coat.mane ?? "#1a1512"), at(p) { points.find(...p, ids, ws); const i = ids[0], o = (Math.min(size - 1, Math.floor(U[i * 2 + 1] * size)) * size + Math.min(size - 1, Math.floor(U[i * 2] * size))) * 4; return [linear(data[o]), linear(data[o + 1]), linear(data[o + 2])]; } };
}
/** Gives mane, tail, locks and fur the colours that belong to a coat. `own` hair is as light as the skin below it. */
export function dye(mesh: THREE.Mesh, painted: Painted, own: boolean) {
  const g = mesh.geometry, p = g.getAttribute("position"), uv = g.getAttribute("uv"), old = g.getAttribute("color"), out = new Uint16Array(p.count * 4), fur = mesh.name === "fur"; let base: Colour = painted.mane, luck = 0.5;
  for (let i = 0; i < p.count; i++) {
    const far = uv.getY(i), alpha = old.getW(i);
    // A lock begins where its picture begins. All of it has the colour of its root.
    if (fur) base = painted.at([p.getX(i), p.getY(i), p.getZ(i)]); else if (i % 2 === 0 && far < 0.01) { luck = hash(i, 91, 3, 11); if (own) base = painted.at([p.getX(i), p.getY(i), p.getZ(i)]); }
    const k = fur ? 0.5 + 0.62 * clamp((0.5 / Math.max(0.5, alpha) - 0.5) / 0.48) : (0.8 + 0.5 * luck) * (0.78 + 0.42 * far) * (own ? 1.35 : 1.25);
    for (let c = 0; c < 3; c++) out[i * 4 + c] = 65535 * clamp(base[c] * k); out[i * 4 + 3] = 65535 * alpha;
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 4, true));
}
