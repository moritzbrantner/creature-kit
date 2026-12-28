// Walking as a closed function. How long a stride is, how long a foot stays down and which gait an animal picks follow
// from its speed and the length of its legs, by the rule of dynamic similarity (Alexander and Jayes 1983): animals of
// different size move alike when v² / (g · h) is alike.
import { type Leg, legs } from "./rig.ts";

export const GRAVITY = 9.81;
export type GaitName = "walk" | "trot" | "canter" | "gallop";
export type Gait = {
  /** When each foot comes down, in strides. Each gait begins where the feet have the shortest way from the gait before it. */
  phase: Record<Leg, number>;
  /** Up and down of the back in strides per beat, the see-saw of the body in degrees, and how far a wrist folds. */
  bounce: number; beats: number; beat: number; rock: number; fold: number; lift: number;
};
export const gaits: Record<GaitName, Gait> = {
  walk: { phase: { hindL: 0, foreL: 0.24, hindR: 0.5, foreR: 0.74 }, bounce: 0.008, beats: 2, beat: 0.12, rock: 0.6, fold: 62, lift: 0.085 },
  trot: { phase: { hindL: 0, foreL: 0.5, hindR: 0.5, foreR: 1 }, bounce: 0.024, beats: 2, beat: 0.25, rock: 0.4, fold: 82, lift: 0.13 },
  canter: { phase: { hindL: 0.2, foreL: 0.5, hindR: 0.46, foreR: 0.72 }, bounce: 0.03, beats: 1, beat: 0.5, rock: 5, fold: 95, lift: 0.16 },
  gallop: { phase: { hindL: 0.2, foreL: 0.6, hindR: 0.32, foreR: 0.72 }, bounce: 0.026, beats: 1, beat: 0.5, rock: 6, fold: 105, lift: 0.18 },
};
const names = Object.keys(gaits) as GaitName[];
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const froude = (speed: number, hip: number) => (speed * speed) / (GRAVITY * hip);
export const speedAt = (fr: number, hip: number) => Math.sqrt(fr * GRAVITY * hip);
/** Metres from one print of a foot to its next. */
export const strideLength = (speed: number, hip: number) => hip * Math.max(0.62, 2.3 * Math.max(1e-6, froude(speed, hip)) ** 0.32);
/** Share of the stride for which a foot is on the ground. A leg sweeps no further than about its own length, so a long stride leaves the animal in the air. */
export const dutyFactor = (speed: number, hip: number) => Math.min(0.78, 0.52 * Math.max(1e-6, froude(speed, hip)) ** -0.15, (0.94 * hip) / strideLength(speed, hip));
/** How much of each gait there is at this speed. Between two gaits, one passes into the other. */
export function mixAt(speed: number, hip: number): Record<GaitName, number> {
  const f = froude(speed, hip), t = smooth(0.42, 0.62, f), c = smooth(2.1, 2.8, f), g = smooth(5, 7, f);
  return { walk: 1 - t, trot: t * (1 - c), canter: t * c * (1 - g), gallop: t * c * g };
}
export function blend(mix: Record<GaitName, number>): Gait {
  const out: Gait = { phase: { hindL: 0, foreL: 0, hindR: 0, foreR: 0 }, bounce: 0, beats: 0, beat: 0, rock: 0, fold: 0, lift: 0 };
  for (const name of names) {
    const g = gaits[name], w = mix[name];
    if (!w) continue;
    for (const leg of legs) out.phase[leg] += g.phase[leg] * w;
    for (const key of ["bounce", "beats", "beat", "rock", "fold", "lift"] as const) out[key] += g[key] * w;
  }
  return out;
}
export const gaitName = (speed: number, hip: number) => (speed < 0.02 ? "stand" : names.reduce((a, b) => (mixAt(speed, hip)[b] > mixAt(speed, hip)[a] ? b : a)));
/** A speed in the middle of what a gait is good for. */
export const cruise = (gait: GaitName, hip: number) => speedAt({ walk: 0.19, trot: 1.1, canter: 3.5, gallop: 9 }[gait], hip);

/** A place on the ground with the way the animal looks. */
export type Stance = { x: number; z: number; heading: number };
export type Step = { on: number; off: number };

/**
 * A walk through time: where the animal is, and when each foot comes down and lifts. It is worked out once from the
 * path and the speed. After that every moment can be asked for in any order.
 */
export class Track {
  readonly dt = 1 / 60;
  readonly from: number; readonly hip: number;
  private far: Float64Array; private phase: Float64Array; private speeds: Float64Array;
  readonly steps: Record<Leg, Step[]>;
  constructor(readonly place: (distance: number) => Stance, speed: (time: number) => number, readonly until: number, options: { hip: number; from?: number; start?: number }) {
    const { hip, from = -3, start = 0 } = options;
    this.hip = hip; this.from = from;
    const n = Math.ceil((until - from) / this.dt) + 1;
    this.far = new Float64Array(n); this.phase = new Float64Array(n); this.speeds = new Float64Array(n);
    let zero = 0;
    for (let i = 0; i < n; i++) {
      const v = Math.max(0, speed(from + i * this.dt));
      this.speeds[i] = v;
      if (i) { this.far[i] = this.far[i - 1] + ((v + this.speeds[i - 1]) / 2) * this.dt; this.phase[i] = this.phase[i - 1] + (((v / strideLength(v, hip)) + (this.speeds[i - 1] / strideLength(this.speeds[i - 1], hip))) / 2) * this.dt; }
      if (from + i * this.dt <= 0) zero = i;
    }
    const [f0, p0] = [this.far[zero], this.phase[zero]];
    for (let i = 0; i < n; i++) { this.far[i] += start - f0; this.phase[i] += -p0; }
    this.steps = Object.fromEntries(legs.map((leg) => [leg, this.walk(leg)])) as Record<Leg, Step[]>;
  }
  /** Goes through time once and notes when the clock of one leg passes a full turn, and when its share on the ground is over. */
  private walk(leg: Leg): Step[] {
    const out: Step[] = [], n = this.phase.length;
    let before = 0, high = -Infinity, open: Step | undefined;
    for (let i = 0; i < n; i++) {
      const v = this.speeds[i], turn = Math.max(high, this.phase[i] - blend(mixAt(v, this.hip)).phase[leg]), duty = dutyFactor(v, this.hip) * (leg.startsWith("hind") ? 0.96 : 1), t = this.from + i * this.dt;
      if (i === 0) {
        const f = turn - Math.floor(turn);
        // Before the beginning the foot stands where it would have come down.
        if (f < duty) out.push(open = { on: t - (f / Math.max(0.2, duty)) * 0.5, off: Infinity });
        else out.push({ on: t - 1, off: t - 0.001 });
      } else {
        if (open && turn - Math.floor(turn) >= duty && Math.floor(turn) === Math.floor(before)) { open.off = t; open = undefined; }
        if (Math.floor(turn) > Math.floor(before)) {
          const share = (Math.floor(turn) - before) / Math.max(1e-9, turn - before), at = t - this.dt + share * this.dt;
          if (open) open.off = at - 0.04;
          out.push(open = { on: at, off: Infinity });
        }
      }
      high = before = turn;
    }
    return out;
  }
  private read(table: Float64Array, time: number) {
    const x = Math.min(table.length - 1.000001, Math.max(0, (time - this.from) / this.dt)), i = Math.floor(x);
    return table[i] + (table[i + 1] - table[i]) * (x - i);
  }
  distance(time: number) { return this.read(this.far, time); }
  speed(time: number) { return this.read(this.speeds, time); }
  turn(time: number) { return this.read(this.phase, time); }
  body(time: number): Stance { return this.place(this.distance(time)); }
  /** The step a foot is in, the one that follows, and how far through the ground or the air it is. */
  foot(leg: Leg, time: number): { planted: boolean; share: number; now: Step; next?: Step } {
    const list = this.steps[leg];
    let low = 0, high = list.length - 1;
    while (low < high) { const mid = (low + high + 1) >> 1; if (list[mid].on <= time) low = mid; else high = mid - 1; }
    const now = list[low], next = list[low + 1];
    if (time < now.off || !next) return { planted: true, share: now.off === Infinity ? 0.5 * Math.min(1, (time - now.on) / 0.3) : (time - now.on) / (now.off - now.on), now, next };
    return { planted: false, share: (time - now.off) / Math.max(1e-6, next.on - now.off), now, next };
  }
  /** The moment for which a print is set: the middle of its time on the ground. */
  middle(step: Step) { return step.off === Infinity ? this.until : (step.on + step.off) / 2; }
}

/** A straight way at one speed. */
export const straight = (hip: number, speed: number, until = 10) => new Track((d) => ({ x: 0, z: d, heading: 0 }), () => speed, until, { hip });
