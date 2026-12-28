// bun scripts/bake.ts <kind> [style] [filter]     bakes one kind of animal into .kit/bake/<key>.<level>.glb
import { mkdirSync } from "node:fs";
import { writeGlb } from "@moritzbrantner/asset-kit-core";
import { kinds, order } from "../src/beasts.ts";
import { natural } from "../src/styles.ts";
import { animal } from "./animal.ts";

const [name, , only = "."] = process.argv.slice(2), kind = kinds.find((k) => k.name === name);
if (!kind) throw new Error(`No kind ${name}`);
const t0 = performance.now(), say = (text: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)}s ${text}`);
mkdirSync(".kit/bake", { recursive: true });
const made = await animal({ name, plan: kind.plan, style: natural, size: kind.size, levels: kind.levels, coats: kind.beasts.filter((b) => new RegExp(only).test(b.key)).map(order) }, say);
for (const { key, levels } of made) for (const [i, level] of levels.entries()) { const file = `.kit/bake/${key}.lod${i}.glb`, bytes = await writeGlb(level); await Bun.write(file, bytes); if (!i) say(`${file} ${(bytes.length / 1e6).toFixed(1)} MB`); }
