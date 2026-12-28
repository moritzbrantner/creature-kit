// The gaits and habits of an animal as clips that repeat, for engines that play files. Each clip runs on the spot. Its data
// says how fast the animal moves with it and when each foot is down, so that a game can move it without sliding.
import * as THREE from "three";
import { type BirdPlan, birdPose, type Wingbeat } from "./bird.ts";
import { cruise, type GaitName, straight, strideLength } from "./gait.ts";
import { step } from "./noise.ts";
import { type Mood, type Pose, Walker } from "./pose.ts";
import { type Leg, legs, type Rig } from "./rig.ts";

export type ClipData = { seconds: number; /** Metres a second and metres a turn of the clip. */ speed: number; stride: number; /** For each foot, when it comes down and when it lifts, as shares of the clip. */ steps?: Record<Leg, [number, number]> };
/** Leaves out every key that its neighbours already tell, up to `most` radians or metres. */
function sparse(times: Float32Array, values: Float32Array, size: number, most: number) {
  const n = times.length, keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const off = (a: number, b: number, i: number) => {
    const t = (times[i] - times[a]) / (times[b] - times[a]), q = Array.from({ length: size }, (_, c) => values[a * size + c] + (values[b * size + c] - values[a * size + c]) * t);
    if (size === 3) return Math.hypot(...q.map((v, c) => v - values[i * 3 + c]));
    const l = Math.hypot(...q), dot = q.reduce((sum, v, c) => sum + (v / l) * values[i * 4 + c], 0); return 2 * Math.acos(Math.min(1, Math.abs(dot)));
  };
  const cut = (a: number, b: number) => { let far = most, at = -1; for (let i = a + 1; i < b; i++) { const d = off(a, b, i); if (d > far) { far = d; at = i; } } if (at > 0) { keep[at] = 1; cut(a, at); cut(at, b); } };
  cut(0, n - 1);
  const rows = Array.from(keep.keys()).filter((i) => keep[i]);
  return { times: Float32Array.from(rows, (i) => times[i]), values: Float32Array.from(rows.flatMap((i) => Array.from(values.subarray(i * size, i * size + size)))) };
}
const lerp = (a: Pose, b: Pose, t: number): Pose => ({ turns: a.turns.map((q, i) => q.clone().slerp(b.turns[i], t)), root: a.root.clone().lerp(b.root, t), waist: a.waist.clone().lerp(b.waist, t) });
export function clip(rig: Rig, name: string, seconds: number, frames: number, pose: (t: number) => Pose, loose = 1) {
  const times = Float32Array.from({ length: frames + 1 }, (_, i) => (i / frames) * seconds), poses = Array.from(times, (t, i) => pose(i === frames ? 0 : t)), tracks: THREE.KeyframeTrack[] = [];
  const add = (Kind: typeof THREE.QuaternionKeyframeTrack | typeof THREE.VectorKeyframeTrack, path: string, values: Float32Array, size: number, most: number) => { const k = sparse(times, values, size, most * loose); tracks.push(new Kind(path, k.times as unknown as number[], k.values as unknown as number[])); };
  rig.bones.forEach((b, i) => {
    const values = new Float32Array((frames + 1) * 4); let last: THREE.Quaternion | undefined, moves = false;
    poses.forEach((p, f) => { const q = p.turns[i].clone(); if (last && last.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); if (Math.abs(q.w) < 0.999999) moves = true; values.set([q.x, q.y, q.z, q.w], f * 4); last = q; });
    // Legs carry the feet, so they are kept closer than ears and tails.
    if (moves) add(THREE.QuaternionKeyframeTrack, `${b.name}.quaternion`, values, 4, /^(fore|hind)|loin|pelvis|chest|root/.test(b.name) ? 0.0016 : 0.006);
  });
  add(THREE.VectorKeyframeTrack, "root.position", Float32Array.from(poses.flatMap((p) => p.root.toArray())), 3, 0.0008);
  if (rig.index.loin !== undefined) add(THREE.VectorKeyframeTrack, "loin.position", Float32Array.from(poses.flatMap((p) => p.waist.toArray())), 3, 0.0008);
  return new THREE.AnimationClip(name, seconds, tracks);
}
export function clipsOf(rig: Rig) {
  const walker = new Walker(rig), { hip } = walker, clips: THREE.AnimationClip[] = [], data: Record<string, ClipData> = {};
  const gait = (name: GaitName, speed = cruise(name, hip), title: string = name) => {
    const track = straight(hip, speed, 8), stride = strideLength(speed, hip), seconds = stride / speed, from = Math.ceil(1 / seconds) * seconds;
    const steps = Object.fromEntries(legs.map((leg) => { const s = track.steps[leg].find((q) => q.on >= from - 1e-6)!; return [leg, [((s.on - from) / seconds) % 1, ((s.off - from) / seconds) % 1]]; })) as Record<Leg, [number, number]>;
    clips.push(clip(rig, title, seconds, Math.max(32, Math.round(seconds * 48)), (t) => { const p = walker.pose(track, from + t, { clock: 0 }); p.root.z -= track.distance(from + t); return p; }));
    data[title] = { seconds, speed, stride, steps };
  };
  const still = (name: string, seconds: number, mood: (t: number) => Mood) => {
    const track = straight(hip, 0, 60), at = (t: number) => walker.pose(track, 1, { mood: mood(t), clock: t }), fade = Math.min(1.2, seconds * 0.25);
    // The end passes into the beginning.
    clips.push(clip(rig, name, seconds, Math.round(seconds * 12), (t) => (t > seconds - fade ? lerp(at(t), at(t - seconds), (t - seconds + fade) / fade) : at(t)))); data[name] = { seconds, speed: 0, stride: 0 };
  };
  const wave = (t: number, a: number, b: number) => { const f = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); }; return f((t - a) / 0.7) - f((t - b) / 0.9); };
  still("idle", 8, (t) => ({ look: 26 * wave(t, 2, 4.5) - 18 * wave(t, 5, 6.6), jaw: 0 }));
  still("alert", 5, (t) => ({ raise: 14, ears: -14, look: 22 * wave(t, 1.6, 3.4), tail: 0.4 }));
  still("graze", 7, (t) => ({ graze: 1, jaw: 9, look: 9 * Math.sin((t / 7) * Math.PI * 2) }));
  gait("walk"); gait("trot"); gait("canter"); gait("gallop");
  if (rig.plan.wings) {
    const smooth = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
    still("wings-stretch", 6, (t) => ({ wings: smooth((t - 0.6) / 1.3) - smooth((t - 3.6) / 1.2), beat: 10 * Math.sin(t * 2), raise: 10 }));
    still("wings-beat", 1.25, (t) => ({ wings: 1, beat: 6 + 34 * Math.sin((t / 1.25) * Math.PI * 2), raise: 8 }));
  }
  return { clips, data };
}

/** Clips of a bird. It stands on the origin, and in the air its hips keep their height above it. */
export function birdClips(b: BirdPlan, rig: Rig) {
  const at = (o: Wingbeat): Pose => ({ turns: birdPose(b, rig, o), root: new THREE.Vector3(), waist: new THREE.Vector3() }), wave = (t: number, a: number, e: number) => step(a, a + 0.12, t) - step(e, e + 0.12, t), beat = 1 / 5.4;
  const clips = [
    clip(rig, "perch", 6, 90, (t) => at({ air: 0, beats: 0, effort: 0, look: 55 * wave(t, 1, 2.6) - 70 * wave(t, 3.4, 5) })),
    clip(rig, "peck", 2.4, 60, (t) => at({ air: 0, beats: 0, effort: 0, peck: step(0.1, 0.6, t) - step(1.6, 2.2, t) + 0.12 * Math.sin(t * 17) * (step(0.6, 0.8, t) - step(1.3, 1.5, t)) })),
    clip(rig, "fly", beat, 16, (t) => at({ air: 1, beats: t / beat, effort: 1 })),
    clip(rig, "glide", 3, 30, (t) => at({ air: 1, beats: 0, effort: 0, bank: 0.12 * Math.sin((t / 3) * Math.PI * 2) })),
  ];
  const data: Record<string, ClipData> = Object.fromEntries(clips.map((c) => [c.name, { seconds: c.duration, speed: c.name === "fly" || c.name === "glide" ? 9 : 0, stride: 0 }]));
  return { clips, data };
}
