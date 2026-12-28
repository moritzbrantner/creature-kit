// A creature from parts, made while you wait: its plan, its skin, its hold on the bones, its colours, wings and eyes.
import * as THREE from "three";
import { coatOf, type Colour, grown, screen, tiles, vanes } from "../src/coat.ts";
import { compose, type Parts } from "../src/compose.ts";
import { eyes, iris } from "../src/eye.ts";
import { body, skin, type Surface, unit, type Vec } from "../src/flesh.ts";
import { noise } from "../src/noise.ts";
import { apply, Walker } from "../src/pose.ts";
import { flesh } from "../src/quadruped.ts";
import { rigOf, skeletonOf, weigh } from "../src/rig.ts";
import { blank, channels, hollow, layOf, siter, survey } from "../src/site.ts";
import { feathers, plumage, veins, web } from "../src/wing.ts";

type Hold = { joints: Uint8Array; weights: Float32Array };
const geometry = (s: Surface & { uv?: Float32Array; colour?: Float32Array }, h: Hold) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(s.position, 3)); g.setAttribute("normal", new THREE.BufferAttribute(s.normal, 3)); if (s.uv) g.setAttribute("uv", new THREE.BufferAttribute(s.uv, 2)); if (s.colour) g.setAttribute("color", new THREE.BufferAttribute(s.colour, s.colour.length / (s.position.length / 3))); g.setAttribute("skinIndex", new THREE.BufferAttribute(h.joints, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(h.weights, 4)); g.setIndex(new THREE.BufferAttribute(s.index, 1)); return g; };
const texture = (data: Uint8Array, size: number, cut: boolean) => { const out = new Uint8Array(size * size * 4).fill(255), k = data.length / size / size; for (let i = 0; i < size * size; i++) for (let c = 0; c < k; c++) out[i * 4 + c] = data[i * k + c]; const t = new THREE.DataTexture(out, size, size); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; if (cut) t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
/** `fine` is the size of a cell of the skin against the height of the hip. */
export function creature(parts: Parts, cover: string, fine = 0.0095) {
  const plan = compose(parts), H = plan.hind.top.y, coat = coatOf(cover), look = grown({ seed: 4 }), sculpt = body(flesh(plan), { floor: 0 }), rig = rigOf(plan), f = plan.head;
  const s = skin(sculpt, H * fine, [{ axis: 2, from: f.poll.z - 0.05 * f.length, to: 99, cell: H * fine * 0.62 }]), hold = weigh(rig, sculpt, s, 12), marks = survey(sculpt, s, f.length), ao = hollow(sculpt, s, H), way = layOf(rig), site = siter(plan), n = s.position.length / 3, colour = new Float32Array(n * 3), normal = Float32Array.from(s.normal), ch = blank();
  for (let i = 0; i < n; i++) {
    const p: Vec = [s.position[i * 3], s.position[i * 3 + 1], s.position[i * 3 + 2]], q: Vec = [s.normal[i * 3], s.normal[i * 3 + 1], s.normal[i * 3 + 2]]; for (const c of channels) ch[c] = marks[c][i];
    const w = way(hold.joints, hold.weights, i), d = w[0] * q[0] + w[1] * q[1] + w[2] * q[2], l = unit([w[0] - q[0] * d, w[1] - q[1] * d, w[2] - q[2] * d]);
    let strand = 0.5 + 0.35 * noise(p[0] * 60 / H, p[1] * 22 / H, p[2] * 60 / H, 3), luck = 0.5, k = 1; const tile = coat.cover?.(site(p, q, ch, ao[i]));
    if (tile) { const size = Math.max(tile.size, H * fine * 3.2), t = (tile.kind === "feathers" || ch.face < 0.5 ? vanes : tiles)(p, l, q, size, tile.long); luck = t.luck; strand = t.height; k = 0.55 + 0.6 * Math.min(1, t.height * 1.6); const tilt = (t.height - 0.5) * 0.5 * (1 - ch.horn); for (let c = 0; c < 3; c++) normal[i * 3 + c] = q[c] - l[c] * tilt; }
    const here = site(p, q, ch, ao[i], strand, 0); here.tile = luck; const rgb = coat.paint(here, look), lit = (0.35 + 0.65 * ao[i]) * k; for (let c = 0; c < 3; c++) colour[i * 3 + c] = rgb[c] * lit;
  }
  const { root, bones, skeleton } = skeletonOf(rig), object = new THREE.Group(); object.add(root); object.name = "creature";
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => { const x = new THREE.SkinnedMesh(g, m); x.name = name; x.frustumCulled = false; x.castShadow = x.receiveShadow = true; object.add(x); object.updateMatrixWorld(true); x.bind(skeleton, new THREE.Matrix4()); return x; };
  add(geometry({ position: s.position, normal, index: s.index, colour }, hold), new THREE.MeshStandardMaterial({ name: "hide", vertexColors: true, roughness: coat.cover ? 0.5 : 0.62, metalness: 0 }), "hide");
  const ball = eyes(plan), m = ball.position.length / 3, look0: Hold = { joints: new Uint8Array(m * 4), weights: new Float32Array(m * 4) }; for (let i = 0; i < m; i++) { look0.joints[i * 4] = rig.index.head; look0.weights[i * 4] = 1; }
  add(geometry(ball, look0), new THREE.MeshStandardMaterial({ name: "eye", roughness: 0.06, metalness: 0, map: texture(Uint8Array.from(iris(coat.iris ?? "#2b160b", plan.foot.kind === "paw" ? "round" : "lying"), screen), 128, false) }), "eyes");
  if (plan.wings) {
    const plume = plan.wings.kind === "feather", mean = [0, 1, 2].map((c) => { let sum = 0; for (let i = c; i < colour.length; i += 3) sum += colour[i]; return sum / n; });
    const shade = coat.wing ?? ((_row: number, u: number, _out: number, luck: number): Colour => { const k = (0.8 + 0.4 * luck) * (1 - 0.4 * u); return [mean[0] * k, mean[1] * k, mean[2] * k]; });
    const made = plume ? plumage(rig, plan.wings, shade) : web(rig, plan, (across, along) => shade(0, along, across, noise(across * 14, along * 9, 1.5) * 0.5 + 0.5));
    add(geometry(made.surface, { joints: made.bones, weights: made.weights }), new THREE.MeshStandardMaterial(plume ? { name: "feathers", map: texture(feathers(512), 512, true), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, vertexColors: true } : { name: "web", map: texture(veins(1024), 1024, false), side: THREE.DoubleSide, roughness: 0.5, vertexColors: true }), "wings");
  }
  const walker = new Walker(rig);
  return { object, rig, walker, bones, plan, triangles: s.index.length / 3, pose(...a: Parameters<Walker["pose"]>) { apply(rig, bones, walker.pose(...a)); }, dispose() { object.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) { x.geometry.dispose(); (x.material as THREE.MeshStandardMaterial).map?.dispose(); (x.material as THREE.Material).dispose(); } }); } };
}
