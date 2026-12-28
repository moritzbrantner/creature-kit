// What the kit writes to files: each body with its clips, its levels of detail, boxes to walk against and the numbers a
// game needs. The bodies come from the bake. Everything that moves is worked out here.
import type { Box, BuildContext, MadePiece } from "@moritzbrantner/asset-kit-core";
import * as THREE from "three";
import { planOf, type Published, published } from "./beasts.ts";
import { birdRig } from "./bird.ts";
import { birdClips, type ClipData, clipsOf } from "./clips.ts";
import { headFrame, type Plan } from "./quadruped.ts";
import { type Rig, rigOf } from "./rig.ts";

const round = (n: number, k = 1000) => Math.round(n * k) / k, flat = (p: readonly number[]) => p.map((n) => round(n));
/** A file that was read puts each mesh into a group of its own. Here the mesh takes the name and the place of that group. */
export function tidy(scene: THREE.Object3D): THREE.Object3D {
  for (const o of [...scene.children]) { tidy(o); const mesh = o.children[0] as THREE.Mesh | undefined; if (o.type === "Group" && o.children.length === 1 && mesh?.isMesh && mesh.name.startsWith(`${o.name}:`)) { mesh.name = o.name; scene.add(mesh); scene.remove(o); } }
  return scene.children.length === 1 && scene.name === "" ? scene.children[0] : scene;
}
/** Boxes around trunk, head and legs, from the skin that hangs on their bones while the animal stands. */
export function boxes(model: THREE.Object3D): Box[] {
  const groups: [string, RegExp][] = [["trunk", /^(root|loin|pelvis|chest|foreScapula|foreHumerus|hindFemur|thigh|tail1$)/], ["head", /^(neck[23]|head|jaw|ear)/], ["neck", /^neck1/], ["forelegs", /^fore(Radius|Cannon|Pastern|Foot)/], ["hindlegs", /^hind(Tibia|Cannon|Pastern|Foot)|^(shin|foot)/]], out = new Map<string, THREE.Box3>(), p = new THREE.Vector3();
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || m.name !== "hide") return;
    const { position, skinIndex, skinWeight } = m.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      let best = 0; for (let c = 1; c < 4; c++) if (skinWeight.getComponent(i, c) > skinWeight.getComponent(i, best)) best = c;
      const bone = m.skeleton.bones[skinIndex.getComponent(i, best)].name, id = groups.find(([, r]) => r.test(bone))?.[0]; if (!id) continue;
      const box = out.get(id) ?? new THREE.Box3(); out.set(id, box.expandByPoint(p.fromBufferAttribute(position, i)));
    }
  });
  return [...out].map(([id, b]) => ({ id, min: flat(b.min.toArray()), max: flat(b.max.toArray()) }));
}
const steps = (data: Record<string, ClipData>) => Object.fromEntries(Object.entries(data).map(([name, d]) => [name, { seconds: round(d.seconds), ...(d.speed ? { speed: round(d.speed) } : {}), ...(d.stride ? { stride: round(d.stride) } : {}), ...(d.steps ? { feet: Object.fromEntries(Object.entries(d.steps).map(([leg, s]) => [leg, flat(s)])) } : {}) }]));
/** Places on bones where a game hangs a rider, a bridle or a sound. `at` counts from the bone. */
function sockets(plan: Plan, rig: Rig) {
  const { at } = headFrame(plan.head), on = (bone: string, p: readonly number[]) => ({ bone, at: flat(p.map((v, i) => v - rig.bones[rig.index[bone]].at[i])) }), middle = plan.trunk.reduce((a, b) => (Math.abs(b.z - 0.12) < Math.abs(a.z - 0.12) ? b : a));
  return { back: on("loin", [0, middle.top, middle.z]), mouth: on("head", at(1, -0.12, 0)), poll: on("head", at(0.05, 0.12, 0)) };
}
async function piece(p: Published, context: BuildContext): Promise<MadePiece> {
  const levels: THREE.Object3D[] = [], names = [0, 1, 2, 3].slice(0, p.bird ? 3 : 4);
  for (const level of names) levels.push(tidy((await context.load("bodies", p.key, `lod${level}`)).scene));
  const stone = p.style.photograph !== undefined, common = { key: p.key, title: p.title, family: p.family, model: levels[0], license: stone ? "MIT AND CC0-1.0" : "MIT", credit: stone ? "Moritz Brantner. Stone: Rock043S by ambientCG (CC0)" : "Moritz Brantner", tags: [p.style.id] };
  if (p.bird) {
    const rig = birdRig(p.bird), { clips, data } = birdClips(p.bird, rig);
    return { ...common, clips, levels: levels.slice(1).map((model, i) => ({ model, distance: [8, 25][i] })), collision: { boxes: boxes(levels[0]) }, data: { style: p.style.id, front: "+Z", span: round(p.bird.span * 2), clips: steps(data) } };
  }
  const plan = planOf(p), rig = rigOf(plan), { clips, data } = clipsOf(rig), hip = plan.hind.top.y, scale = Math.sqrt(hip / 1.2);
  return {
    ...common, clips, levels: levels.slice(1).map((model, i) => ({ model, distance: round([9, 22, 50][i] * scale, 10) })), collision: { boxes: boxes(levels[0]) },
    data: { style: p.style.id, species: p.kind!.name, ...(p.style.finish ? {} : { coat: p.beast!.coat, ...p.beast!.look }), front: "+Z", hip: round(hip), clips: steps(data), about: "Move the animal forward by `speed` metres a second while its clip runs. Each foot stands from the first to the second of its shares of the clip.", sockets: sockets(plan, rig) },
  };
}
export async function* pieces(context: BuildContext, only?: RegExp): AsyncIterable<MadePiece> {
  const there = new Set(context.keys("bodies"));
  for (const p of published) if ((!only || only.test(p.key)) && (there.has(p.key) || !process.env.KIT_PART)) yield await piece(p, context);
}
