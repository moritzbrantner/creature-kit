// Many animals in a few draw calls. The bones of every animal lie in one row of a texture, and each instance reads its own
// row. So a herd costs as much as its triangles, and every animal still has a pose of its own with its feet on the ground.
import * as THREE from "three";
import type { Rig } from "./rig.ts";

/** Writes one matrix of three rows for every bone: how it moves the skin from the rest pose into the world. */
export function palette(rig: Rig, turns: THREE.Quaternion[], root: { x: number; y: number; z: number }, waist: { x: number; y: number; z: number } | undefined, out: Float32Array, offset: number) {
  const { bones } = rig, n = bones.length, loin = rig.index.loin;
  if (work.length < n * 7) work = new Float64Array(n * 7);
  for (let i = 0; i < n; i++) {
    const b = bones[i], t = turns[i], o = i * 7, p = b.parent * 7;
    let qx = t.x, qy = t.y, qz = t.z, qw = t.w, x: number, y: number, z: number;
    if (b.parent < 0) { x = root.x; y = root.y; z = root.z; }
    else {
      const from = bones[b.parent].at, lx = i === loin && waist ? waist.x : b.at[0] - from[0], ly = i === loin && waist ? waist.y : b.at[1] - from[1], lz = i === loin && waist ? waist.z : b.at[2] - from[2];
      const ax = work[p], ay = work[p + 1], az = work[p + 2], aw = work[p + 3], ix = aw * lx + ay * lz - az * ly, iy = aw * ly + az * lx - ax * lz, iz = aw * lz + ax * ly - ay * lx, iw = -ax * lx - ay * ly - az * lz;
      x = work[p + 4] + ix * aw - iw * ax - iy * az + iz * ay; y = work[p + 5] + iy * aw - iw * ay - iz * ax + ix * az; z = work[p + 6] + iz * aw - iw * az - ix * ay + iy * ax;
      const bx = qx, by = qy, bz = qz, bw = qw; qx = ax * bw + aw * bx + ay * bz - az * by; qy = ay * bw + aw * by + az * bx - ax * bz; qz = az * bw + aw * bz + ax * by - ay * bx; qw = aw * bw - ax * bx - ay * by - az * bz;
    }
    work[o] = qx; work[o + 1] = qy; work[o + 2] = qz; work[o + 3] = qw; work[o + 4] = x; work[o + 5] = y; work[o + 6] = z;
    const xx = qx * qx, yy = qy * qy, zz = qz * qz, xy = qx * qy, xz = qx * qz, yz = qy * qz, wx = qw * qx, wy = qw * qy, wz = qw * qz, k = offset + i * 12, [cx, cy, cz] = b.at;
    const m = [1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy), 2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx), 2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy)];
    for (let r = 0; r < 3; r++) { out[k + r * 4] = m[r * 3]; out[k + r * 4 + 1] = m[r * 3 + 1]; out[k + r * 4 + 2] = m[r * 3 + 2]; out[k + r * 4 + 3] = (r === 0 ? x : r === 1 ? y : z) - m[r * 3] * cx - m[r * 3 + 1] * cy - m[r * 3 + 2] * cz; }
  }
}
let work = new Float64Array(0);

const head = /* glsl */ `#include <common>
uniform highp sampler2D crowdBones; attribute float slot; attribute vec4 skinIndex; attribute vec4 skinWeight;
mat4 crowdBone(float bone) { int x = int(bone + .5) * 3, y = int(slot + .5); return transpose(mat4(texelFetch(crowdBones, ivec2(x, y), 0), texelFetch(crowdBones, ivec2(x + 1, y), 0), texelFetch(crowdBones, ivec2(x + 2, y), 0), vec4(0., 0., 0., 1.))); }
mat4 crowdPose() { return crowdBone(skinIndex.x) * skinWeight.x + crowdBone(skinIndex.y) * skinWeight.y + crowdBone(skinIndex.z) * skinWeight.z + crowdBone(skinIndex.w) * skinWeight.w; }`;
export type Level = { object: THREE.Object3D; /** From this distance on. */ distance: number };
const nowhere = { x: 0, y: 0, z: 0 };
export class Crowd {
  readonly object = new THREE.Group(); private data: Float32Array; private texture: THREE.DataTexture; private wide: number; private at: Float32Array; private parts: { mesh: THREE.InstancedMesh; level: number; slots: THREE.InstancedBufferAttribute }[] = []; private distances: number[]; private shown: Uint8Array;
  /** `levels` are the files of one animal as `GLTFLoader` gives them, near ones first. */
  constructor(readonly rig: Rig, levels: Level[], readonly count: number) {
    this.wide = rig.bones.length * 3; this.data = new Float32Array(this.wide * 4 * count); this.at = new Float32Array(count * 3); this.shown = new Uint8Array(count).fill(1);
    this.texture = new THREE.DataTexture(this.data, this.wide, count, THREE.RGBAFormat, THREE.FloatType); this.texture.needsUpdate = true;
    this.distances = levels.map((l) => l.distance);
    levels.forEach((l, level) => { l.object.updateMatrixWorld(true); l.object.traverse((o) => {
      const from = o as THREE.SkinnedMesh; if (!from.isSkinnedMesh) return;
      // Bones are found by their names, because a file may hold them in another order.
      const names = from.skeleton.bones.map((b) => rig.index[b.name]), geometry = new THREE.BufferGeometry(), old = from.geometry.getAttribute("skinIndex"), joints = new Uint8Array(old.count * 4);
      for (let i = 0; i < old.count * 4; i++) { const to = names[old.getComponent(i >> 2, i & 3)]; if (to === undefined) throw new Error(`The rig has no bone ${from.skeleton.bones[old.getComponent(i >> 2, i & 3)]?.name}`); joints[i] = to; }
      for (const [name, a] of Object.entries(from.geometry.attributes)) if (name !== "skinIndex") geometry.setAttribute(name, a);
      geometry.setAttribute("skinIndex", new THREE.BufferAttribute(joints, 4)); geometry.setIndex(from.geometry.index);
      const slots = new THREE.InstancedBufferAttribute(new Float32Array(count), 1); slots.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute("slot", slots);
      const patch = <T extends THREE.Material>(m: T): T => { const c = m.clone() as T; c.onBeforeCompile = (s) => { s.uniforms.crowdBones = { value: this.texture }; s.vertexShader = s.vertexShader.replace("#include <common>", head).replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = mat3(crowdPose()) * objectNormal;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = (crowdPose() * vec4(transformed, 1.)).xyz;"); }; c.customProgramCacheKey = () => "crowd"; return c; };
      const material = from.material as THREE.MeshStandardMaterial, mesh = new THREE.InstancedMesh(geometry, patch(material), count), same = new THREE.Matrix4();
      for (let i = 0; i < count; i++) mesh.setMatrixAt(i, same);
      mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...(material.alphaTest ? { map: material.map, alphaTest: material.alphaTest } : {}) }));
      mesh.name = from.name; mesh.frustumCulled = false; mesh.count = 0; this.object.add(mesh); this.parts.push({ mesh, level, slots });
    }); });
  }
  pose(i: number, turns: THREE.Quaternion[], root: { x: number; y: number; z: number }, waist?: { x: number; y: number; z: number }) { this.at.set([root.x, root.y, root.z], i * 3); palette(this.rig, turns, nowhere, waist, this.data, i * this.wide * 4); }
  hide(i: number, hidden = true) { this.shown[i] = hidden ? 0 : 1; }
  /** Sends the poses to the graphics card and gives each animal the level that fits its distance. Fur and eyes of the near level are left out of shadows. */
  update(eye: { x: number; y: number; z: number }) {
    this.texture.needsUpdate = true;
    const level = new Uint8Array(this.count);
    for (let i = 0; i < this.count; i++) { const d = Math.hypot(this.at[i * 3] - eye.x, this.at[i * 3 + 1] - eye.y, this.at[i * 3 + 2] - eye.z); let l = 0; while (l + 1 < this.distances.length && d >= this.distances[l + 1]) l++; level[i] = l; }
    for (const p of this.parts) { let n = 0; for (let i = 0; i < this.count; i++) if (this.shown[i] && level[i] === p.level) { p.mesh.instanceMatrix.array.set(this.at.subarray(i * 3, i * 3 + 3), n * 16 + 12); p.slots.array[n++] = i; } p.mesh.count = n; p.mesh.visible = n > 0; p.slots.needsUpdate = p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.name === "fur" || p.mesh.name === "eyes") p.mesh.castShadow = false; }
  }
  dispose() { this.texture.dispose(); for (const p of this.parts) { (p.mesh.material as THREE.Material).dispose(); p.mesh.dispose(); } }
}
