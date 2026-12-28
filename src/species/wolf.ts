import type { Plan } from "../quadruped.ts";

/** A grey wolf, 0.8 m at the withers. The bulk of its winter coat is part of the body. */
export const wolf: Plan = {
  k: 0.026,
  trunk: [
    { z: -0.45, top: 0.735, bottom: 0.57, side: 0.07 }, { z: -0.36, top: 0.785, bottom: 0.52, side: 0.105 }, { z: -0.22, top: 0.79, bottom: 0.485, side: 0.118 }, { z: -0.06, top: 0.775, bottom: 0.45, side: 0.126 },
    { z: 0.08, top: 0.775, bottom: 0.415, side: 0.128 }, { z: 0.2, top: 0.8, bottom: 0.4, side: 0.12 }, { z: 0.3, top: 0.8, bottom: 0.415, side: 0.105 }, { z: 0.39, top: 0.75, bottom: 0.475, side: 0.08 },
  ],
  neck: [
    { at: [0, 0.64, 0.24], side: 0.1, up: 0.155, down: 0.19 }, { at: [0, 0.7, 0.37], side: 0.1, up: 0.135, down: 0.16 }, { at: [0, 0.775, 0.48], side: 0.09, up: 0.112, down: 0.13 }, { at: [0, 0.83, 0.565], side: 0.074, up: 0.086, down: 0.1 },
  ],
  head: {
    poll: { y: 0.87, z: 0.59 }, length: 0.29, pitch: 14, power: 2.3,
    rings: [
      { s: -0.04, top: 0.05, bottom: -0.24, side: 0.2 }, { s: 0.14, top: 0.13, bottom: -0.3, side: 0.245 }, { s: 0.32, top: 0.14, bottom: -0.27, side: 0.23 }, { s: 0.47, top: 0.085, bottom: -0.21, side: 0.155 },
      { s: 0.6, top: 0.03, bottom: -0.17, side: 0.108 }, { s: 0.78, top: 0.016, bottom: -0.17, side: 0.098 }, { s: 0.92, top: 0.01, bottom: -0.165, side: 0.086 }, { s: 0.98, top: -0.015, bottom: -0.14, side: 0.062 },
    ],
    eye: { s: 0.435, up: 0.035, side: 0.142, size: 0.043, forward: 48, lid: 1 },
    ear: { s: 0.11, up: 0.1, side: 0.135, length: 0.4, width: 0.115, way: [-0.12, 0.93, 0.26], open: [0.86, 0.06, 0.42], tip: 0.24 },
    nostril: { s: 0.995, up: -0.022, side: 0.027, size: 0.017, way: [0.6, -0.2, 0.7] },
    mouth: [[0.56, -0.135], [0.68, -0.128], [0.8, -0.12], [0.9, -0.11], [0.97, -0.1], [1.0, -0.098]],
    cheek: { s: 0.18, up: -0.09, side: 0.15, size: [0.085, 0.12, 0.13] },
    extra: (at, way, L) => [
      { kind: "lump", at: at(0.975, -0.012, 0), size: [0.046 * L, 0.036 * L, 0.03 * L], along: way(1, -0.1, 0), k: 0.014 * L, mark: "nosepad", bone: "head" },
      { kind: "lump", at: at(0.8, -0.06, 0.045), size: [0.05 * L, 0.05 * L, 0.13 * L], along: way(1, 0.06, -0.08), k: 0.05 * L, mark: "nose", bone: "head" },
    ],
  },
  fore: {
    top: { x: 0.055, y: 0.765, z: 0.19 }, upper: { x: 0.085, y: 0.54, z: 0.32 }, middle: { x: 0.084, y: 0.435, z: 0.185 }, low: { x: 0.074, y: 0.175, z: 0.222 }, ankle: { x: 0.074, y: 0.055, z: 0.25 }, foot: { x: 0.074, y: 0.018, z: 0.285 },
    girth: { arm: [0.042, 0.062, 0.058], forearm: [0.034, 0.043, 0.042], forearmLow: [0.024, 0.028, 0.027], knee: [0.0255, 0.027, 0.028], cannon: [0.024, 0.024, 0.025], cannonLow: [0.026, 0.023, 0.024], ankle: [0.029, 0.021, 0.024], pastern: [0.027, 0.018, 0.018] },
  },
  hind: {
    top: { x: 0.068, y: 0.64, z: -0.31 }, upper: { x: 0.09, y: 0.485, z: -0.18 }, middle: { x: 0.072, y: 0.245, z: -0.405 }, low: { x: 0.072, y: 0.245, z: -0.405 }, ankle: { x: 0.072, y: 0.05, z: -0.365 }, foot: { x: 0.072, y: 0.018, z: -0.33 },
    girth: { arm: [0.056, 0.066, 0.066], forearm: [0.039, 0.054, 0.058], forearmLow: [0.0225, 0.029, 0.03], knee: [0.0225, 0.025, 0.036], cannon: [0.0215, 0.022, 0.025], cannonLow: [0.0225, 0.022, 0.024], ankle: [0.027, 0.02, 0.023], pastern: [0.025, 0.018, 0.018] },
  },
  foot: { kind: "paw", fore: [0.043, 0.105, 0.046], hind: [0.039, 0.098, 0.043] },
  tail: [{ at: [0, 0.71, -0.42], side: 0.038, up: 0.036, down: 0.038 }, { at: [0, 0.675, -0.51], side: 0.044, up: 0.042, down: 0.044 }, { at: [0, 0.57, -0.585], side: 0.056, up: 0.052, down: 0.054 }, { at: [0, 0.43, -0.625], side: 0.052, up: 0.05, down: 0.05 }, { at: [0, 0.31, -0.64], side: 0.03, up: 0.03, down: 0.03 }],
  muscle: { shoulder: 0.7, triceps: 0.72, rump: 0.6, thigh: 1, gaskin: 1, chest: 0.6 },
};
