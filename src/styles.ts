// Styles: what an animal is made of. A style may change the measures, carve the body, and paint its skin. The skeleton and
// the gaits stay the same, so a creature of any style walks.
import type * as THREE from "three";
import type { Colour } from "./coat.ts";
import type { Plan } from "./quadruped.ts";
import type { Site } from "./site.ts";

export type Finish = { colour: Colour; rough: number; metal: number; /** Height above the skin in metres. */ height: number; glow?: Colour };
export type Style = {
  id: string; title: string; text: string;
  /** Other proportions. */ plan?(plan: Plan): Plan;
  /** Changes the distance to the skin. `h` is the height of the hip. */ carve?(d: number, x: number, y: number, z: number, h: number): number;
  /** Paints a place. Without it the coat of the animal is used. */ finish?(s: Site, h: number): Finish;
  natural?: false; fur?: false; facets?: boolean; glows?: boolean; eye?: string; eyes?: THREE.Material; other?(name: string): THREE.Material | undefined;
};
export const natural: Style = { id: "natural", title: "Natural", text: "Hair, hide, hoof and horn." };
