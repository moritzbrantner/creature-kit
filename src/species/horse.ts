import type { Plan } from "../quadruped.ts";

/** A light riding horse, 1.55 m at the withers. */
export const horse: Plan = {
  k: 0.045,
  trunk: [
    { z: -0.8, top: 1.4, bottom: 0.98, side: 0.14 },
    { z: -0.7, top: 1.475, bottom: 0.94, side: 0.19 },
    { z: -0.52, top: 1.53, bottom: 0.92, side: 0.24, wide: 0.55 },
    { z: -0.28, top: 1.515, bottom: 0.885, side: 0.25, wide: 0.55 },
    { z: -0.05, top: 1.48, bottom: 0.82, side: 0.268, wide: 0.5 },
    { z: 0.14, top: 1.485, bottom: 0.785, side: 0.258, wide: 0.5 },
    { z: 0.32, top: 1.54, bottom: 0.78, side: 0.205, wide: 0.42 },
    { z: 0.48, top: 1.5, bottom: 0.81, side: 0.165, wide: 0.42 },
    { z: 0.64, top: 1.38, bottom: 0.9, side: 0.13, wide: 0.42 },
  ],
  neck: [
    { at: [0, 1.22, 0.4], side: 0.125, up: 0.31, down: 0.32 },
    { at: [0, 1.38, 0.59], side: 0.108, up: 0.255, down: 0.265 },
    { at: [0, 1.57, 0.745], side: 0.086, up: 0.2, down: 0.2 },
    { at: [0, 1.75, 0.87], side: 0.074, up: 0.16, down: 0.155 },
    { at: [0, 1.875, 0.95], side: 0.07, up: 0.1, down: 0.13 },
  ],
  head: {
    poll: { y: 1.955, z: 0.965 }, length: 0.6, pitch: 50, power: 2.5,
    rings: [
      { s: -0.02, top: 0.04, bottom: -0.2, side: 0.1 },
      { s: 0.12, top: 0.085, bottom: -0.32, side: 0.145 },
      { s: 0.3, top: 0.085, bottom: -0.36, side: 0.155 },
      { s: 0.48, top: 0.065, bottom: -0.29, side: 0.122 },
      { s: 0.66, top: 0.035, bottom: -0.2, side: 0.088 },
      { s: 0.8, top: 0.014, bottom: -0.178, side: 0.08 },
      { s: 0.92, top: -0.008, bottom: -0.19, side: 0.084 },
      { s: 0.985, top: -0.045, bottom: -0.17, side: 0.062 },
    ],
    eye: { s: 0.33, up: -0.012, side: 0.142, size: 0.036, forward: 18 },
    ear: { s: 0.02, up: 0.05, side: 0.085, length: 0.29, width: 0.056, way: [-0.62, 0.78, 0.16], open: [0.75, 0.35, 0.62] },
    nostril: { s: 0.915, up: -0.055, side: 0.062, size: 0.028, long: 1.25 },
    mouth: [[0.84, -0.136], [0.89, -0.121], [0.94, -0.114], [0.985, -0.112], [1.02, -0.114]],
    cheek: { s: 0.24, up: -0.17, side: 0.1, size: [0.052, 0.145, 0.185] },
    extra: (at, way, L) => [
      { kind: "lump", at: at(0.9, -0.185, 0), size: [0.045 * L, 0.03 * L, 0.055 * L], along: way(1, 0.1, 0), k: 0.04 * L, mark: "chin", bone: "head" },
      { kind: "lump", at: at(0.965, -0.06, 0.02), size: [0.05 * L, 0.05 * L, 0.04 * L], along: way(1, -0.4, 0), k: 0.04 * L, mark: "nose", bone: "head" },
    ],
  },
  fore: {
    top: { x: 0.1, y: 1.46, z: 0.3 }, upper: { x: 0.17, y: 1.07, z: 0.575 }, middle: { x: 0.165, y: 0.885, z: 0.36 }, low: { x: 0.155, y: 0.475, z: 0.405 }, ankle: { x: 0.152, y: 0.205, z: 0.4 }, foot: { x: 0.152, y: 0.07, z: 0.47 },
    girth: { arm: [0.07, 0.11, 0.1], forearm: [0.066, 0.086, 0.08], forearmLow: [0.041, 0.049, 0.047], knee: [0.043, 0.046, 0.043], cannon: [0.027, 0.029, 0.039], cannonLow: [0.025, 0.027, 0.038], ankle: [0.034, 0.035, 0.044], pastern: [0.027, 0.03, 0.031] },
  },
  hind: {
    top: { x: 0.13, y: 1.22, z: -0.56 }, upper: { x: 0.172, y: 0.975, z: -0.38 }, middle: { x: 0.142, y: 0.6, z: -0.69 }, low: { x: 0.142, y: 0.6, z: -0.69 }, ankle: { x: 0.142, y: 0.215, z: -0.685 }, foot: { x: 0.142, y: 0.07, z: -0.615 },
    girth: { arm: [0.1, 0.11, 0.11], forearm: [0.066, 0.1, 0.105], forearmLow: [0.042, 0.054, 0.054], knee: [0.043, 0.046, 0.066], cannon: [0.028, 0.031, 0.04], cannonLow: [0.026, 0.028, 0.038], ankle: [0.036, 0.037, 0.046], pastern: [0.028, 0.032, 0.032] },
  },
  foot: { kind: "hoof", fore: [0.058, 0.128, 0.08], hind: [0.054, 0.124, 0.078] },
  tail: [
    { at: [0, 1.42, -0.8], side: 0.045, up: 0.04, down: 0.045 }, { at: [0, 1.385, -0.9], side: 0.034, up: 0.032, down: 0.035 }, { at: [0, 1.27, -0.965], side: 0.026, up: 0.025, down: 0.027 }, { at: [0, 1.12, -0.985], side: 0.016, up: 0.016, down: 0.017 },
  ],
  switch: 0.22,
  muscle: { shoulder: 1, triceps: 1, rump: 1, thigh: 1, gaskin: 1, chest: 1 },
};
