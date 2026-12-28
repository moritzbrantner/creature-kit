// From a track to a pose: the body rides over the ground, and every leg is worked out backwards from its print.
import * as THREE from "three";
import type { Vec } from "./flesh.ts";
import { blend, froude, type GaitName, gaits, mixAt, type Track } from "./gait.ts";
import { headFrame, type LegPlan } from "./quadruped.ts";
import { carryWings } from "./wing.ts";
import { boneOf, legs, type Leg, type Rig, type Side, sides } from "./rig.ts";

const V = (a: Vec | { x: number; y: number; z: number }) => (Array.isArray(a) ? new THREE.Vector3(...a) : new THREE.Vector3(a.x, a.y, a.z));
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const RAD = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const hump = (t: number, peak: number) => { const u = clamp(t); return u < peak ? ease(u / peak) : ease((1 - u) / (1 - peak)); };

export type Ground = (x: number, z: number) => number;
export const flat: Ground = () => 0;
/** Turn of every bone against its parent, and where the root and the waist are. */
export type Pose = { turns: THREE.Quaternion[]; root: THREE.Vector3; waist: THREE.Vector3 };
/** What the head, neck, tail and ears do beside the walk. */
export type Mood = {
  /** 0 head carried, 1 lips at the ground (or at `reach` metres above it). */
  graze?: number; reach?: number;
  /** Degrees: the head turned to its left, and raised. */
  look?: number; raise?: number;
  ears?: number; tail?: number; jaw?: number; breath?: number;
  /** Wings: 0 folded on the back, 1 spread, and how far they beat, in degrees. */
  wings?: number; beat?: number;
};

/** Turns one direction and its lateral axis onto another pair. */
function aim(rest: THREE.Vector3, restSide: THREE.Vector3, to: THREE.Vector3, toSide: THREE.Vector3) {
  const basis = (d: THREE.Vector3, s: THREE.Vector3) => { const z = d.clone().normalize(), x = s.clone().addScaledVector(z, -s.dot(z)).normalize(); return new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z); };
  return new THREE.Quaternion().setFromRotationMatrix(basis(to, toSide).multiply(basis(rest, restSide).transpose()));
}
/** Angle in the side view: 0 points down, positive forward. */
const lean = (v: THREE.Vector3) => Math.atan2(v.z, -v.y);

type Limb = { joints: THREE.Vector3[]; lengths: number[]; angles: number[]; toe: THREE.Vector3; blade?: THREE.Vector3 };
export class Walker {
  readonly hip: number; private limbs: Record<Leg, Limb>; private at: THREE.Vector3[];
  constructor(readonly rig: Rig) {
    const { plan } = rig;
    this.hip = plan.hind.top.y;
    this.at = rig.bones.map((b) => V(b.at));
    const limb = (leg: LegPlan, side: Side, fore: boolean): Limb => {
      const m = side === "L" ? 1 : -1, j = (fore ? [leg.upper, leg.middle, leg.low, leg.ankle, leg.foot] : [leg.top, leg.upper, leg.middle, leg.ankle, leg.foot]).map((q) => new THREE.Vector3(q.x * m, q.y, q.z));
      const link = [1, 2, 3].map((i) => j[i].clone().sub(j[i - 1])), size = fore ? plan.foot.fore : plan.foot.hind;
      const kind = (fore && plan.foot.front) || plan.foot.kind, front = kind === "hoof" ? 0.56 : 0.5;
      return { joints: j, lengths: link.map((l) => l.length()), angles: link.map(lean), toe: new THREE.Vector3(leg.foot.x * m, 0, leg.foot.z + size[1] * front), ...(fore ? { blade: this.at[rig.index[boneOf("fore", "scapula", side)]] } : {}) };
    };
    this.limbs = { foreL: limb(plan.fore, "L", true), foreR: limb(plan.fore, "R", true), hindL: limb(plan.hind, "L", false), hindR: limb(plan.hind, "R", false) };
  }

  /** Where the tip of a foot belongs when the body stands at `place`. */
  home(leg: Leg, place: { x: number; z: number; heading: number }, ground: Ground) {
    const t = this.limbs[leg].toe, c = Math.cos(place.heading), s = Math.sin(place.heading), x = place.x + t.x * c + t.z * s, z = place.z - t.x * s + t.z * c;
    return new THREE.Vector3(x, ground(x, z), z);
  }

  /** The tip of a foot and how the foot is held, at any time. This is the promise the leg then keeps. */
  foot(leg: Leg, track: Track, time: number, ground: Ground) {
    const f = track.foot(leg, time), here = track.body(track.middle(f.now)), tip = this.home(leg, here, ground), gait = blend(mixAt(track.speed(time), track.hip));
    const push = 26 + 14 * clamp(froude(track.speed(time), track.hip));
    if (f.planted) {
      const late = f.now.off === Infinity ? 0 : ease((f.share - 0.8) / 0.2);
      return { tip, pitch: push * late * 0.8, planted: true, share: f.share, fold: 0, heading: here.heading, load: Math.sin(Math.PI * clamp(f.share)) * (f.now.off === Infinity ? 0.4 : 1) };
    }
    const there = track.body(track.middle(f.next!)), to = this.home(leg, there, ground), u = f.share;
    const flex = hump(u, 0.42), high = Math.max(tip.y, to.y);
    // In the air the foot swings past the body, as seen from the body. It leaves and arrives with the ground's own speed,
    // up to the point where the leg would trail too far behind.
    const from = tip.clone().sub(this.home(leg, track.body(f.now.off), flat)), into = to.clone().sub(this.home(leg, track.body(f.next!.on), flat));
    const drag = Math.min(track.speed(time) * (f.next!.on - f.now.off), 0.75 * this.hip), course = track.body(time), h = this.home(leg, course, flat), u2 = u * u, u3 = u2 * u;
    const swing = (a: number, b: number, m: number) => (2 * u3 - 3 * u2 + 1) * a + (-2 * u3 + 3 * u2) * b + (u3 - 2 * u2 + u + u3 - u2) * m;
    const p = new THREE.Vector3(h.x + swing(from.x, into.x, -drag * Math.sin(course.heading)), 0, h.z + swing(from.z, into.z, -drag * Math.cos(course.heading)));
    p.y = tip.y + (to.y - tip.y) * ease(u * 1.15) + (gait.lift * this.hip * (leg.startsWith("fore") ? 1 : 0.8) + Math.max(0, high - Math.max(ground(p.x, p.z), Math.min(tip.y, to.y))) * 0.25) * hump(u, 0.45);
    // Never through a bump on the way.
    p.y = Math.max(p.y, ground(p.x, p.z) + 0.012 * this.hip * Math.sin(Math.PI * u));
    const pitch = push * 0.8 * (1 - ease(u / 0.3)) + (gait.fold * 0.75) * hump(u, 0.36) - 9 * hump((u - 0.62) / 0.38, 0.6);
    return { tip: p, pitch, planted: false, share: u, fold: flex * gait.fold, heading: here.heading + (there.heading - here.heading) * ease(u), load: 0 };
  }

  pose(track: Track, time: number, options: { ground?: Ground; /** What the lips reach for, if it is not the ground: water. */ lips?: Ground; mood?: Mood; /** Time for what does not follow the steps: breath, ears, the swing of the tail. */ clock?: number } = {}): Pose {
    const { rig } = this, { ground = flat, mood = {}, clock = time, lips = ground } = options, { index } = rig;
    const place = track.body(time), v = track.speed(time), turn = track.turn(time), mix = mixAt(v, track.hip), gait = blend(mix), moving = ease(v / (0.25 * Math.sqrt(9.81 * this.hip)));
    const feet = Object.fromEntries(legs.map((leg) => [leg, this.foot(leg, track, time, ground)])) as Record<Leg, ReturnType<Walker["foot"]>>;
    const heading = place.heading, forward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)), left = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    // The body follows the ground as if through soft springs: an average under each pair of legs over a third of a stride.
    const run = 0.32 * this.hip, under = (z: number) => { let sum = 0; for (const [k, w] of [[-1, 0.25], [0, 0.5], [1, 0.25]]) sum += w * ground(place.x + forward.x * (z + k * run), place.z + forward.z * (z + k * run)); return sum; };
    const zf = this.limbs.foreL.joints[4].z, zh = this.limbs.hindL.joints[4].z, hf = under(zf), hh = under(zh), slope = Math.atan2(hf - hh, zf - zh);
    const ride = turn - 0.2 * (mix.canter + mix.gallop), bob = Object.entries(gaits).reduce((sum, [name, g]) => sum + mix[name as GaitName] * g.bounce * Math.cos(TAU * g.beats * (turn - g.beat)), 0) * this.hip * moving;
    const rock = gait.rock * RAD * Math.sin(TAU * (ride - 0.02)) * moving * (mix.canter + mix.gallop + 0.4 * mix.walk);
    const sway = Math.sin(TAU * (turn - 0.06)) * 0.012 * this.hip * mix.walk * moving, roll = Math.sin(TAU * (turn - 0.1)) * 1.6 * RAD * mix.walk * moving;
    const breath = Math.sin(TAU * clock * (mood.breath ?? 0.24)) * (1 - moving);
    const crouch = (0.012 + 0.03 * moving * (1 - mix.walk) + 0.014 * mix.walk * moving) * this.hip;
    const turns = rig.bones.map(() => new THREE.Quaternion());
    const yaw = new THREE.Quaternion().setFromAxisAngle(Y, heading), body = yaw.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-slope * 0.85 - rock, 0, roll, "YXZ")));
    const root = new THREE.Vector3(place.x, (hf + hh) / 2 - (zf + zh) / 2 * Math.tan(slope), place.z);
    const waistRest = this.at[index.loin], waist = waistRest.clone();
    waist.y += bob - crouch + breath * 0.0015 * this.hip;
    waist.x += sway;
    // Spine: the back arches and stretches in the fast gaits and swings with the hind legs in a walk.
    const arch = (mix.canter * 5 + mix.gallop * 10) * RAD * Math.sin(TAU * (ride + 0.08)) * moving, swing = Math.sin(TAU * (turn - 0.02)) * 2.2 * RAD * mix.walk * moving;
    // The way ahead bends the neck and back into a turn.
    const ahead = track.place(track.distance(time) + this.hip * 0.9).heading, behind = track.place(track.distance(time) - this.hip * 0.5).heading, curve = clamp(Math.atan2(Math.sin(ahead - behind), Math.cos(ahead - behind)), -1, 1);
    const set = (name: string, x: number, y = 0, z = 0) => { const i = index[name]; if (i !== undefined) turns[i].setFromEuler(new THREE.Euler(x, y, z, "YXZ")); };
    set("pelvis", arch, swing - curve * 0.12, 0);
    set("chest", -arch * 0.6 - breath * 0.002, -swing * 0.7 + curve * 0.12, 0);
    // A step that a leg cannot reach pulls the body down to it.
    const wQ = new Map<number, THREE.Quaternion>(), wP = new Map<number, THREE.Vector3>(), rootQ = body;
    const rootAt = (local: THREE.Vector3) => local.clone().applyQuaternion(rootQ).add(root);
    let down = 0;
    const chain = (name: string): [THREE.Quaternion, THREE.Vector3] => {
      const i = index[name], known = wQ.get(i);
      if (known) return [known, wP.get(i)!];
      const parent = rig.bones[i].parent, from = parent <= 0 ? null : chain(rig.bones[parent].name);
      const base = from ? from[0] : rootQ, p = from ? this.at[i].clone().sub(this.at[parent]).applyQuaternion(from[0]).add(from[1]) : rootAt(waist).add(new THREE.Vector3(0, -down, 0));
      const q = base.clone().multiply(turns[i]);
      wQ.set(i, q); wP.set(i, p);
      return [q, p];
    };
    const plans = () => legs.map((leg) => {
      const fore = leg.startsWith("fore"), side = leg.at(-1) as Side, limb = this.limbs[leg], f = feet[leg], end = fore ? "fore" : "hind";
      const [pq, pp] = chain(fore ? "chest" : "pelvis"), parentAt = this.at[index[fore ? "chest" : "pelvis"]];
      // Foot on the slope of the ground, turned the way it was set down.
      const e = 0.05 * this.hip, sx = Math.sin(f.heading), cz = Math.cos(f.heading), gx = f.tip.x, gz = f.tip.z;
      const rise = clamp((ground(gx + sx * e, gz + cz * e) - ground(gx - sx * e, gz - cz * e)) / (2 * e), -0.7, 0.7), tilt = clamp((ground(gx + cz * e, gz - sx * e) - ground(gx - cz * e, gz + sx * e)) / (2 * e), -0.5, 0.5);
      const footQ = new THREE.Quaternion().setFromAxisAngle(Y, f.heading).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan(rise) + f.pitch * RAD, 0, Math.atan(tilt), "ZXY")));
      const foot = limb.joints[4].clone().sub(limb.toe).applyQuaternion(footQ).add(f.tip);
      // The fetlock sinks under load and folds in the air.
      const kind = (fore && rig.plan.foot.front) || rig.plan.foot.kind, paw = kind === "paw" || kind === "talon", sink = -(paw ? 5 : 11) * f.load * (0.5 + 0.5 * moving) - f.fold * (paw ? 0.15 : 0.22) - f.pitch * 0.35;
      const pasternQ = footQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, sink * RAD));
      const ankle = limb.joints[3].clone().sub(limb.joints[4]).applyQuaternion(pasternQ).add(foot);
      let top = limb.joints[0].clone().sub(parentAt).applyQuaternion(pq).add(pp), bladeQ: THREE.Quaternion | undefined;
      if (fore) {
        const local = ankle.clone().sub(top).applyQuaternion(pq.clone().invert()), rest = limb.joints[3].clone().sub(limb.joints[0]);
        bladeQ = pq.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, -(lean(local) - lean(rest)) * 0.3));
        const pivot = limb.blade!.clone().sub(parentAt).applyQuaternion(pq).add(pp);
        top = limb.joints[0].clone().sub(limb.blade!).applyQuaternion(bladeQ).add(pivot);
      }
      return { leg, fore, side, limb, f, end, pq, footQ, pasternQ, foot, ankle, top, bladeQ } as const;
    });
    let parts = plans();
    // A leg that is almost straight would snap over a hair's breadth, so it never quite gets there: near its full length it
    // gives way more and more slowly. A foot in the air then hangs back a little. A foot on the ground must stay, so the
    // body comes down to it, and that begins before the foot lands and ends after it has left.
    const limits = parts.map(({ limb, f, fore }) => this.span(limb, this.straight(limb), fore ? f.fold : 0, !fore) * 0.995);
    const soft = (d: number, i: number) => { const m = limits[i], from = m * 0.94, room = m - from; return d < from ? d : from + room * (1 - Math.exp((from - d) / room)); };
    const hard = (d: number, i: number) => { const m = limits[i], room = m * 0.004; return d < m ? d : m + room * (1 - Math.exp((m - d) / room)); };
    const firm = parts.map(({ f }) => (f.planted ? 1 : Math.max(ease((f.share - 0.6) / 0.4), ease((0.3 - f.share) / 0.3)))), wish = parts.map(({ ankle, top }, i) => soft(ankle.distanceTo(top), i));
    for (let round = 0; round < 6; round++) {
      let need = 0;
      parts.forEach(({ ankle, top }, i) => {
        const r = ankle.clone().sub(top), flatway = r.x * r.x + r.z * r.z, want = wish[i];
        if (r.length() > want) need = Math.max(need, firm[i] * (-r.y - Math.sqrt(Math.max(want * want - flatway, (0.4 * want) ** 2))));
      });
      if (need <= 1e-6) break;
      down += need; wQ.clear(); wP.clear(); parts = plans();
    }
    for (const [i, { fore, side, limb, f, end, pq, footQ, pasternQ, ankle, top, bladeQ }] of parts.entries()) {
      const reach = ankle.clone().sub(top), far = reach.length(), long = hard(far, i) * firm[i] + soft(far, i) * (1 - firm[i]), wide = left.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(forward, roll)), angles = this.bend(limb, long, fore ? f.fold : 0, !fore);
      const d = reach.clone().normalize(), n = wide.addScaledVector(d, -wide.dot(d)).normalize(), front = new THREE.Vector3().crossVectors(n, d).negate();
      // In this plane `d` is the line from the first joint to the ankle and `front` points ahead of it.
      const world = angles.map((a) => d.clone().multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a)));
      const names = fore ? ["humerus", "radius", "cannon"] : ["femur", "tibia", "cannon"];
      let before = pq;
      const put = (part: string, q: THREE.Quaternion) => { turns[index[boneOf(end as "fore", part, side)]].copy(before.clone().invert().multiply(q)); before = q; };
      if (bladeQ) put("scapula", bladeQ);
      names.forEach((part, n1) => put(part, aim(limb.joints[n1 + 1].clone().sub(limb.joints[n1]), X, world[n1], n)));
      put("pastern", pasternQ);
      put("foot", footQ);
    }
    waist.add(new THREE.Vector3(0, -down, 0).applyQuaternion(body.clone().invert()));
    this.carry(turns, set, { mood, track, time: clock, turn, moving, mix, slope, rock, arch, curve, waist, root, body, ground: lips });
    carryWings(rig, clamp(mood.wings ?? 0), mood.beat ?? 0, turns);
    turns[0].copy(body);
    return { turns, root, waist };
  }

  /** Distance from the first joint to the ankle when the middle joint is bent by `s`, and the angles that go with it. */
  private span(limb: Limb, s: number, fold: number, hind: boolean, out?: number[]) {
    const [a, b, c] = limb.angles, g = Math.sign(b - a) || 1;
    // The hind leg of an ungulate cannot bend its knee without its hock. The wrist of a foreleg folds by itself.
    const second = b + g * s, third = second + (c - b) + (hind ? -g * s * 1.02 : -fold * RAD - Math.max(0, s) * 0.04);
    const z = limb.lengths[0] * Math.sin(a) + limb.lengths[1] * Math.sin(second) + limb.lengths[2] * Math.sin(third), y = limb.lengths[0] * Math.cos(a) + limb.lengths[1] * Math.cos(second) + limb.lengths[2] * Math.cos(third);
    if (out) { const line = Math.atan2(z, y); out.push(a - line, second - line, third - line); }
    return Math.hypot(z, y);
  }
  private straight(limb: Limb) { return Math.abs(limb.angles[1] - limb.angles[0]) * -0.96; }
  /** Bends the leg until it is as long as the way to the ankle. */
  private bend(limb: Limb, distance: number, fold: number, hind: boolean) {
    let low = this.straight(limb), high = 2.4 - Math.abs(limb.angles[1] - limb.angles[0]);
    for (let i = 0; i < 30; i++) { const mid = (low + high) / 2; if (this.span(limb, mid, fold, hind) > distance) low = mid; else high = mid; }
    const out: number[] = [];
    this.span(limb, (low + high) / 2, fold, hind, out);
    return out;
  }

  /** Neck, head, ears, jaw and tail. */
  private carry(turns: THREE.Quaternion[], set: (n: string, x: number, y?: number, z?: number) => void, o: { mood: Mood; track: Track; time: number; turn: number; moving: number; mix: Record<string, number>; slope: number; rock: number; arch: number; curve: number; waist: THREE.Vector3; root: THREE.Vector3; body: THREE.Quaternion; ground: Ground }) {
    const { mood, turn, moving, mix, time, curve } = o, { index, plan } = this.rig, graze = mood.graze ?? 0;
    const nod = (Math.sin(TAU * (turn * 2 - 0.2)) * 3 * mix.walk + Math.sin(TAU * (turn - 0.35)) * 6 * (mix.canter + mix.gallop)) * RAD * moving;
    const stretch = (mix.gallop * 16 + mix.canter * 6 + mix.trot * -3) * RAD * moving, steady = o.rock + o.arch * 0.6;
    const look = (mood.look ?? 0) * RAD, raise = (mood.raise ?? 0) * RAD, yaw = look + curve * 0.5;
    const low = (bend: number) => {
      set("neck1", bend * 0.42 + nod * 0.4 + stretch * 0.5 - raise * 0.3 + steady * 0.5, yaw * 0.2);
      set("neck2", bend * 0.34 + nod * 0.3 + stretch * 0.3 - raise * 0.4 + steady * 0.3, yaw * 0.26);
      set("neck3", bend * 0.24 + nod * 0.2 + stretch * 0.1 - raise * 0.2 + steady * 0.2, yaw * 0.26);
      // The head is held level while the neck moves under it, and hangs down to the grass.
      set("head", -bend * (plan.head.pitch < 25 ? 0.62 : 0.72) + (plan.head.pitch < 25 ? 0.5 : 0.1) * graze - nod * 0.7 - stretch * 0.75 + raise * 0.5 + Math.sin(TAU * time * 0.13) * 0.02 * (1 - moving), yaw * 0.28, look * 0.12);
    };
    if (graze > 0) {
      const lips = headFrame(plan.head).at(1, -0.12, 0), chainNames = ["loin", "chest", "neck1", "neck2", "neck3", "head"];
      const height = (bend: number) => {
        low(bend);
        const q = o.body.clone(), p = o.waist.clone().applyQuaternion(o.body).add(o.root);
        chainNames.forEach((name, i) => { if (i) p.add(this.at[index[name]].clone().sub(this.at[index[chainNames[i - 1]]]).applyQuaternion(q)); q.multiply(turns[index[name]]); });
        p.add(new THREE.Vector3(...lips).sub(this.at[index.head]).applyQuaternion(q));
        return p.y - o.ground(p.x, p.z) - (mood.reach ?? 0.015);
      };
      let a = 0, b = 2.6;
      if (height(0) > 0) for (let i = 0; i < 22; i++) { const mid = (a + b) / 2; if (height(mid) > 0) a = mid; else b = mid; }
      low(((a + b) / 2) * ease(graze));
    } else low(0);
    const chew = (mood.jaw ?? 0) * RAD;
    if (chew) set("jaw", Math.max(0, Math.sin(TAU * time * 1.35)) * chew, Math.cos(TAU * time * 1.35) * chew * 0.35);
    for (const side of sides) {
      const m = side === "L" ? 1 : -1, flick = Math.max(0, Math.sin(time * 1.7 + m * 1.1) - 0.93) * 6, back = (mood.ears ?? 0) * RAD;
      set(`ear${side}`, -back * 0.6 + Math.sin(time * 0.9 + m) * 0.05, m * (flick * Math.sin(time * 24) * 0.35 - back * 0.5), m * -back * 0.25);
    }
    const count = plan.tail.length - 1, wag = (mood.tail ?? 1) * RAD;
    for (let i = 1; i <= count; i++) set(`tail${i}`, (-(mix.canter * 9 + mix.gallop * 13 + mix.trot * 5) * moving * RAD) / Math.max(1, i * 0.8) , Math.sin(TAU * (time * 0.42 - i * 0.09)) * 5 * wag * (1 - moving * 0.4) + Math.sin(TAU * (turn - i * 0.08)) * 3 * RAD * moving, 0);
    // Hair trails behind what carries it.
    if (plan.switch) for (const i of [1, 2]) set(`switch${i}`, -(mix.canter * 10 + mix.gallop * 16 + mix.trot * 5 + mix.walk * 1.5) * moving * RAD, Math.sin(TAU * (time * 0.42 - (count + i) * 0.11)) * 5 * wag * (1 - moving * 0.4) + Math.sin(TAU * (turn - (count + i) * 0.1)) * 3 * RAD * moving, 0);
  }
}

/** Puts a pose onto three.js bones made by `skeletonOf`. */
export function apply(rig: Rig, bones: THREE.Object3D[], pose: Pose) {
  bones[0].position.copy(pose.root);
  bones[rig.index.loin].position.copy(pose.waist);
  pose.turns.forEach((q, i) => bones[i].quaternion.copy(q));
}
