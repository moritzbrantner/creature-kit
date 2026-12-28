import type { Plan } from "../quadruped.ts";

/** A lion without its mane, 1.08 m at the shoulder: a long body, low to the ground, with heavy forelegs. */
export const lion: Plan = {
  k: 0.036,
  trunk: [
    { z: -0.72, top: 0.96, bottom: 0.76, side: 0.095 }, { z: -0.6, top: 1.025, bottom: 0.68, side: 0.15 }, { z: -0.4, top: 1.035, bottom: 0.635, side: 0.165 }, { z: -0.14, top: 1.005, bottom: 0.585, side: 0.178 },
    { z: 0.1, top: 1.0, bottom: 0.54, side: 0.185 }, { z: 0.3, top: 1.05, bottom: 0.52, side: 0.178 }, { z: 0.44, top: 1.06, bottom: 0.54, side: 0.16 }, { z: 0.58, top: 0.98, bottom: 0.6, side: 0.13 },
  ],
  neck: [
    { at: [0, 0.83, 0.38], side: 0.14, up: 0.23, down: 0.24 }, { at: [0, 0.92, 0.57], side: 0.13, up: 0.185, down: 0.2 }, { at: [0, 1.01, 0.72], side: 0.115, up: 0.15, down: 0.165 }, { at: [0, 1.075, 0.83], side: 0.1, up: 0.12, down: 0.13 },
  ],
  head: {
    poll: { y: 1.13, z: 0.87 }, length: 0.37, pitch: 20, power: 2.4,
    rings: [
      { s: -0.04, top: 0.05, bottom: -0.3, side: 0.21 }, { s: 0.14, top: 0.13, bottom: -0.38, side: 0.27 }, { s: 0.34, top: 0.155, bottom: -0.39, side: 0.275 }, { s: 0.52, top: 0.13, bottom: -0.36, side: 0.225 },
      { s: 0.68, top: 0.085, bottom: -0.34, side: 0.182 }, { s: 0.83, top: 0.055, bottom: -0.335, side: 0.172 }, { s: 0.94, top: 0.03, bottom: -0.31, side: 0.142 }, { s: 0.99, top: -0.02, bottom: -0.25, side: 0.09 },
    ],
    eye: { s: 0.5, up: 0.05, side: 0.168, size: 0.045, forward: 58 },
    ear: { s: 0.14, up: 0.09, side: 0.2, length: 0.25, width: 0.115, way: [-0.2, 0.86, 0.5], open: [0.85, 0.1, 0.4], tip: 0.55 },
    nostril: { s: 0.985, up: -0.03, side: 0.045, size: 0.02, way: [0.6, -0.2, 0.7] },
    mouth: [[0.6, -0.245], [0.72, -0.24], [0.84, -0.225], [0.94, -0.205], [1.0, -0.19]],
    cheek: { s: 0.28, up: -0.16, side: 0.19, size: [0.1, 0.15, 0.15] },
    extra: (at, way, L) => [
      { kind: "lump", at: at(0.965, -0.012, 0), size: [0.078 * L, 0.045 * L, 0.04 * L], along: way(1, -0.25, 0), k: 0.02 * L, mark: "nosepad", bone: "head" },
      // The pads that carry the whiskers
      { kind: "lump", at: at(0.86, -0.125, 0.075), size: [0.095 * L, 0.085 * L, 0.13 * L], along: way(1, -0.05, -0.12), k: 0.045 * L, mark: "nose", bone: "head" },
      { kind: "lump", at: at(0.9, -0.285, 0), size: [0.09 * L, 0.06 * L, 0.085 * L], along: way(1, 0.1, 0), k: 0.05 * L, mark: "chin", bone: "head" },
    ],
  },
  fore: {
    top: { x: 0.08, y: 1.03, z: 0.31 }, upper: { x: 0.135, y: 0.73, z: 0.49 }, middle: { x: 0.135, y: 0.57, z: 0.31 }, low: { x: 0.125, y: 0.24, z: 0.355 }, ankle: { x: 0.122, y: 0.082, z: 0.385 }, foot: { x: 0.122, y: 0.03, z: 0.435 },
    girth: { arm: [0.07, 0.1, 0.095], forearm: [0.064, 0.078, 0.076], forearmLow: [0.047, 0.053, 0.052], knee: [0.047, 0.05, 0.051], cannon: [0.043, 0.043, 0.045], cannonLow: [0.045, 0.04, 0.043], ankle: [0.052, 0.036, 0.041], pastern: [0.05, 0.032, 0.032] },
  },
  hind: {
    top: { x: 0.1, y: 0.84, z: -0.49 }, upper: { x: 0.137, y: 0.62, z: -0.3 }, middle: { x: 0.112, y: 0.3, z: -0.6 }, low: { x: 0.112, y: 0.3, z: -0.6 }, ankle: { x: 0.112, y: 0.074, z: -0.545 }, foot: { x: 0.112, y: 0.03, z: -0.49 },
    girth: { arm: [0.085, 0.1, 0.1], forearm: [0.062, 0.084, 0.09], forearmLow: [0.038, 0.047, 0.048], knee: [0.037, 0.041, 0.056], cannon: [0.036, 0.036, 0.042], cannonLow: [0.038, 0.036, 0.04], ankle: [0.047, 0.034, 0.038], pastern: [0.045, 0.031, 0.031] },
  },
  foot: { kind: "paw", fore: [0.078, 0.17, 0.076], hind: [0.068, 0.155, 0.07] },
  tail: [{ at: [0, 0.93, -0.69], side: 0.042, up: 0.04, down: 0.044 }, { at: [0, 0.86, -0.82], side: 0.029, up: 0.028, down: 0.029 }, { at: [0, 0.66, -0.94], side: 0.022, up: 0.021, down: 0.022 }, { at: [0, 0.44, -1.03], side: 0.018, up: 0.018, down: 0.018 }, { at: [0, 0.3, -1.14], side: 0.015, up: 0.015, down: 0.015 }],
  muscle: { shoulder: 1.05, triceps: 1.1, rump: 0.85, thigh: 1.08, gaskin: 1, chest: 1 },
};
