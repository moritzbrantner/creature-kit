import { expect, test } from "bun:test";
import * as THREE from "three";
import { palette } from "../src/crowd.ts";
import { straight } from "../src/gait.ts";
import { apply, Walker } from "../src/pose.ts";
import { rigOf, skeletonOf } from "../src/rig.ts";
import { griffin } from "../src/creatures.ts";

test("a crowd's bone table moves every point as a three.js skeleton does", () => {
  const rig = rigOf(griffin), walker = new Walker(rig), pose = walker.pose(straight(walker.hip, 3), 1.37, { ground: (x, z) => 0.2 * Math.sin(z), mood: { wings: 0.6, beat: 20, look: 30 } }), sk = skeletonOf(rig);
  apply(rig, sk.bones, pose); sk.root.updateMatrixWorld(true); sk.skeleton.update();
  const out = new Float32Array(rig.bones.length * 12); palette(rig, pose.turns, pose.root, pose.waist, out, 0);
  let worst = 0;
  rig.bones.forEach((_, b) => { for (const p of [[0, 0, 0], [1, 1.5, -0.7]]) { const v = new THREE.Vector3(...p as [number, number, number]).applyMatrix4(new THREE.Matrix4().fromArray(sk.skeleton.boneMatrices!, b * 16)), o = b * 12; for (let r = 0; r < 3; r++) worst = Math.max(worst, Math.abs(out[o + r * 4] * p[0] + out[o + r * 4 + 1] * p[1] + out[o + r * 4 + 2] * p[2] + out[o + r * 4 + 3] - v.getComponent(r))); } });
  expect(worst).toBeLessThan(1e-5);
});
