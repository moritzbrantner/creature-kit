// Which hair stands off an animal's skin, and where: the wardrobe that `hair.ts` cuts.
import type { Body, Surface, Vec } from "./flesh.ts";
import { ashore, mane, type Root, scatter, tail } from "./hair.ts";
import { step } from "./noise.ts";
import type { Plan } from "./quadruped.ts";
import type { Site } from "./site.ts";

export type Barber = { flesh: Body; plan: Plan; surface: Surface; /** What each point of the skin is. */ site: Site[]; way: (i: number) => Vec; hold: (p: Vec) => number; season: number };
/** Locks fall in one group each; a group has its own colour. `own` takes the colour of the skin below. */
export type Lock = { group: "mane" | "own"; roots: Root[]; segments: number };
export type Groom = { locks?(b: Barber): Lock[]; /** Length of the fur that grows in shells, in metres. */ fur?(s: Site, season: number): number };

const soft = (s: Site) => (1 - s.horn) * (1 - s.bare) * (1 - s.dark) * (1 - s.ear);
export const grooms: Record<string, Groom> = {
  horse: { locks: ({ flesh, plan, hold }) => [
    { group: "mane", segments: 7, roots: mane(flesh, plan, hold, { count: 330, length: 0.36, width: 0.04, forelock: 26 }) },
    { group: "mane", segments: 9, roots: tail(flesh, plan, hold, { count: 210, width: 0.036, ground: 0.22 }) },
  ] },
  foal: { locks: ({ flesh, plan, hold }) => [
    { group: "mane", segments: 3, roots: mane(flesh, plan, hold, { count: 260, length: 0.075, width: 0.02, forelock: 14 }).map((r) => ({ ...r, way: [r.way[0] * 0.3, 0.8, 0.1] as Vec, droop: 0.1, lift: 0.9 })) },
    { group: "mane", segments: 6, roots: tail(flesh, plan, hold, { count: 120, width: 0.02, ground: plan.fore.low.y * 1.05 }) },
  ] },
  zebra: { locks: ({ flesh, plan, hold }) => [
    { group: "own", segments: 3, roots: mane(flesh, plan, hold, { count: 420, length: 0.13, width: 0.026, forelock: 18 }).map((r) => ({ ...r, way: [r.way[0] * 0.14, 1, 0.12] as Vec, droop: 0.02, lift: 0.95 })) },
    { group: "mane", segments: 6, roots: tail(flesh, plan, hold, { count: 90, width: 0.024, ground: 0.42, from: 0.6 }) },
  ] },
  calf: { locks: ({ flesh, plan, surface, site, way, hold }) => [
    { group: "own", segments: 3, roots: scatter(surface, 3600, (i) => { const s = site[i], body = soft(s) * (1 - 0.95 * step(0.35, 0.9, s.face)) * step(0.75, 0.2, s.leg); return { length: body * 0.055, density: body, lift: 0.3, droop: 0.2 }; }, way, 0.026) },
    { group: "own", segments: 5, roots: tail(flesh, plan, hold, { count: 60, width: 0.02, ground: plan.fore.low.y * 0.9, from: 0.7 }) },
  ] },
  // A lion's tail ends in a tuft.
griffin: { locks: ({ flesh, plan, surface, site, way, hold }) => [
    { group: "mane", segments: 4, roots: tail(flesh, plan, hold, { count: 70, width: 0.035, ground: 0, from: 0.86, spread: 0.5 }).map((r) => ({ ...r, length: 0.26, droop: 0.12 })) },
    // Hackles: the long pointed feathers of an eagle's neck, which stand a little off the breast.
    { group: "own", segments: 3, roots: scatter(surface, 2600, (i) => { const s = site[i], neck = s.neck * (1 - step(0.1, 0.5, s.face)) * soft(s) * step(0.3, 0.6, s.front); return { length: neck * (0.07 + 0.06 * step(0.3, 0, s.face)), density: neck, lift: 0.14, droop: 0.12 }; }, way, 0.034) },
  ] },
  // The ruff of a stag hangs from the throat, and is long in winter.
  stag: {
    locks: ({ surface, site, way, season }) => [{ group: "own", segments: 4, roots: scatter(surface, 1500, (i) => { const s = site[i], ruff = s.neck * step(1.62, 1.35, s.p[1]) * soft(s); return { length: ruff * (0.06 + 0.055 * season), density: ruff ** 1.5, lift: 0.22, droop: 0.4 }; }, way, 0.03) }],
  },
  wolf: {
    fur: (s, season) => soft(s) * (1 - s.face * 0.93) * (0.022 + 0.02 * season + 0.02 * s.neck + 0.022 * s.tail) * (1 - 0.86 * step(0.0, 0.42, s.leg)),
    locks: ({ surface, site, way, season }) => [{ group: "own", segments: 3, roots: scatter(surface, 2100, (i) => { const s = site[i], body = soft(s) * (1 - step(0, 0.2, s.face)) * step(0.3, 0.05, s.leg); return { length: body * (0.045 + 0.035 * s.neck + 0.05 * s.tail + 0.03 * season), density: body * (0.35 + s.neck + 1.6 * s.tail + 0.4 * s.spine), lift: 0.3, droop: 0.1 }; }, way, 0.02) }],
  },
  shaggy: { locks: ({ flesh, plan, surface, site, way, hold }) => [
    { group: "own", segments: 5, roots: scatter(surface, 5200, (i) => { const s = site[i], body = soft(s) * (1 - 0.95 * step(0.35, 0.9, s.face)) * step(0.75, 0.2, s.leg); return { length: body * (0.11 + 0.08 * s.neck + 0.07 * step(0.45, 0.1, s.back)), density: body, lift: 0.16, droop: 0.42 }; }, way, 0.045) },
    // The fringe over the eyes
    { group: "own", segments: 6, roots: mane(flesh, plan, hold, { count: 1, length: 0.33, width: 0.045, forelock: 75 }).slice(1).map((r) => ({ ...r, p: [r.p[0] * 2.1, r.p[1], r.p[2]] as Vec })) },
    { group: "own", segments: 6, roots: tail(flesh, plan, hold, { count: 130, width: 0.03, ground: 0.24, from: 0.62 }) },
  ] },
  smooth: { locks: ({ flesh, plan, hold }) => [{ group: "own", segments: 5, roots: tail(flesh, plan, hold, { count: 60, width: 0.022, ground: 0.36, from: 0.8 }) }] },
  bare: {},
};
