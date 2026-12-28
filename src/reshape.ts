// Other proportions from the same anatomy: a foal from a horse, a zebra from a horse, a heavy breed from a light one.
import type { Station, Vec } from "./flesh.ts";
import type { Joint, LegPlan, Plan } from "./quadruped.ts";

export type Build = { /** Everything, at the end. */ scale?: number; /** Height of the legs under the belly. */ legs?: number; /** Depth of the trunk. */ depth?: number; /** Length of the trunk. */ length?: number; /** Width of the body. */ width?: number; /** Thickness of the legs. */ bone?: number; neck?: number; /** Thickness of the neck. */ crest?: number; head?: number; /** Height and width of the head against its length. */ fat?: number; /** Size of the eyes against the head. */ eye?: number; tail?: number; muscle?: number; /** Hooves and paws. */ foot?: number; /** Leave out horns that grow on the head. */ hornless?: boolean };
export function reshape(plan: Plan, b: Build): Plan {
  const { scale: S = 1, legs = 1, depth = 1, length = 1, width = 1, bone = 1, neck = 1, crest = 1, head = 1, fat = 1, eye = 1, tail = 1, muscle = 1, foot = 1 } = b, belly = Math.min(...plan.trunk.map((r) => r.bottom));
  const Y = (y: number) => S * (y < belly ? y * legs : belly * legs + (y - belly) * depth), at = (j: Vec): Vec => [j[0] * width * S, Y(j[1]), j[2] * length * S];
  // The parts of a leg hang together, so a leg keeps its own slope under a shorter body.
  const limb = (leg: LegPlan): LegPlan => {
    const z0 = leg.top.z * length, joint = (j: Joint): Joint => ({ x: j.x * width * S, y: Y(j.y), z: S * (z0 + (j.z - leg.top.z) * (length + (legs - length) * 0.35)) });
    return { top: joint(leg.top), upper: joint(leg.upper), middle: joint(leg.middle), low: joint(leg.low), ankle: joint(leg.ankle), foot: joint(leg.foot), girth: Object.fromEntries(Object.entries(leg.girth).map(([k, g]) => { const f = S * (k === "arm" ? depth : bone); return [k, g.map((v) => v * f)]; })) as LegPlan["girth"] };
  };
  const base = plan.neck[0].at, root = at(base), rise = (p: Vec): Vec => [p[0] * S, root[1] + (p[1] - base[1]) * neck * S, root[2] + (p[2] - base[2]) * neck * S];
  const poll = rise([0, plan.head.poll.y, plan.head.poll.z]), t0 = plan.tail[0].at, t = at(t0), hung = (s: Station): Station => ({ at: [s.at[0] * S, t[1] + (s.at[1] - t0[1]) * tail * S, t[2] + (s.at[2] - t0[2]) * tail * S], side: s.side * S, up: s.up * S, down: s.down * S });
  return {
    ...plan, k: plan.k * S, extra: undefined,
    trunk: plan.trunk.map((r) => ({ ...r, z: r.z * length * S, top: Y(r.top), bottom: Y(r.bottom), side: r.side * width * S })),
    neck: plan.neck.map((s, i) => { const f = S * (depth + (crest - depth) * (i / (plan.neck.length - 1))); return { at: rise(s.at), side: s.side * f, up: s.up * f, down: s.down * f }; }),
    head: { ...plan.head, poll: { y: poll[1], z: poll[2] }, length: plan.head.length * head * S, fat: (plan.head.fat ?? 1) * fat, eye: { ...plan.head.eye, size: plan.head.eye.size * eye }, ear: { ...plan.head.ear, width: plan.head.ear.width * fat }, extra: plan.head.extra && b.hornless ? (at, way, L) => plan.head.extra!(at, way, L).filter((s) => s.mark !== "horn") : plan.head.extra },
    fore: limb(plan.fore), hind: limb(plan.hind), foot: { ...plan.foot, fore: plan.foot.fore.map((v) => v * S * foot) as Vec, hind: plan.foot.hind.map((v) => v * S * foot) as Vec },
    tail: plan.tail.map(hung), switch: plan.switch === undefined ? undefined : Math.max(0.15 * S, t[1] - (t0[1] - plan.switch) * tail * S),
    muscle: Object.fromEntries(Object.entries(plan.muscle).map(([k, v]) => [k, v * muscle * S * width])) as Plan["muscle"],
  };
}
