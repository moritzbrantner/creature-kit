import { reshape } from "../reshape.ts";
import { cattle } from "./cattle.ts";
import { hind } from "./deer.ts";
import { horse } from "./horse.ts";

/** A plains zebra: short in the leg, round in the body, with a heavy head. */
export const zebra = { ...reshape(horse, { scale: 0.86, legs: 0.96, depth: 1.03, width: 1.1, neck: 0.9, crest: 1.12, head: 1.08, foot: 0.92 }), switch: 0.42 };
/** Young animals stand on legs that are almost grown, under a short and narrow body, with a short face. */
export const foal = reshape(horse, { scale: 0.7, legs: 1.22, depth: 0.78, length: 0.8, width: 0.72, bone: 1.04, neck: 0.8, crest: 0.76, head: 0.86, fat: 1.14, eye: 1.18, tail: 0.7, muscle: 0.8 });
export const fawn = reshape(hind, { scale: 0.62, legs: 1.2, depth: 0.82, length: 0.8, width: 0.78, bone: 1.12, neck: 0.66, crest: 0.95, head: 0.88, fat: 1.2, eye: 1.16, tail: 0.8, muscle: 0.8 });
export const calf = reshape(cattle, { scale: 0.62, legs: 1.24, depth: 0.76, length: 0.8, width: 0.74, bone: 0.98, neck: 0.82, crest: 0.82, head: 0.86, fat: 1.12, eye: 1.12, tail: 0.9, muscle: 0.75, hornless: true });
