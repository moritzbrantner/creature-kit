// bun scripts/bake.ts <species> [coats...]     writes .kit/bake/<species>.glb with PNG textures for a look, and the parts of assets/
import { mkdirSync } from "node:fs";
import * as THREE from "three";
import { writeGlb } from "@moritzbrantner/asset-kit-core";
import { bleed, cover } from "../src/atlas.ts";
import { coatOf, coats, grown, screen, strands, type Look } from "../src/coat.ts";
import { eyes, iris } from "../src/eye.ts";
import { body, skin, type Vec } from "../src/flesh.ts";
import { canvasCell, grow, Nearby } from "../src/pattern.ts";
import { flesh, headFrame, type Plan } from "../src/quadruped.ts";
import { rigOf, skeletonOf, weigh } from "../src/rig.ts";
import { channels, layOf, siter, survey } from "../src/site.ts";
import { png } from "./clay.ts";
import { hollow, largest, thin, unwrap } from "./mesh.ts";

const [species, coatName, sizeText = "2048", detail = "26000"] = process.argv.slice(2), SIZE = Number(sizeText);
const module = await import(`../src/species/${species === "hind" ? "deer" : species}.ts`), plan = module[species] as Plan;
const t0 = performance.now(), say = (text: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)}s ${text}`);
const H = plan.hind.top.y, L = plan.head.length, solid = body(flesh(plan), { floor: 0 }), { at } = headFrame(plan.head);
const fine = largest(skin(solid, H * 0.0048, [{ axis: 2, from: plan.head.poll.z - 0.08 * L, to: 9, cell: L * 0.0068 }, { axis: 1, from: at(1, -0.25, 0)[1], to: at(0, 0.6, 0)[1], cell: L * 0.0075 }, { axis: 0, from: -0.22 * L, to: 0.22 * L, cell: L * 0.007 }]));
say(`${fine.index.length / 3} triangles of flesh`);
const marks = survey(solid, fine, L); say("surveyed");
const low = await thin(fine, Number(detail)), mesh = unwrap(low, SIZE, species); say(`${mesh.index.length / 3} triangles, ${mesh.position.length / 3} points`);
const rig = rigOf(plan), hold = weigh(rig, solid, mesh, 10), lay = layOf(rig), ao = hollow(solid, mesh, H); say("weighed");

const map = cover(mesh, SIZE), near = new Nearby(fine.position, H * 0.009), site = siter(plan), n = SIZE * SIZE;
const coat = coatOf(coatName ?? coats.find((c) => c.species === species)!.name), look = grown({ seed: 4, age: 0.62 } as Look), growth = coat.growth?.(look);
let grownOn: { near: Nearby; mark: Float32Array } | undefined;
if (growth) { const canvas = skin(solid, canvasCell(growth)); grownOn = { near: new Nearby(canvas.position, canvasCell(growth) * 1.6), mark: grow(canvas, growth) }; say("pattern grown"); }
const colour = new Uint8Array(n * 3), normal = new Uint8Array(n * 3), orm = new Uint8Array(n * 3);
const ids = new Int32Array(5), ws = new Float32Array(5), id3 = new Int32Array(3), w3 = new Float32Array(3), lays = new Float32Array(mesh.position.length);
for (let i = 0; i < lays.length / 3; i++) lays.set(lay(hold.joints, hold.weights, i), i * 3);
const { position: P, normal: N, uv: U, index: I } = mesh;
const wide = H * 0.00125;
for (let o = 0; o < n; o++) {
  const t = map.triangle[o];
  if (t < 0) continue;
  const i = I[t], j = I[t + 1], k = I[t + 2], a = map.a[o], b = map.b[o], c = 1 - a - b, mix = (x: Float32Array, d: number) => x[i * 3 + d] * a + x[j * 3 + d] * b + x[k * 3 + d] * c;
  const p: Vec = [mix(P, 0), mix(P, 1), mix(P, 2)], m: Vec = [mix(N, 0), mix(N, 1), mix(N, 2)];
  let l = Math.hypot(...m) || 1; m[0] /= l; m[1] /= l; m[2] /= l;
  const got = near.find(p[0], p[1], p[2], ids, ws, fine.normal, m[0], m[1], m[2]);
  const q: Vec = [0, 0, 0], ch = { horn: 0, bare: 0, face: 0, ear: 0, dark: 0, fur: 0 };
  for (let e = 0; e < got; e++) { const v = ids[e], w = ws[e]; q[0] += fine.normal[v * 3] * w; q[1] += fine.normal[v * 3 + 1] * w; q[2] += fine.normal[v * 3 + 2] * w; for (const key of channels) ch[key] += marks[key][v] * w; }
  if (!got) q.splice(0, 3, ...m);
  l = Math.hypot(...q) || 1; q[0] /= l; q[1] /= l; q[2] /= l;
  // The hair lies in the skin.
  const way: Vec = [mix(lays, 0), mix(lays, 1), mix(lays, 2)], d = way[0] * q[0] + way[1] * q[1] + way[2] * q[2];
  way[0] -= q[0] * d; way[1] -= q[1] * d; way[2] -= q[2] * d; l = Math.hypot(...way) || 1; way[0] /= l; way[1] /= l; way[2] /= l;
  const side: Vec = [q[1] * way[2] - q[2] * way[1], q[2] * way[0] - q[0] * way[2], q[0] * way[1] - q[1] * way[0]];
  const hair = (1 - ch.horn) * (1 - ch.bare) * (1 - ch.dark), s0 = strands(p, way, wide), e = wide * 0.5, s1 = strands([p[0] + side[0] * e, p[1] + side[1] * e, p[2] + side[2] * e], way, wide);
  const bump = (s1 - s0) * 1.9 * hair * (1 - ch.face * 0.45);
  const f: Vec = [q[0] - side[0] * bump, q[1] - side[1] * bump, q[2] - side[2] * bump];
  if (hair < 0.9) { const g = H * 0.004, pore = (x: number, y: number, z: number) => Math.sin(x * 2.1 + Math.sin(y * 1.7)) * Math.sin(z * 2.3 + Math.sin(x * 1.3)); f[0] += pore(p[1] / g, p[2] / g, p[0] / g) * 0.12 * (ch.bare); f[1] += pore(p[2] / g, p[0] / g, p[1] / g) * 0.12 * (ch.bare); }
  // Into the frame of the texture.
  const e1: Vec = [P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]], e2: Vec = [P[k * 3] - P[i * 3], P[k * 3 + 1] - P[i * 3 + 1], P[k * 3 + 2] - P[i * 3 + 2]];
  const u1 = U[j * 2] - U[i * 2], v1 = U[j * 2 + 1] - U[i * 2 + 1], u2 = U[k * 2] - U[i * 2], v2 = U[k * 2 + 1] - U[i * 2 + 1], det = u1 * v2 - u2 * v1 || 1e-12;
  const T: Vec = [0, 1, 2].map((x) => (e1[x] * v2 - e2[x] * v1) / det) as Vec, dt = T[0] * m[0] + T[1] * m[1] + T[2] * m[2];
  T[0] -= m[0] * dt; T[1] -= m[1] * dt; T[2] -= m[2] * dt; l = Math.hypot(...T) || 1; T[0] /= l; T[1] /= l; T[2] /= l;
  const B: Vec = [m[1] * T[2] - m[2] * T[1], m[2] * T[0] - m[0] * T[2], m[0] * T[1] - m[1] * T[0]], flip = det < 0 ? -1 : 1;
  // Rows run down in the picture and glTF's green points up the picture.
  let nx = f[0] * T[0] + f[1] * T[1] + f[2] * T[2], ny = -(f[0] * B[0] + f[1] * B[1] + f[2] * B[2]) * flip, nz = Math.max(0.15, f[0] * m[0] + f[1] * m[1] + f[2] * m[2]);
  l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
  normal[o * 3] = 127.5 + nx * 127.5; normal[o * 3 + 1] = 127.5 + ny * 127.5; normal[o * 3 + 2] = 127.5 + nz * 127.5;
  let mark = 0;
  if (grownOn) { const g = grownOn.near.find(p[0], p[1], p[2], id3, w3); for (let x = 0; x < g; x++) mark += grownOn.mark[id3[x]] * w3[x]; }
  const shade = ao[i] * a + ao[j] * b + ao[k] * c, here = site(p, q, ch, shade, s0, mark), rgb = coat.paint(here, look);
  const root = 0.72 + 0.28 * s0 * hair + 0.14 * (1 - hair);
  for (let x = 0; x < 3; x++) colour[o * 3 + x] = screen(rgb[x] * root * (0.55 + 0.45 * shade));
  orm[o * 3] = 255 * shade; orm[o * 3 + 1] = 255 * Math.min(1, Math.max(0.25, 0.7 - (s0 - 0.5) * 0.2 - ch.bare * 0.26 - ch.dark * 0.25 - ch.horn * 0.2 + (coat.species === "horse" ? -0.1 : 0.08)));
}
for (const x of [colour, normal, orm]) bleed(x, 3, map);
say("painted");
const texture = (data: Uint8Array, name: string, srgb = false, w = SIZE) => { const x = new THREE.Texture(); x.name = name; x.flipY = false; x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.userData.image = { bytes: png(data, w, w), mimeType: "image/png" }; return x; };
const sk = skeletonOf(rig), root = new THREE.Group(); root.name = species;
const geometry = (m: { position: Float32Array; normal: Float32Array; uv: Float32Array; index: Uint32Array }, j: Uint8Array, w: Float32Array) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(m.position, 3)); g.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3)); g.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2)); g.setAttribute("skinIndex", new THREE.BufferAttribute(j, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(w, 4)); g.setIndex(new THREE.BufferAttribute(m.index, 1)); return g; };
const ormT = texture(orm, "orm"), hide = new THREE.MeshStandardMaterial({ name: "hide", map: texture(colour, "colour", true), normalMap: texture(normal, "normal"), roughnessMap: ormT, aoMap: ormT, metalnessMap: ormT, metalness: 0, roughness: 1 });
const ball = eyes(plan), m = ball.position.length / 3, ej = new Uint8Array(m * 4), ew = new Float32Array(m * 4); for (let i = 0; i < m; i++) { ej[i * 4] = rig.index.head; ew[i * 4] = 1; }
const shine = new THREE.MeshStandardMaterial({ name: "eye", roughness: 0.06, metalness: 0, map: texture(Uint8Array.from(iris(coat.iris ?? "#2b160b", plan.foot.kind === "paw" ? "round" : "lying"), screen), "iris", true, 128) });
root.add(sk.root);
for (const [g, material, name] of [[geometry(mesh, hold.joints, hold.weights), hide, "hide"], [geometry(ball, ej, ew), shine, "eyes"]] as const) { const x = new THREE.SkinnedMesh(g, material); x.name = name; root.add(x); root.updateMatrixWorld(true); x.bind(sk.skeleton, new THREE.Matrix4()); }
mkdirSync(".kit/bake", { recursive: true });
await Bun.write(`.kit/bake/${species}.glb`, await writeGlb(root));
say("written");
