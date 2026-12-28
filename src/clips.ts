// The gaits and habits of an animal as clips that repeat, for engines that play files. Each clip runs on the spot. Its data
// says how fast the animal moves with it and when each foot is down, so that a game can move it without sliding.
import * as THREE from "three";
import { cruise, dutyFactor, type GaitName, straight, strideLength } from "./gait.ts";
import { type Mood, type Pose, Walker } from "./pose.ts";
import { type Leg, legs, type Rig } from "./rig.ts";

export type ClipData = { seconds: number; /** Metres a second and metres a turn of the clip. */ speed: number; stride: number; /** For each foot, when it comes down and when it lifts, as shares of the clip. */ steps?: Record<Leg, [number, number]> };
const lerp = (a: Pose, b: Pose, t: number): Pose => ({ turns: a.turns.map((q, i) => q.clone().slerp(b.turns[i], t)), root: a.root.clone().lerp(b.root, t), waist: a.waist.clone().lerp(b.waist, t) });
function clip(rig: Rig, name: string, seconds: number, frames: number, pose: (t: number) => Pose) {
  const times = Float32Array.from({ length: frames + 1 }, (_, i) => (i / frames) * seconds), poses = Array.from(times, (t, i) => pose(i === frames ? 0 : t)), tracks: THREE.KeyframeTrack[] = [];
  rig.bones.forEach((b, i) => {
    const values = new Float32Array((frames + 1) * 4); let last: THREE.Quaternion | undefined, moves = false;
    poses.forEach((p, f) => { const q = p.turns[i].clone(); if (last && last.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); if (Math.abs(q.w) < 0.999999) moves = true; values.set([q.x, q.y, q.z, q.w], f * 4); last = q; });
    if (moves) tracks.push(new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times as unknown as number[], values as unknown as number[]));
  });
  tracks.push(new THREE.VectorKeyframeTrack("root.position", times as unknown as number[], poses.flatMap((p) => [p.root.x, p.root.y, p.root.z])), new THREE.VectorKeyframeTrack("loin.position", times as unknown as number[], poses.flatMap((p) => p.waist.toArray())));
  return new THREE.AnimationClip(name, seconds, tracks);
}
export function clipsOf(rig: Rig, options: { winged?: boolean } = {}) {
  const walker = new Walker(rig), { hip } = walker, clips: THREE.AnimationClip[] = [], data: Record<string, ClipData> = {};
  const gait = (name: GaitName, speed = cruise(name, hip), title: string = name) => {
    const track = straight(hip, speed, 8), stride = strideLength(speed, hip), seconds = stride / speed, from = Math.ceil(1 / seconds) * seconds, duty = dutyFactor(speed, hip);
    const steps = Object.fromEntries(legs.map((leg) => { const s = track.steps[leg].find((q) => q.on >= from - 1e-6)!; return [leg, [((s.on - from) / seconds) % 1, ((s.off - from) / seconds) % 1]]; })) as Record<Leg, [number, number]>;
    clips.push(clip(rig, title, seconds, Math.max(24, Math.round(seconds * 30)), (t) => { const p = walker.pose(track, from + t, { clock: 0 }); p.root.z -= track.distance(from + t); return p; }));
    data[title] = { seconds, speed, stride, steps }; void duty;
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
  void options;
  return { clips, data };
}
