// Packs the baked bodies into one archive, which kit.sources.ts pins.      bun scripts/parts.ts <out.tar>
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { defineKit, type MadePiece, readGlb } from "@moritzbrantner/asset-kit-core";
import { buildKit } from "@moritzbrantner/asset-kit-core/build";
import { published } from "../src/beasts.ts";
import { tidy } from "../src/pieces.ts";

const [out] = process.argv.slice(2);
if (!out) throw new Error("Usage: bun scripts/parts.ts <out.tar>");
const read = async (key: string, level: number) => { const file = Bun.file(`.kit/bake/${key}.lod${level}.glb`); return await file.exists() ? tidy((await readGlb(new Uint8Array(await file.arrayBuffer()))).scene) : undefined; };
async function* pieces(): AsyncIterable<MadePiece> {
  for (const { key, title } of published) {
    const levels = [await read(key, 0), await read(key, 1), await read(key, 2), await read(key, 3)].filter((x) => x !== undefined);
    if (!levels.length) { console.log(`missing: ${key}`); continue; }
    yield { key, title, family: "Bodies", model: levels[0], levels: levels.slice(1).map((model, i) => ({ model, distance: 10 * (i + 1) })), collision: "none" };
  }
}
const root = resolve(".kit/parts");
await rm(root, { recursive: true, force: true }); await mkdir(root, { recursive: true });
await buildKit(defineKit({ name: "creature-bodies", title: "Creature bodies", budget: { triangles: 90_000, materials: 6, megabytes: 220 }, pieces: async () => pieces() as never }), root);
await writeFile(resolve(out), Bun.spawnSync(["tar", "--sort=name", "--mtime=2026-01-01", "--owner=0", "--group=0", "-cf", "-", "-C", join(root, "dist/kit"), "."], { maxBuffer: 2 ** 30 }).stdout);
console.log(new Bun.CryptoHasher("sha256").update(await Bun.file(resolve(out)).arrayBuffer()).digest("hex"));
