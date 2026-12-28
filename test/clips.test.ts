import { expect, test } from "bun:test";
import * as THREE from "three";
import { clipsOf } from "../src/clips.ts";
import { boneOf, type Leg, legs, rigOf, skeletonOf } from "../src/rig.ts";
import { griffin } from "../src/creatures.ts";
import { horse } from "../src/species/horse.ts";
import { wolf } from "../src/species/wolf.ts";

for (const [name, plan] of Object.entries({ horse, wolf, griffin })) test(`${name}: clips repeat without a jump, and at their own speed the feet stay put`, () => {
  const rig = rigOf(plan), { clips, data } = clipsOf(rig), hip = plan.hind.top.y;
  expect(clips.map((c) => c.name)).toEqual(expect.arrayContaining(["idle", "alert", "graze", "walk", "trot", "canter", "gallop"]));
  for (const clip of clips) {
    for (const t of clip.tracks) { const n = t.getValueSize(), a = t.values.slice(0, n), b = t.values.slice(-n); if (n === 4) expect(Math.abs(a.reduce((s, v, i) => s + v * b[i], 0))).toBeCloseTo(1, 4); else a.forEach((v, i) => expect(b[i]).toBeCloseTo(v, 4)); }
    const { speed, seconds, steps } = data[clip.name]; if (!steps) continue;
    // Played the way an engine plays it: a mixer on bones, moved ahead at the speed that the data names.
    const sk = skeletonOf(rig), holder = new THREE.Group(); holder.add(sk.root); const mixer = new THREE.AnimationMixer(holder); mixer.clipAction(clip).play();
    let slip = 0; const held = new Map<Leg, THREE.Vector3>(), size = plan.foot;
    for (let k = 0; k < 60; k++) {
      const t = (k / 60) * seconds; mixer.setTime(t); holder.updateMatrixWorld(true);
      for (const leg of legs) {
        const [on, off] = steps[leg], u = (((t / seconds - on) % 1) + 1) % 1, stay = (((off - on) % 1) + 1) % 1, end = leg.slice(0, 4) as "fore" | "hind";
        if (u > stay - 0.02 || u < 0.02) { held.delete(leg); continue; }
        const kind = (end === "fore" && size.front) || size.kind, toe = new THREE.Vector3(0, -plan[end].foot.y, size[end][1] * (kind === "hoof" ? 0.56 : 0.5)).applyMatrix4(sk.bones[rig.index[boneOf(end, "foot", leg.slice(4) as "L")]].matrixWorld); toe.z += t * speed;
        const h = held.get(leg); if (h) slip = Math.max(slip, h.distanceTo(toe)); else held.set(leg, toe);
      }
    }
    if (process.env.SHOW) console.log(name, clip.name, "slip mm", (slip * 1000).toFixed(1), "speed", speed.toFixed(2), "seconds", seconds.toFixed(2));
    expect(slip).toBeLessThan(0.03 * hip);
  }
});
