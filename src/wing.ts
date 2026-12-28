// Wings: feathers or skin on the rays of an arm, and how they fold on the back, spread and beat.
import * as THREE from "three";
import { cross, type Surface, unit, type Vec } from "./flesh.ts";
import { hash, noise, step } from "./noise.ts";
import type { Plan, Wing } from "./quadruped.ts";
import type { Rig, Side } from "./rig.ts";

const V = (a: Vec) => new THREE.Vector3(...a), sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], lerp = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A wing for a body: `span` is the length of one wing, `at` its shoulder. */
export function wing(kind: Wing["kind"], at: Vec, span: number, thick = span * 0.045): Wing {
  const p = (x: number, y: number, z: number): Vec => [at[0] + x * span, at[1] + y * span, at[2] + z * span];
  if (kind === "feather") return {
    kind, arm: [at, p(0.18, 0.1, -0.1), p(0.42, 0.2, 0.06), p(0.6, 0.2, 0)], thick: [thick, thick * 0.72, thick * 0.55, thick * 0.26],
    rays: [{ on: 2, at: p(0.24, 0.12, -0.06), tip: p(0.18, 0.02, -0.5) }, { on: 2, at: p(0.36, 0.16, 0.02), tip: p(0.36, 0.05, -0.52) }, { on: 3, at: p(0.46, 0.2, 0.04), tip: p(0.6, 0.1, -0.52) }, { on: 3, at: p(0.53, 0.2, 0.02), tip: p(0.84, 0.14, -0.4) }, { on: 3, at: p(0.59, 0.2, 0), tip: p(1, 0.18, -0.2) }],
  };
  return {
    kind, arm: [at, p(0.16, 0.13, -0.12), p(0.4, 0.27, 0.06), p(0.44, 0.275, 0.04)], thick: [thick, thick * 0.7, thick * 0.56, thick * 0.4],
    rays: [{ on: 3, at: p(0.41, 0.27, 0.05), tip: p(0.98, 0.2, -0.05) }, { on: 3, at: p(0.41, 0.27, 0.045), tip: p(0.86, 0.12, -0.36) }, { on: 3, at: p(0.405, 0.268, 0.04), tip: p(0.62, 0.07, -0.54) }, { on: 3, at: p(0.4, 0.266, 0.04), tip: p(0.38, 0.05, -0.56) }],
  };
}

export type WingPart = { surface: Surface & { uv: Float32Array; colour: Float32Array }; bones: Uint8Array; weights: Float32Array };
const FEATHER = 4;
/** Collects feathers: strips that are arched along and across, with the picture of one of four feathers on each. */
export class Quills {
  private position: number[] = []; private normal: number[] = []; private uv: number[] = []; private colour: number[] = []; private index: number[] = []; private bones: number[] = [];
  add(base: Vec, dir: Vec, over: Vec, long: number, width: number, bone: number, segments: number, luck: number, shade: (along: number) => Vec, lift: (along: number) => number = () => 0, mirror = 1) {
    const across = unit(cross(over, dir)), up = unit(cross(dir, across)), from = this.position.length / 3, strip = Math.floor(luck * 3.999);
    for (let s = 0; s <= segments; s++) {
      const u = s / segments;
      for (const side of [-1, 0, 1]) {
        const w = side * width * 0.5, y = lift(u) - 0.05 * u * u * long - Math.abs(side) * width * 0.07, p = [0, 1, 2].map((c) => base[c] + dir[c] * long * u + across[c] * w + up[c] * y), q = unit([0, 1, 2].map((c) => up[c] + across[c] * side * 0.4) as Vec);
        this.position.push(p[0] * mirror, p[1], p[2]); this.normal.push(q[0] * mirror, q[1], q[2]); this.uv.push((strip + 0.5 + side * 0.48) / FEATHER, 0.005 + u * 0.99); this.colour.push(...shade(u), 1); this.bones.push(bone);
      }
    }
    for (let s = 0; s < segments; s++) for (const o of [0, 1]) { const a = from + s * 3 + o; if (mirror > 0) this.index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); else this.index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  }
  part(): WingPart {
    const n = this.bones.length, bones = new Uint8Array(n * 4), weights = new Float32Array(n * 4); this.bones.forEach((b, i) => { bones[i * 4] = b; weights[i * 4] = 1; });
    return { surface: { position: Float32Array.from(this.position), normal: Float32Array.from(this.normal), uv: Float32Array.from(this.uv), colour: Float32Array.from(this.colour), index: Uint32Array.from(this.index) }, bones, weights };
  }
}
/** Feathers in rows: the long ones on the rays, and coverts that lie over their quills like tiles. */
export function plumage(rig: Rig, wing: Wing, shade: (row: number, along: number, out: number, luck: number) => Vec, options: { detail?: number; seed?: number; quills?: Quills; /** Feathers in the longest row. */ count?: number } = {}): WingPart {
  const { detail = 1, seed = 1, quills = new Quills(), count: full = 24 } = options, { arm, rays } = wing, segments = detail === 1 ? 5 : detail > 0.4 ? 3 : 2;
  // Along the arm from elbow to the end of the hand, and the direction of a feather there, between those of the rays.
  const spots = rays.map((r) => r.at[0]), quill = (t: number): Vec => (t < 0.5 ? lerp(arm[1], arm[2], t * 2) : lerp(arm[2], arm[3], t * 2 - 1));
  const rows = [{ n: 1, share: 1, wide: 1, lift: 0 }, { n: 0.84, share: 0.52, wide: 1.1, lift: 0.012 }, { n: 0.84, share: 0.34, wide: 1.15, lift: 0.021 }, { n: 0.76, share: 0.22, wide: 1.2, lift: 0.029 }], span = rays.at(-1)!.tip[0] - arm[0][0];
  for (const mirror of [1, -1]) rows.forEach(({ n, share, wide, lift }, row) => {
    const count = Math.max(6, Math.round(n * full * (detail === 1 ? 1 : 0.4 + detail * 0.5)));
    for (let i = 0; i < count; i++) {
      const luck = hash(i, row, 5, seed), t = -0.32 + 1.32 * ((i + 0.5) / count), base = t < 0 ? lerp(arm[1], arm[0], -t * 1.9) : quill(t);
      let k = 0; while (k < rays.length - 2 && spots[k + 1] < base[0]) k++;
      const f = Math.min(1.05, Math.max(-0.6, (base[0] - spots[k]) / (spots[k + 1] - spots[k]))), a = sub(rays[k].tip, rays[k].at), b = sub(rays[k + 1].tip, rays[k + 1].at), dir = unit(lerp(unit(a), unit(b), f)), near = f < 0.5 ? k : k + 1;
      const long = (Math.hypot(...a) + (Math.hypot(...b) - Math.hypot(...a)) * f) * share * (0.96 + 0.08 * luck) * (t < 0 ? 1 + t * 0.7 : 1), width = (span * 1.35 / count) * wide * (0.8 + 0.25 * Math.min(1, Math.max(0, t)));
      quills.add(base, dir, [0, 1, 0], long, width, rig.index[`${t < -0.02 ? "wing1" : `ray${near + 1}`}${mirror > 0 ? "L" : "R"}`], segments, luck, (u) => shade(row, u, Math.max(0, t), luck), (u) => lift * span * 0.5 * (1 - u * 0.6) + 0.0016 * span * 0.7 * (i % 3) + thickness(u) * wing.thick[1] * 0.5, mirror);
    }
  });
  return quills.part();
}
const thickness = (u: number) => 1 - step(0, 0.5, u);

/** Skin between the fingers, from the last finger to the flank, hanging a little and cut in bows along its edge. */
export function web(rig: Rig, plan: Plan, shade: (across: number, along: number) => Vec, options: { detail?: number } = {}): WingPart {
  const { arm, rays } = plan.wings!, n = options.detail === 1 || !options.detail ? 9 : options.detail > 0.3 ? 5 : options.detail > 0.15 ? 3 : 2, position: number[] = [], uv: number[] = [], colour: number[] = [], index: number[] = [], bones: number[] = [], weights: number[] = [];
  // The last edge runs from the shoulder along the flank.
  const flank: Vec = [arm[0][0] * 1.05, arm[0][1] - 0.1 * (rays[0].tip[0] - arm[0][0]), arm[0][2] - 0.42 * (rays[0].tip[0] - arm[0][0])];
  const edges: { from: Vec; to: Vec; bone: string }[] = [...rays.map((r, i) => ({ from: r.at, to: r.tip, bone: `ray${i + 1}` })), { from: arm[1], to: lerp(rays.at(-1)!.tip, flank, 0.55), bone: "wing2" }, { from: arm[0], to: flank, bone: "chest" }];
  for (const mirror of [1, -1]) for (let e = 0; e + 1 < edges.length; e++) {
    const a = edges[e], b = edges[e + 1], start = position.length / 3, name = (q: string) => rig.index[q === "chest" ? q : `${q}${mirror > 0 ? "L" : "R"}`];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const u = i / n, v = j / n, bow = 1 - 0.2 * Math.sin(Math.PI * u) * v * v, p = lerp(lerp(a.from, a.to, v * bow), lerp(b.from, b.to, v * bow), u), sag = Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.1)) * 0.05 * (rays[0].tip[0] - arm[0][0]);
      const rib = Math.sin(v * Math.PI) * 0.03;
      position.push(p[0] * mirror, p[1] + rib * (1 - Math.sin(Math.PI * u)) + sag * 0.6, p[2]); uv.push((e + u) / (edges.length - 1), v); colour.push(...shade((e + u) / (edges.length - 1), v), 1); bones.push(name(a.bone), name(b.bone), 0, 0); weights.push(1 - u, u, 0, 0);
      if (i < n && j < n) { const o = start + i * (n + 1) + j; if (mirror > 0) index.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); else index.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(position), 3)); g.setIndex(index); g.computeVertexNormals();
  return { surface: { position: Float32Array.from(position), normal: g.getAttribute("normal").array as Float32Array, uv: Float32Array.from(uv), colour: Float32Array.from(colour), index: Uint32Array.from(index) }, bones: Uint8Array.from(bones), weights: Float32Array.from(weights) };
}

/** Pictures of four feathers side by side, quill at the top: lightness and cover. */
export function feathers(size = 512): Uint8Array {
  const out = new Uint8Array(size * size * 4), w = size / FEATHER;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const strip = Math.floor(x / w), u = ((x + 0.5) % w) / w * 2 - 1, v = (y + 0.5) / size, lean = 0.12 * (strip % 2 ? 1 : -1), c = u - lean * Math.sin(v * 3), side = c < 0 ? 0.82 : 1;
    const half = 0.93 * side * step(0, 0.1, v) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.72) / 0.28) ** 2.4)), barb = v * 90 - Math.abs(c) * 22 + strip * 3.1, split = hash(Math.floor(barb / 9), strip, c < 0 ? 1 : 2, 4) > 0.86 && v > 0.45 ? step(0.55, 0.9, Math.abs(c) / side) * (Math.abs((barb / 9) % 1 - 0.5) < 0.12 ? 1 : 0) : 0;
    const cover = Math.min(1, Math.max(0, (half - Math.abs(c)) * w * 0.5 + 0.5)) * (1 - split), shaft = Math.exp(-((c * w * 0.5) ** 2) / (3 + 5 * (1 - v))), light = Math.min(1, 0.72 + 0.1 * Math.sin(barb * 2) + 0.16 * shaft - 0.14 * step(0.6, 1, Math.abs(c) / Math.max(0.01, half)) + (hash(Math.floor(barb), strip, 0, 7) - 0.5) * 0.12);
    const k = 255 * light ** (1 / 1.5), o = (y * size + x) * 4; out.set([k, k, k, cover * 255], o);
  }
  return out;
}

/** The skin of a wing as a picture: folds between the fingers and vessels that branch towards the edge. */
export function veins(size = 1024): Uint8Array {
  const light = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * 5, v = y / size, near = Math.abs(u - Math.round(u)); light[y * size + x] = 0.68 + 0.1 * noise(u * 9, v * 26, 0.5, 3) + 0.07 * noise(u * 40, v * 60, 0.5, 5) - 0.16 * Math.exp(-near * 16) + 0.05 * Math.sin(v * 60 + noise(u * 4, v * 5, 0.5, 8) * 6) * step(0.02, 0.3, near); }
  const draw = (x: number, y: number, a: number, r: number, left: number, seed: number) => {
    for (let i = 0; i < left; i++) {
      a += (hash(i, seed, 1) - 0.5) * 0.22; a += (Math.PI / 2 - a) * 0.03; x += Math.cos(a) * 2; y += Math.sin(a) * 2; r *= 0.996;
      if (x < 0 || y < 0 || x >= size || y >= size || r < 0.4) return;
      for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) { const px = Math.round(x + j), py = Math.round(y + k); if (px < 0 || py < 0 || px >= size || py >= size) continue; const d = Math.hypot(px - x, py - y) / r; if (d < 1) { const o = py * size + px; light[o] = Math.min(light[o], 0.42 + 0.3 * d * d); } }
      if (hash(i, seed, 2) > 0.975) draw(x, y, a + (hash(i, seed, 3) > 0.5 ? 0.6 : -0.6), r * 0.7, left - i, seed * 3 + i);
    }
  };
  for (let i = 0; i < 26; i++) draw(((Math.floor(i / 5.2) + 0.12 + 0.76 * hash(i, 1, 9)) / 5) * size, hash(i, 2, 9) * size * 0.35, Math.PI / 2 + (hash(i, 3, 9) - 0.5) * 0.9, 3.4, 460, i + 3);
  const out = new Uint8Array(size * size * 3); light.forEach((l, i) => out.fill(255 * Math.min(1, Math.max(0, l)) ** (1 / 1.8), i * 3, i * 3 + 3)); return out;
}

/** Turns of all bones of the wings for a fold from 0 (on the back) to 1 (spread) and a beat in degrees. */
export function carryWings(rig: Rig, open: number, beat: number, out: THREE.Quaternion[]) {
  const wing = rig.plan.wings; if (!wing) return;
  const { arm, rays } = wing, ease = open * open * (3 - 2 * open);
  for (const side of ["L", "R"] as Side[]) {
    const m = side === "L" ? 1 : -1, flip = (v: Vec): Vec => [v[0] * m, v[1], v[2]];
    // Folded: the upper arm runs back along the ribs, the forearm forward again, and hand and rays lie back over the rump.
    const back = wing.kind === "feather" ? { arm: [[0.16, 0.1, -1], [0.05, 0.34, 1], [0.05, -0.12, -1]] as Vec[], ray: (i: number): Vec => (rays[i].on === 2 ? [0.1 - i * 0.05, -0.3 + i * 0.14, -1] : [-0.02 - i * 0.02, -0.16 + i * 0.03, -1]) } : { arm: [[0.3, 0.45, -1], [0.12, 0.62, 1], [0.06, 0.2, -1]] as Vec[], ray: (i: number): Vec => [0.02 + i * 0.05, -0.1 - i * 0.12, -1] };
    const world = new Map<number, THREE.Quaternion>([[rig.index.chest, new THREE.Quaternion()]]);
    const turn = (name: string, rest: Vec, folded: Vec) => {
      const i = rig.index[`${name}${side}`], r = V(flip(unit(rest))), f = V(flip(unit(folded)));
      // The upper side of the spread wing looks out from the flank when it is folded.
      const basis = (z: THREE.Vector3, n: THREE.Vector3) => { const x = new THREE.Vector3().crossVectors(n, z).normalize(); return new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z); };
      const shut = new THREE.Quaternion().setFromRotationMatrix(basis(f, new THREE.Vector3(m, 0.25, 0)).multiply(basis(r, new THREE.Vector3(0, 1, 0)).transpose()));
      const lag = name === "wing1" ? 1 : name === "wing2" ? 0.85 : name === "wing3" ? 0.6 : 0.5, q = shut.slerp(new THREE.Quaternion(), ease).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), m * beat * lag * ease * (Math.PI / 180)));
      world.set(i, q); out[i].copy(world.get(rig.bones[i].parent)!.clone().invert().multiply(q));
    };
    [0, 1, 2].forEach((k) => turn(`wing${k + 1}`, sub(arm[k + 1], arm[k]), back.arm[k]));
    rays.forEach((r, i) => turn(`ray${i + 1}`, sub(r.tip, r.at), back.ray(i)));
  }
}
