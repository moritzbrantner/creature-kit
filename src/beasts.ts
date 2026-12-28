// Every animal the kit publishes: which body, which coat, which hair.
import { coatOf, type Look } from "./coat.ts";
import { grooms } from "./groom.ts";
import type { Plan } from "./quadruped.ts";
import { cattle } from "./species/cattle.ts";
import { deer, hind } from "./species/deer.ts";
import { horse } from "./species/horse.ts";
import { wolf } from "./species/wolf.ts";

export type Beast = { key: string; title: string; coat: string; groom: string; look?: Look };
/** Animals that share a body share its mesh and its relief, and differ in colour and hair. */
export type Kind = { name: string; title: string; plan: Plan; size: number; levels: number[]; beasts: Beast[] };
export const kinds: Kind[] = [
  { name: "horse", title: "Horse", plan: horse, size: 2048, levels: [26000, 8000, 2200, 700], beasts: [
    { key: "horse.bay", title: "Bay horse", coat: "bay", groom: "horse" },
    { key: "horse.chestnut", title: "Chestnut horse", coat: "chestnut", groom: "horse", look: { seed: 7 } },
    { key: "horse.grey", title: "Dapple grey horse", coat: "grey", groom: "horse", look: { age: 0.62 } },
    { key: "horse.black", title: "Black horse", coat: "black", groom: "horse", look: { seed: 2 } },
    { key: "horse.piebald", title: "Piebald horse", coat: "piebald", groom: "horse", look: { seed: 5 } },
  ] },
  { name: "stag", title: "Red deer stag", plan: deer, size: 2048, levels: [26000, 8000, 2400, 800], beasts: [
    { key: "deer.stag", title: "Red deer stag in summer", coat: "red deer", groom: "stag" },
    { key: "deer.stag-winter", title: "Red deer stag in winter", coat: "highland deer", groom: "stag", look: { season: 1 } },
  ] },
  { name: "hind", title: "Red deer hind", plan: hind, size: 2048, levels: [22000, 7000, 2000, 650], beasts: [
    { key: "deer.hind", title: "Red deer hind in summer", coat: "red deer", groom: "bare" },
    { key: "deer.hind-winter", title: "Red deer hind in winter", coat: "highland deer", groom: "bare", look: { season: 1 } },
  ] },
  { name: "wolf", title: "Wolf", plan: wolf, size: 2048, levels: [20000, 6500, 1900, 650], beasts: [
    { key: "wolf.timber", title: "Timber wolf", coat: "timber wolf", groom: "wolf", look: { season: 0.6 } },
    { key: "wolf.black", title: "Black wolf", coat: "black wolf", groom: "wolf", look: { season: 0.3 } },
    { key: "wolf.white", title: "White wolf", coat: "white wolf", groom: "wolf", look: { season: 1 } },
  ] },
  { name: "cattle", title: "Cattle", plan: cattle, size: 2048, levels: [24000, 7500, 2200, 700], beasts: [
    { key: "cattle.highland-red", title: "Red highland cow", coat: "highland red", groom: "shaggy" },
    { key: "cattle.highland-black", title: "Black highland cow", coat: "highland black", groom: "shaggy" },
    { key: "cattle.dun", title: "Dun cow", coat: "dun", groom: "smooth" },
    { key: "cattle.friesian", title: "Black and white cow", coat: "friesian", groom: "smooth" },
  ] },
];
export const order = (b: Beast) => ({ key: b.key, coat: coatOf(b.coat), look: b.look, groom: grooms[b.groom] });
