// Animals for a scene: files of the kit as crowds, posed by the kit's own systems.
import type { Stage } from "@moritzbrantner/asset-kit-core/stage";
import * as THREE from "three";
import { find, planOf } from "../src/beasts.ts";
import { type BirdPlan, birdPose, birdRig, birds } from "../src/bird.ts";
import { Crowd, type Level } from "../src/crowd.ts";
import type { Flock } from "../src/flock.ts";
import type { Track } from "../src/gait.ts";
import type { Herd, Member } from "../src/herd.ts";
import { type Ground, type Mood, Walker } from "../src/pose.ts";
import { rigOf } from "../src/rig.ts";

async function levelsOf(stage: Stage, key: string, near = 0): Promise<Level[]> {
  const { files } = stage.piece(key), use = files.slice(Math.min(near, files.length - 1));
  return Promise.all(use.map(async (f, i) => ({ object: (await stage.load(key, f.level)).scene, distance: i ? f.distance ?? 0 : 0 })));
}
/** Animals of any kinds, each with its number in a herd. All of one key are drawn together. */
export class Stock {
  readonly object = new THREE.Group(); readonly hips: number[]; private groups: { crowd: Crowd; walker: Walker; who: number[] }[] = [];
  private constructor(readonly keys: string[]) { this.hips = keys.map((k) => planOf(find(k)).hind.top.y); }
  static async of(stage: Stage, keys: string[], near = 0) {
    const stock = new Stock(keys);
    await Promise.all([...new Set(keys)].map(async (key) => { const rig = rigOf(planOf(find(key))), who = keys.flatMap((k, i) => (k === key ? [i] : [])), crowd = new Crowd(rig, await levelsOf(stage, key, near), who.length); stock.groups.push({ crowd, walker: new Walker(rig), who }); stock.object.add(crowd.object); }));
    return stock;
  }
  /** One member of a herd for each animal. The young go with their mothers. */
  members(mothers: Record<number, number> = {}): Member[] { return this.hips.map((hip, i) => ({ hip, ...(mothers[i] === undefined ? {} : { mother: mothers[i] }) })); }
  walk(time: number, eye: THREE.Vector3, tracks: Track[], options: { ground?: Ground; lips?: Ground; mood?(i: number): Mood }) {
    for (const { crowd, walker, who } of this.groups) { who.forEach((i, slot) => { const p = walker.pose(tracks[i], time, { ground: options.ground, lips: options.lips, mood: options.mood?.(i) }); crowd.pose(slot, p.turns, p.root, p.waist); }); crowd.update(eye); }
  }
  herd(time: number, eye: THREE.Vector3, herd: Herd, ground: Ground, lips?: Ground) { this.walk(time, eye, herd.tracks, { ground, lips, mood: (i) => herd.mood(i, time) }); }
  dispose() { for (const g of this.groups) g.crowd.dispose(); }
}
export class Birds {
  readonly object: THREE.Object3D; private constructor(readonly plan: BirdPlan, private crowd: Crowd) { this.object = crowd.object; }
  static async of(stage: Stage, name: keyof typeof birds, count: number) { const plan = birds[name]; return new Birds(plan, new Crowd(birdRig(plan), await levelsOf(stage, `bird.${name}`), count)); }
  private place = new THREE.Vector3(); private turn = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0);
  fly(time: number, eye: THREE.Vector3, flock: Flock) {
    for (let i = 0; i < flock.count; i++) { const q = flock.bird(i, time), turns = birdPose(this.plan, this.crowd.rig, flock.beat(i, time)); turns[0].premultiply(this.turn.setFromAxisAngle(this.up, q.heading)); this.crowd.pose(i, turns, this.place.set(...q.at)); }
    this.crowd.update(eye);
  }
}
