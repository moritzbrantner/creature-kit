import type { Shape, Vec } from "../flesh.ts";
import type { Plan } from "../quadruped.ts";

const tine = (points: Vec[], from: number, to: number): Shape => ({ kind: "tube", mark: "antler", bone: "head", k: 0.012, cap: 1, stations: points.map((at, i) => { const r = from + (to - from) * (i / (points.length - 1)); return { at, side: r, up: r, down: r }; }) });
/** Twelve points: brow, bez and trez on the beam, three in the crown. */
export const antlers: Shape[] = [
  { kind: "tube", mark: "antler", bone: "head", k: 0.014, cap: 1, stations: ([[0.042, 1.655, 0.79, 0.02], [0.05, 1.69, 0.78, 0.023], [0.095, 1.77, 0.71, 0.019], [0.2, 1.9, 0.62, 0.018], [0.31, 2.08, 0.6, 0.016], [0.355, 2.24, 0.655, 0.015], [0.345, 2.4, 0.71, 0.005]] as const).map(([x, y, z, r]) => ({ at: [x, y, z] as Vec, side: r, up: r, down: r })) },
  tine([[0.056, 1.705, 0.77], [0.08, 1.715, 0.9], [0.095, 1.8, 1.01]], 0.015, 0.004),
  tine([[0.09, 1.76, 0.72], [0.13, 1.79, 0.85], [0.145, 1.885, 0.93]], 0.013, 0.004),
  tine([[0.25, 1.985, 0.605], [0.3, 2.03, 0.73], [0.305, 2.13, 0.81]], 0.014, 0.004),
  tine([[0.352, 2.22, 0.65], [0.41, 2.33, 0.6], [0.44, 2.44, 0.6]], 0.013, 0.004),
  tine([[0.352, 2.25, 0.66], [0.38, 2.34, 0.77], [0.37, 2.44, 0.83]], 0.013, 0.004),
];
/** A red deer hind, 1.2 m at the withers. */
export const hind: Plan = {
  k: 0.034,
  trunk: [
    { z: -0.6, top: 1.13, bottom: 0.84, side: 0.1 }, { z: -0.5, top: 1.195, bottom: 0.785, side: 0.15 }, { z: -0.34, top: 1.225, bottom: 0.745, side: 0.175, wide: 0.55 },
    { z: -0.14, top: 1.205, bottom: 0.7, side: 0.185 }, { z: 0.04, top: 1.185, bottom: 0.655, side: 0.19 }, { z: 0.2, top: 1.195, bottom: 0.635, side: 0.172 },
    { z: 0.34, top: 1.215, bottom: 0.64, side: 0.142, wide: 0.42 }, { z: 0.46, top: 1.18, bottom: 0.69, side: 0.112, wide: 0.42 }, { z: 0.55, top: 1.09, bottom: 0.77, side: 0.09, wide: 0.42 },
  ],
  neck: [
    { at: [0, 0.98, 0.34], side: 0.088, up: 0.21, down: 0.23 }, { at: [0, 1.13, 0.5], side: 0.072, up: 0.155, down: 0.165 }, { at: [0, 1.31, 0.615], side: 0.056, up: 0.108, down: 0.112 },
    { at: [0, 1.47, 0.69], side: 0.047, up: 0.082, down: 0.085 }, { at: [0, 1.585, 0.735], side: 0.046, up: 0.064, down: 0.075 },
  ],
  head: {
    poll: { y: 1.64, z: 0.745 }, length: 0.36, pitch: 32, power: 2.3,
    rings: [
      { s: -0.02, top: 0.05, bottom: -0.22, side: 0.12 }, { s: 0.14, top: 0.11, bottom: -0.32, side: 0.175 }, { s: 0.32, top: 0.1, bottom: -0.33, side: 0.18 }, { s: 0.5, top: 0.06, bottom: -0.25, side: 0.128 },
      { s: 0.68, top: 0.02, bottom: -0.19, side: 0.09 }, { s: 0.84, top: -0.002, bottom: -0.172, side: 0.082 }, { s: 0.94, top: -0.022, bottom: -0.168, side: 0.08 }, { s: 0.99, top: -0.055, bottom: -0.15, side: 0.055 },
    ],
    eye: { s: 0.36, up: 0.002, side: 0.158, size: 0.05, forward: 22 },
    ear: { s: 0.05, up: 0.035, side: 0.115, length: 0.52, width: 0.105, way: [-0.5, 0.62, 0.72], open: [0.72, -0.05, 0.6] },
    nostril: { s: 0.945, up: -0.062, side: 0.05, size: 0.028 },
    mouth: [[0.74, -0.128], [0.82, -0.12], [0.9, -0.116], [0.96, -0.116], [1.01, -0.118]],
    cheek: { s: 0.22, up: -0.15, side: 0.115, size: [0.06, 0.13, 0.17] },
    extra: (at, way, L) => [
      { kind: "lump", at: at(0.985, -0.05, 0), size: [0.066 * L, 0.05 * L, 0.035 * L], along: way(1, 0.2, 0), k: 0.03 * L, mark: "nosepad", bone: "head" },
      { kind: "lump", at: at(0.92, -0.165, 0), size: [0.05 * L, 0.025 * L, 0.06 * L], along: way(1, 0.1, 0), k: 0.04 * L, mark: "chin", bone: "head" },
    ],
  },
  fore: {
    top: { x: 0.075, y: 1.14, z: 0.26 }, upper: { x: 0.122, y: 0.86, z: 0.43 }, middle: { x: 0.118, y: 0.7, z: 0.28 }, low: { x: 0.108, y: 0.385, z: 0.312 }, ankle: { x: 0.106, y: 0.165, z: 0.308 }, foot: { x: 0.106, y: 0.05, z: 0.355 },
    girth: { arm: [0.05, 0.08, 0.075], forearm: [0.043, 0.056, 0.052], forearmLow: [0.025, 0.031, 0.029], knee: [0.027, 0.03, 0.028], cannon: [0.0165, 0.019, 0.022], cannonLow: [0.0155, 0.0175, 0.021], ankle: [0.021, 0.0225, 0.027], pastern: [0.0175, 0.0185, 0.0195] },
  },
  hind: {
    top: { x: 0.1, y: 0.96, z: -0.43 }, upper: { x: 0.13, y: 0.77, z: -0.29 }, middle: { x: 0.103, y: 0.5, z: -0.545 }, low: { x: 0.103, y: 0.5, z: -0.545 }, ankle: { x: 0.103, y: 0.175, z: -0.525 }, foot: { x: 0.103, y: 0.05, z: -0.475 },
    girth: { arm: [0.076, 0.08, 0.08], forearm: [0.048, 0.072, 0.076], forearmLow: [0.028, 0.037, 0.036], knee: [0.0265, 0.029, 0.045], cannon: [0.018, 0.0205, 0.026], cannonLow: [0.0165, 0.019, 0.024], ankle: [0.022, 0.0235, 0.028], pastern: [0.018, 0.0195, 0.02] },
  },
  foot: { kind: "cloven", fore: [0.034, 0.075, 0.05], hind: [0.032, 0.072, 0.048] },
  tail: [{ at: [0, 1.12, -0.57], side: 0.034, up: 0.03, down: 0.032 }, { at: [0, 1.095, -0.64], side: 0.033, up: 0.028, down: 0.03 }, { at: [0, 1.02, -0.68], side: 0.03, up: 0.024, down: 0.026 }, { at: [0, 0.955, -0.69], side: 0.014, up: 0.012, down: 0.012 }],
  muscle: { shoulder: 0.95, triceps: 0.9, rump: 0.82, thigh: 0.95, gaskin: 1, chest: 0.8 },
};
/** The stag is heavier in front, with a thick neck and antlers. */
export const deer: Plan = {
  ...hind,
  neck: [
    { at: [0, 0.98, 0.34], side: 0.1, up: 0.235, down: 0.27 }, { at: [0, 1.12, 0.5], side: 0.094, up: 0.19, down: 0.22 }, { at: [0, 1.29, 0.615], side: 0.082, up: 0.14, down: 0.17 },
    { at: [0, 1.45, 0.69], side: 0.066, up: 0.1, down: 0.12 }, { at: [0, 1.575, 0.735], side: 0.053, up: 0.068, down: 0.085 },
  ],
  extra: antlers,
};
