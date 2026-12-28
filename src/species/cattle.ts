import type { Plan } from "../quadruped.ts";

/** A small hardy cow with long horns, 1.3 m at the withers. */
export const cattle: Plan = {
  k: 0.05,
  trunk: [
    { z: -0.84, top: 1.29, bottom: 0.96, side: 0.15 }, { z: -0.72, top: 1.345, bottom: 0.82, side: 0.225 }, { z: -0.5, top: 1.355, bottom: 0.73, side: 0.28, wide: 0.55 }, { z: -0.25, top: 1.335, bottom: 0.655, side: 0.305 },
    { z: 0, top: 1.32, bottom: 0.6, side: 0.325 }, { z: 0.22, top: 1.33, bottom: 0.57, side: 0.3 }, { z: 0.42, top: 1.355, bottom: 0.56, side: 0.24, wide: 0.42 }, { z: 0.58, top: 1.3, bottom: 0.6, side: 0.19, wide: 0.42 }, { z: 0.7, top: 1.18, bottom: 0.7, side: 0.15, wide: 0.42 },
  ],
  neck: [
    { at: [0, 1.0, 0.48], side: 0.15, up: 0.3, down: 0.38 }, { at: [0, 1.09, 0.68], side: 0.125, up: 0.24, down: 0.32 }, { at: [0, 1.18, 0.84], side: 0.11, up: 0.19, down: 0.23 }, { at: [0, 1.265, 0.95], side: 0.1, up: 0.135, down: 0.16 },
  ],
  head: {
    poll: { y: 1.36, z: 0.985 }, length: 0.5, pitch: 47, power: 2.6,
    rings: [
      { s: -0.02, top: 0.07, bottom: -0.26, side: 0.2 }, { s: 0.14, top: 0.1, bottom: -0.36, side: 0.225 }, { s: 0.32, top: 0.09, bottom: -0.38, side: 0.222 }, { s: 0.5, top: 0.062, bottom: -0.32, side: 0.172 },
      { s: 0.7, top: 0.035, bottom: -0.25, side: 0.138 }, { s: 0.86, top: 0.015, bottom: -0.24, side: 0.148 }, { s: 0.95, top: -0.018, bottom: -0.225, side: 0.138 }, { s: 1, top: -0.07, bottom: -0.19, side: 0.09 },
    ],
    eye: { s: 0.34, up: -0.025, side: 0.205, size: 0.04, forward: 18 },
    ear: { s: 0.08, up: -0.03, side: 0.185, length: 0.42, width: 0.105, way: [-0.3, -0.12, 1], open: [0.85, -0.25, 0.25] },
    nostril: { s: 0.95, up: -0.075, side: 0.088, size: 0.04, way: [0.55, 0.75, 0.2] },
    mouth: [[0.74, -0.17], [0.84, -0.162], [0.92, -0.158], [0.98, -0.158], [1.03, -0.158]],
    cheek: { s: 0.22, up: -0.18, side: 0.15, size: [0.06, 0.15, 0.18] },
    extra: (at, way, L) => [
      { kind: "lump", at: at(0.985, -0.075, 0), size: [0.115 * L, 0.07 * L, 0.04 * L], along: way(1, 0.25, 0), k: 0.04 * L, mark: "nosepad", bone: "head" },
      { kind: "lump", at: at(0.92, -0.225, 0), size: [0.09 * L, 0.035 * L, 0.07 * L], along: way(1, 0.15, 0), k: 0.05 * L, mark: "chin", bone: "head" },
      { kind: "tube", mark: "horn", bone: "head", k: 0.02 * L, cap: 1, stations: [
        { at: at(0.02, 0.03, 0.12), side: 0.066 * L, up: 0.066 * L, down: 0.066 * L }, { at: at(-0.01, 0.055, 0.3), side: 0.062 * L, up: 0.062 * L, down: 0.062 * L }, { at: at(0.02, 0.08, 0.55), side: 0.054 * L, up: 0.054 * L, down: 0.054 * L },
        { at: at(0.12, 0.2, 0.78), side: 0.04 * L, up: 0.04 * L, down: 0.04 * L }, { at: at(0.12, 0.42, 0.9), side: 0.024 * L, up: 0.024 * L, down: 0.024 * L }, { at: at(0.02, 0.64, 0.93), side: 0.007 * L, up: 0.007 * L, down: 0.007 * L },
      ] },
    ],
  },
  fore: {
    top: { x: 0.12, y: 1.27, z: 0.34 }, upper: { x: 0.2, y: 0.9, z: 0.55 }, middle: { x: 0.19, y: 0.73, z: 0.36 }, low: { x: 0.172, y: 0.4, z: 0.4 }, ankle: { x: 0.168, y: 0.175, z: 0.39 }, foot: { x: 0.168, y: 0.06, z: 0.45 },
    girth: { arm: [0.08, 0.12, 0.115], forearm: [0.07, 0.092, 0.087], forearmLow: [0.047, 0.057, 0.053], knee: [0.052, 0.054, 0.05], cannon: [0.036, 0.038, 0.044], cannonLow: [0.034, 0.036, 0.043], ankle: [0.044, 0.043, 0.049], pastern: [0.038, 0.039, 0.041] },
  },
  hind: {
    top: { x: 0.16, y: 1.06, z: -0.6 }, upper: { x: 0.205, y: 0.82, z: -0.42 }, middle: { x: 0.168, y: 0.53, z: -0.725 }, low: { x: 0.168, y: 0.53, z: -0.725 }, ankle: { x: 0.168, y: 0.19, z: -0.715 }, foot: { x: 0.168, y: 0.06, z: -0.65 },
    girth: { arm: [0.112, 0.12, 0.12], forearm: [0.074, 0.1, 0.105], forearmLow: [0.047, 0.058, 0.058], knee: [0.048, 0.052, 0.075], cannon: [0.037, 0.039, 0.047], cannonLow: [0.035, 0.037, 0.045], ankle: [0.045, 0.045, 0.051], pastern: [0.038, 0.04, 0.042] },
  },
  foot: { kind: "cloven", fore: [0.07, 0.14, 0.078], hind: [0.066, 0.135, 0.075] },
  tail: [{ at: [0, 1.31, -0.8], side: 0.045, up: 0.04, down: 0.045 }, { at: [0, 1.24, -0.915], side: 0.03, up: 0.028, down: 0.03 }, { at: [0, 0.98, -0.95], side: 0.021, up: 0.021, down: 0.021 }, { at: [0, 0.68, -0.945], side: 0.017, up: 0.017, down: 0.017 }, { at: [0, 0.52, -0.94], side: 0.013, up: 0.013, down: 0.013 }],
  switch: 0.24,
  muscle: { shoulder: 1.1, triceps: 1.1, rump: 1.05, thigh: 1, gaskin: 0.9, chest: 1 },
};
