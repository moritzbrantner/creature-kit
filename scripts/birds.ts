// bun scripts/birds.ts [filter]     bakes the birds into .kit/bake/bird.<name>.<level>.glb
// A bird is seen from some way off, so it is painted on its points and needs no texture but the one of its feathers.
import { mkdirSync } from "node:fs";
import { writeGlb } from "@moritzbrantner/asset-kit-core";
import * as THREE from "three";
import { birdColour, birdFeathers, birdFlesh, birdRig, birds } from "../src/bird.ts";
import { body, skin, type Vec } from "../src/flesh.ts";
import { skeletonOf, weigh } from "../src/rig.ts";
import { hollow } from "../src/site.ts";
import { feathers } from "../src/wing.ts";
import { geometry } from "./animal.ts";
import { largest, picture, thin } from "./mesh.ts";

mkdirSync(".kit/bake", { recursive: true });
const only = new RegExp(process.argv[2] ?? "."), quillMap = await picture(feathers(512), 512, 512, "cut");
for (const b of Object.values(birds).filter((q) => only.test(q.name))) {
  const rig = birdRig(b), { shapes, part, eye } = birdFlesh(b), flesh = body(shapes), fine = largest(skin(flesh, b.body * 0.016));
  for (const [level, triangles] of [3200, 900, 260].entries()) {
    const s = await thin(fine, triangles, undefined, 0.06), n = s.position.length / 3, sky = hollow(flesh, s, b.body), hold = weigh(rig, flesh, s, 3), position = [...s.position], normal = [...s.normal], index = [...s.index], colour: number[] = [], joints = [...hold.joints], weights = [...hold.weights];
    for (let i = 0; i < n; i++) { const p: Vec = [s.position[i * 3], s.position[i * 3 + 1], s.position[i * 3 + 2]]; colour.push(...birdColour(b, p, part(p)).map((c) => c * (0.5 + 0.5 * sky[i])), 1); }
    if (level < 2) for (const m of [1, -1]) { const ball = new THREE.SphereGeometry(eye.size, level ? 6 : 10, level ? 4 : 8), from = position.length / 3, q = ball.attributes.position, v = ball.attributes.normal; for (let i = 0; i < q.count; i++) { position.push(q.getX(i) + eye.at[0] * m, q.getY(i) + eye.at[1], q.getZ(i) + eye.at[2]); normal.push(v.getX(i), v.getY(i), v.getZ(i)); colour.push(...(Math.hypot(q.getY(i), q.getZ(i)) < eye.size * 0.62 ? [0.004, 0.004, 0.004] : eye.colour), 1); joints.push(rig.index.head, 0, 0, 0); weights.push(1, 0, 0, 0); } index.push(...Array.from(ball.index!.array, (i) => i + from)); }
    const root = new THREE.Group(), sk = skeletonOf(rig); root.name = `bird.${b.name}`; root.add(sk.root);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => { const x = new THREE.SkinnedMesh(g, m); x.name = name; root.add(x); root.updateMatrixWorld(true); x.bind(sk.skeleton, new THREE.Matrix4()); };
    add(geometry({ position: Float32Array.from(position), normal: Float32Array.from(normal), uv: new Float32Array(position.length / 3 * 2), index: Uint32Array.from(index), colour: Float32Array.from(colour) }, Uint8Array.from(joints), Float32Array.from(weights)), new THREE.MeshStandardMaterial({ name: "bird", vertexColors: true, roughness: 0.55, metalness: 0 }), "hide");
    const w = birdFeathers(b, rig, [1, 0.5, 0.15][level]);
    add(geometry(w.surface, w.bones, w.weights), new THREE.MeshStandardMaterial({ name: "feathers", map: quillMap, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55, metalness: 0, vertexColors: true }), "wings");
    let sum = 0; root.traverse((x) => { if (x instanceof THREE.Mesh) sum += x.geometry.index!.count / 3; });
    const bytes = await writeGlb(root); await Bun.write(`.kit/bake/bird.${b.name}.lod${level}.glb`, bytes); console.log(b.name, level, sum, "triangles", (bytes.length / 1e3).toFixed(0), "kB");
  }
}
