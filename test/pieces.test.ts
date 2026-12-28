// The files themselves: every level hangs on the same bones, keeps the shape and the paint of the finest one, and stands
// on the ground. The clips play on what was read from the archive.
import { beforeAll, expect, test } from "bun:test";
import { existsSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { type BuildContext, defineKit, type MadePiece } from "@moritzbrantner/asset-kit-core";
import { buildKit } from "@moritzbrantner/asset-kit-core/build";
import * as THREE from "three";
import { sources } from "../kit.sources.ts";
import { published } from "../src/beasts.ts";
import { pieces } from "../src/pieces.ts";

let context: BuildContext;
beforeAll(async () => {
  // A build of nothing opens the archives. It has a folder of its own and shares what was downloaded.
  const root = join(process.cwd(), ".kit/opened"); mkdirSync(root, { recursive: true }); if (!existsSync(join(root, ".kit"))) symlinkSync(join(process.cwd(), ".kit"), join(root, ".kit"));
  await buildKit(defineKit({ name: "opened", title: "Opened", sources: sources.filter((s) => s.name === "bodies"), budget: { triangles: 1, materials: 1, megabytes: 1 }, pieces: async (c) => { context = c; return []; } }), root, () => {});
}, 240_000);
const meshes = (o: THREE.Object3D) => { const out: THREE.SkinnedMesh[] = []; o.traverse((x) => { if ((x as THREE.SkinnedMesh).isSkinnedMesh) out.push(x as THREE.SkinnedMesh); }); return out; }, part = (o: THREE.Object3D, name: string) => meshes(o).find((m) => m.name === name);
const skinned = (m: THREE.SkinnedMesh, i: number, out = new THREE.Vector3()) => m.getVertexPosition(i, out).applyMatrix4(m.matrixWorld);
/** Outline of the hide from the side and from the front, as a grid of filled cells. */
function outline(m: THREE.SkinnedMesh, axis: 0 | 2, box: THREE.Box3, size = 90) {
  const grid = new Uint8Array(size * size), p = m.geometry.attributes.position, index = m.geometry.index!, u = axis === 0 ? 2 : 0, span = Math.max(box.max.y - box.min.y, box.max.getComponent(u) - box.min.getComponent(u)) * 1.02, at = (i: number) => [((p.getComponent(i, u) - box.min.getComponent(u)) / span) * size, ((p.getY(i) - box.min.y) / span) * size];
  for (let t = 0; t < index.count; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(index.getX(t + k))), area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (!area) continue; for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(size - 1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(size - 1, Math.max(a[0], b[0], c[0])); x++) { const px = x + 0.5, py = y + 0.5, w = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area, v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area; if (w >= 0 && v >= 0 && w + v <= 1) grid[y * size + x] = 1; } }
  return grid;
}
const differ = (a: Uint8Array, b: Uint8Array) => { let off = 0, all = 0; a.forEach((v, i) => { if (v || b[i]) all++; if (v !== b[i]) off++; }); return off / all; };

for (const p of published) test(`${p.key}: files, levels and clips`, async () => {
  let made!: MadePiece; for await (const x of pieces(context, new RegExp(`^${p.key.replaceAll(".", "\\.")}$`))) made = x;
  const all = [made.model, ...made.levels!.map((l) => l.model)], hide = part(made.model, "hide")!, box = new THREE.Box3().setFromBufferAttribute(hide.geometry.attributes.position as THREE.BufferAttribute), names = hide.skeleton.bones.map((b) => b.name).sort();
  // It stands on the ground.
  expect(Math.abs(box.min.y)).toBeLessThan(0.02 * (box.max.y - box.min.y));
  const known = new Map<string, string>(); { const { position, uv } = hide.geometry.attributes; for (let i = 0; i < position.count; i++) known.set([0, 1, 2].map((c) => position.getComponent(i, c).toFixed(5)).join() + uv.getX(i).toFixed(4) + uv.getY(i).toFixed(4), ""); }
  let last = Infinity; const report: string[] = [];
  for (const [i, model] of all.entries()) {
    const h = part(model, "hide")!, triangles = meshes(model).reduce((n, m) => n + m.geometry.index!.count / 3, 0);
    expect(h.skeleton.bones.map((b) => b.name).sort()).toEqual(names); expect(triangles).toBeLessThan(last * 0.8); last = triangles;
    for (const m of meshes(model)) { const { skinWeight } = m.geometry.attributes; for (let k = 0; k < skinWeight.count; k += 97) expect(skinWeight.getX(k) + skinWeight.getY(k) + skinWeight.getZ(k) + skinWeight.getW(k)).toBeCloseTo(1, 2); }
    // Every surface is wound the way its normals point. Two-sided hair that is not would be lit from inside.
    for (const m of meshes(model)) { const { position, normal } = m.geometry.attributes, x = m.geometry.index!, [a, b, c, q] = [0, 1, 2, 3].map(() => new THREE.Vector3()); let good = 0, all = 0; for (let t = 0; t < x.count; t += 3) { a.fromBufferAttribute(position, x.getX(t)); b.fromBufferAttribute(position, x.getX(t + 1)).sub(a); c.fromBufferAttribute(position, x.getX(t + 2)).sub(a); if (b.cross(c).lengthSq() < 1e-16) continue; all++; if (b.dot(q.fromBufferAttribute(normal, x.getX(t))) > 0) good++; } expect([m.name, good / all > 0.9]).toEqual([m.name, true]); }
    if (!i) continue;
    const off = ([0, 2] as const).map((a) => differ(outline(hide, a, box), outline(h, a, box))); report.push(off.map((v) => (v * 100).toFixed(1)).join("/")); for (const v of off) expect(v).toBeLessThan([0, 0.03, 0.06, 0.12][i]);
    // A coarse skin of an animal takes points of the fine one with their place in the texture. So the paint lies where it lay.
    if (!p.bird && !p.style.facets) { const { position, uv } = h.geometry.attributes; let kept = 0; for (let k = 0; k < position.count; k++) if (known.has([0, 1, 2].map((c) => position.getComponent(k, c).toFixed(5)).join() + uv.getX(k).toFixed(4) + uv.getY(k).toFixed(4))) kept++; expect(kept / position.count).toBeGreaterThan(0.99); }
  }
  // Every clip moves bones that are there, and in a walk the feet come up and go down to the ground again.
  for (const clip of made.clips!) for (const t of clip.tracks) expect(names).toContain(t.name.split(".")[0]);
  const walk = made.clips!.find((c) => c.name === "walk");
  if (walk) {
    const mixer = new THREE.AnimationMixer(made.model), low: number[] = []; mixer.clipAction(walk).play(); const q = new THREE.Vector3(), step = Math.max(1, Math.floor(hide.geometry.attributes.position.count / 4000));
    for (let k = 0; k < 6; k++) { mixer.setTime((k / 6) * walk.duration); made.model.updateMatrixWorld(true); hide.skeleton.update(); let y = Infinity; for (let i = 0; i < hide.geometry.attributes.position.count; i += step) y = Math.min(y, skinned(hide, i, q).y); low.push(y); }
    const tall = box.max.y - box.min.y; report.push(`lowest ${low.map((y) => (y * 1000).toFixed(0)).join(" ")} mm`); for (const y of low) expect(Math.abs(y)).toBeLessThan(0.022 * tall);
  }
  if (process.env.SHOW) console.log(p.key, report.join("  "));
}, 60_000);
