// bun scripts/bake.ts <kind> [style] [filter]     bakes one kind of animal into .kit/bake/<key>.<level>.glb
import { mkdirSync } from "node:fs";
import { writeGlb } from "@moritzbrantner/asset-kit-core";
import { kinds, order, statues } from "../src/beasts.ts";
import { type Photograph, styles } from "../src/styles.ts";
import { animal } from "./animal.ts";

const [name, styleId = "natural", only = "."] = process.argv.slice(2), kind = kinds.find((k) => k.name === name), style = styles.find((s) => s.id === styleId);
if (!kind || !style) throw new Error(`No ${kind ? "style" : "kind"} ${kind ? styleId : name}`);
if (style.finish && !statues[style.id].includes(name)) throw new Error(`${name} is not published in ${style.title}`);
const t0 = performance.now(), say = (text: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)}s ${text}`);
mkdirSync(".kit/bake", { recursive: true });
/** A photographed surface from ambientCG as linear numbers. The pictures lie in .kit/photo. */
async function photograph(id: string): Promise<Photograph> {
  const size = 1024, run = Bun.spawnSync([".kit/venv/bin/python", "-I", "-c", "import sys; from PIL import Image; o = sys.stdout.buffer; [o.write(Image.open(f'{sys.argv[1]}_{k}.jpg').convert(m).resize((1024, 1024)).tobytes()) for k, m in (('Color', 'RGB'), ('Displacement', 'L'))]", `.kit/photo/${id}_1K-JPG`]);
  if (run.exitCode) throw new Error(run.stderr.toString());
  const raw = run.stdout, n = size * size; return { size, span: 1, colour: Float32Array.from({ length: n * 3 }, (_, i) => (raw[i] / 255) ** 2.2), height: Float32Array.from({ length: n }, (_, i) => raw[n * 3 + i] / 255) };
}
const coats = style.finish ? [{ ...order(kind.beasts[0]), key: `${style.id}.${name}` }] : kind.beasts.filter((b) => new RegExp(only).test(b.key)).map(order);
const made = await animal({ name: `${name}-${style.id}`, plan: kind.plan, style, size: kind.size, levels: kind.levels, coats, photograph: style.photograph ? await photograph(style.photograph) : undefined }, say);
for (const { key, levels } of made) for (const [i, level] of levels.entries()) { const file = `.kit/bake/${key}.lod${i}.glb`, bytes = await writeGlb(level); await Bun.write(file, bytes); if (!i) say(`${file} ${(bytes.length / 1e6).toFixed(1)} MB`); }
