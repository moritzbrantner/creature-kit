// Every animal the kit publishes: which body, which coat, which hair.
import { type BirdPlan, birds } from "./bird.ts";
import { coatOf, type Look } from "./coat.ts";
import { dragon, griffin, pegasus } from "./creatures.ts";
import { grooms } from "./groom.ts";
import type { Plan } from "./quadruped.ts";
import { cattle } from "./species/cattle.ts";
import { deer, hind } from "./species/deer.ts";
import { horse } from "./species/horse.ts";
import { wolf } from "./species/wolf.ts";
import { natural, type Style, styles } from "./styles.ts";
import { calf, fawn, foal, zebra } from "./species/young.ts";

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
  { name: "zebra", title: "Zebra", plan: zebra, size: 2048, levels: [24000, 7500, 2200, 700], beasts: [{ key: "zebra", title: "Zebra", coat: "zebra", groom: "zebra" }] },
  { name: "foal", title: "Foal", plan: foal, size: 1024, levels: [18000, 6000, 1800, 600], beasts: [
    { key: "horse.foal-bay", title: "Bay foal", coat: "bay", groom: "foal", look: { age: 0.1, seed: 3 } }, { key: "horse.foal-grey", title: "Dark foal that will turn grey", coat: "grey", groom: "foal", look: { age: 0.12, seed: 6 } },
  ] },
  { name: "fawn", title: "Fawn", plan: fawn, size: 1024, levels: [16000, 5500, 1700, 550], beasts: [{ key: "deer.fawn", title: "Red deer fawn", coat: "red deer", groom: "bare", look: { age: 0.05 } }] },
  { name: "calf", title: "Calf", plan: calf, size: 1024, levels: [18000, 6000, 1800, 600], beasts: [{ key: "cattle.calf-red", title: "Red calf", coat: "highland red", groom: "calf", look: { age: 0.1 } }, { key: "cattle.calf-friesian", title: "Black and white calf", coat: "friesian", groom: "smooth", look: { age: 0.1, seed: 9 } }] },
  { name: "griffin", title: "Griffin", plan: griffin, size: 2048, levels: [30000, 9000, 2600, 850], beasts: [{ key: "griffin", title: "Griffin", coat: "griffin", groom: "griffin" }] },
  { name: "dragon", title: "Dragon", plan: dragon, size: 2048, levels: [34000, 10000, 3000, 1000], beasts: [{ key: "dragon.red", title: "Red dragon", coat: "dragon red", groom: "bare" }, { key: "dragon.green", title: "Green dragon", coat: "dragon green", groom: "bare" }] },
  { name: "pegasus", title: "Winged horse", plan: pegasus, size: 2048, levels: [27000, 8500, 2400, 800], beasts: [{ key: "pegasus", title: "Winged white horse", coat: "white", groom: "horse" }] },
];
export const order = (b: Beast) => ({ key: b.key, coat: coatOf(b.coat), look: b.look, groom: grooms[b.groom] });
/** Which bodies are published in which other style. */
export const statues: Record<string, string[]> = { carved: ["horse", "stag", "wolf", "cattle"], stone: ["griffin", "dragon", "wolf"], spirit: ["stag", "wolf", "horse"] };
/** Every animal with the body it stands on. A key says the species first, and the style if it is not the natural one. */
export type Published = { key: string; title: string; family: string; style: Style; kind?: Kind; beast?: Beast; bird?: BirdPlan };
export const published: Published[] = [
  ...kinds.flatMap((kind) => kind.beasts.map((beast): Published => ({ key: beast.key, title: beast.title, family: ["griffin", "dragon", "pegasus"].includes(kind.name) ? "Creatures from parts" : kind.name === "wolf" ? "Hunters" : "Herd animals", style: natural, kind, beast }))),
  ...Object.values(birds).map((bird): Published => ({ key: `bird.${bird.name}`, title: bird.name === "rook" ? "Rook" : "White egret", family: "Birds", style: natural, bird })),
  ...styles.filter((s) => s !== natural).flatMap((style) => statues[style.id].map((name): Published => { const kind = kinds.find((k) => k.name === name)!; return { key: `${style.id}.${name}`, title: `${kind.title}, ${style.title.toLowerCase()}`, family: style.title, style, kind, beast: kind.beasts[0] }; })),
];
/** The measures of a published animal, as its style changed them. */
export const planOf = (p: Published): Plan => { if (!p.kind) throw new Error(`${p.key} has two legs`); return p.style.plan?.(p.kind.plan) ?? p.kind.plan; };
export const find = (key: string) => { const p = published.find((q) => q.key === key); if (!p) throw new Error(`No animal ${key}`); return p; };
