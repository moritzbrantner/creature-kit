// Pasture round a scene: grass, trodden earth, a pool if there is one, trees and hills behind. After village-kit's
// site/field.ts and site/settlement.ts (MIT).
import { random } from "@moritzbrantner/asset-kit-core";
import type { Stage } from "@moritzbrantner/asset-kit-core/stage";
import * as THREE from "three";
import type { Ground } from "../src/pose.ts";
import { noise3, smooth } from "./noise.ts";
import { type Cover, grass, terrain, type Tree, woods } from "./terrain.ts";

export type Point = [number, number];
export type Pool = { at: Point; radius: number; /** How far the shore swings in and out. */ wild?: number; seed?: number };
/** Metres from the shore: negative in the water. */
export const shore = (p: Pool, x: number, z: number) => { const dx = x - p.at[0], dz = z - p.at[1], a = Math.atan2(dz, dx), w = p.wild ?? 0.18, s = p.seed ?? 1; return Math.hypot(dx, dz) - p.radius * (1 + w * (noise3(Math.cos(a) * 1.3 + 5, s, Math.sin(a) * 1.3 + 5, 81) - 0.5) * 2 + w * 0.35 * (noise3(Math.cos(a) * 4 + 5, s, Math.sin(a) * 4 + 5, 82) - 0.5) * 2); };
/** Level in the middle and hills on the horizon, with a hollow for the pool. Its water stands at 0. */
export function land(seed: number, relief = 1, pool?: Pool): Ground {
  return (x, z) => {
    const d = Math.hypot(x, z), near = (noise3(x / 5.5, seed, z / 5.5, 50) - 0.5) * 0.36 * relief + (noise3(x / 17, seed, z / 17, 53) - 0.5) * 1.5 * relief + (noise3(x / 1.7, seed, z / 1.7, 54) - 0.5) * 0.045, far = (noise3(x / 40, seed, z / 40, 51) - 0.5) * 6 * smooth(14, 80, d) + smooth(90, 420, d) * (18 + noise3(x / 130, seed, z / 130, 52) * 60);
    if (!pool) return near + far;
    const s = shore(pool, x, z), bank = s < 0 ? -0.75 * smooth(0, -3.2, s) - 0.02 * smooth(0, -0.4, s) : 0.05 * smooth(0, 0.5, s) + 0.55 * smooth(0.2, 9, s);
    return bank + (near + far) * smooth(0.5, 9, s) + (s > 0 ? 0.25 * smooth(3, 14, s) : 0);
  };
}
export type FieldOptions = {
  /** 0 to 1: earth that feet have laid bare. */ bare?(x: number, z: number): number; keepOff?(x: number, z: number): boolean; pool?: Pool;
  /** Metres round the middle that stay free of trees. */ clear?: number; seed?: number; /** Where the viewer stands, and what the viewer looks at. */ from: Point; look?: Point; cards?: number; blades?: number; tall?: number; trees?: number; /** Grass on every side, for a scene that travels. */ around?: boolean; /** Trees at chosen places. */ planted?: { key: string; at: Point; size?: number }[];
};
const levelAt = (stage: Stage, key: string, d: number) => { const { files } = stage.piece(key); return files.findLast((f, i) => (f.distance ?? (f.level === "impostor" ? Infinity : i * 32)) <= d)?.level ?? "lod0"; };
/** Many copies of one level of a piece in a few draw calls. */
export async function copies(stage: Stage, key: string, level: string, places: THREE.Matrix4[]) {
  const group = new THREE.Group(), { scene } = await stage.load(key, level); scene.updateMatrixWorld(true);
  scene.traverse((o) => { const from = o as THREE.Mesh; if (!from.isMesh) return; const mesh = new THREE.InstancedMesh(from.geometry, from.material, places.length), m = new THREE.Matrix4(); places.forEach((p, i) => mesh.setMatrixAt(i, m.multiplyMatrices(p, from.matrixWorld))); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); });
  group.name = key; return group;
}
export async function field(stage: Stage, ground: Ground, o: FieldOptions) {
  const object = new THREE.Group(), seed = o.seed ?? 1, r = random(`field/${seed}`), clear = o.clear ?? 24, look = o.look ?? [0, 0], l = Math.hypot(look[0] - o.from[0], look[1] - o.from[1]) || 1, ahead: Point = [(look[0] - o.from[0]) / l, (look[1] - o.from[1]) / l];
  const wet = (x: number, z: number) => (o.pool ? shore(o.pool, x, z) : 99);
  const cover: Cover = (x, z, steep) => {
    const wide = noise3(x * 0.11, 3, z * 0.11, 21), fine = noise3(x * 0.7, 5, z * 0.7, 22), rock = smooth(0.95, 1.5, steep + (fine - 0.5) * 0.3), s = wet(x, z) + (fine - 0.5) * 0.9 + (noise3(x * 2.1, 6, z * 2.1, 23) - 0.5) * 0.35, mud = smooth(0.75, 0.15, s), dirt = Math.max(o.bare?.(x, z) ?? 0, smooth(0.62, 0.76, wide * 0.5 + fine * 0.5) * 0.5, smooth(2.2, 0.6, s) * 0.9) * (1 - mud), forest = smooth(0.55, 0.7, wide * 0.4 + 0.6 * noise3(x * 0.017, seed, z * 0.017, 31)) * smooth(60, 110, Math.hypot(x, z)) * (1 - dirt) * (1 - mud);
    return [forest * (1 - rock), dirt * (1 - rock), rock, mud * (1 - rock)];
  };
  object.add(await terrain(ground, { cover, near: 44 }));
  const off = (x: number, z: number) => wet(x, z) < 0.12 || (o.keepOff?.(x, z) ?? false);
  object.add(grass(ground, cover, o.around ? look : [o.from[0] + ahead[0] * 6, o.from[1] + ahead[1] * 6], { count: o.blades ?? 9000, cards: o.cards ?? 42_000, ...(o.around ? { reach: 30, far: 60 } : { reach: 13, eye: o.from, ahead, far: 72 }), seed, keepOff: off, tall: () => o.tall ?? 0.7, rank: (x, z) => { const s = wet(x, z), reeds = noise3(x * 0.3, 8, z * 0.3, 24); return s < 1.6 ? smooth(0.62, 0.8, reeds) * 0.8 : 0; } }));
  const sets = new Map<string, THREE.Matrix4[]>(), up = new THREE.Vector3(0, 1, 0), stand: Point[] = [];
  const plant = (key: string, x: number, z: number, size: number) => { stand.push([x, z]); const k = `${key}|${levelAt(stage, key, Math.hypot(x - o.from[0], z - o.from[1]) / 2.4)}`; sets.set(k, [...(sets.get(k) ?? []), new THREE.Matrix4().compose(new THREE.Vector3(x, ground(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(up, r() * 7), new THREE.Vector3().setScalar(size))]); };
  for (const p of o.planted ?? []) plant(p.key, ...p.at, p.size ?? 1);
  for (let i = 0; i < 900 && stand.length < (o.trees ?? 16) + (o.planted?.length ?? 0); i++) {
    const a = r() * 7, d = clear + 46 * r(), x = Math.cos(a) * d, z = Math.sin(a) * d, s = Math.abs((x - o.from[0]) * ahead[1] - (z - o.from[1]) * ahead[0]), t = (x - o.from[0]) * ahead[0] + (z - o.from[1]) * ahead[1];
    if ((t > -4 && t < l + clear * 0.6 && s < 5 + t * 0.6) || off(x, z) || wet(x, z) < 3 || (o.bare?.(x, z) ?? 0) > 0.3 || stand.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6)) continue;
    plant(r.pick(["tree.oak", "tree.birch", "tree.apple", "tree.pear", "bush.hawthorn-1", "bush.elder-1"]), x, z, r.range(0.85, 1.2));
  }
  for (const g of await Promise.all([...sets].map(([k, places]) => copies(stage, ...(k.split("|") as [string, string]), places)))) object.add(g);
  const far: Tree[] = [];
  for (let i = 0; i < 12_000 && far.length < 1600; i++) { const a = r() * 7, d = 84 + 330 * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d; if (r() > 0.03 + smooth(0.44, 0.54, noise3(x * 0.017, seed, z * 0.017, 31))) continue; const conifer = r() < 0.35; far.push({ x, z, size: conifer ? r.range(12, 20) : r.range(9, 15), conifer }); }
  object.add(woods(ground, far, seed));
  object.traverse((q) => { q.userData.guide = true; });
  return { object, stand };
}
