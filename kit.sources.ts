import type { Source } from "@moritzbrantner/asset-kit-core";

// `KIT_SOURCES=<folder>` reads the archives from a folder while they are being changed.
const local = process.env.KIT_SOURCES, from = (kit: string, file: string) => (local ? new URL(file, `file://${local.replace(/\/?$/, "/")}`).href : `https://github.com/moritzbrantner/${kit}/releases/download/sources-v1/${file}`);
export const sources: Source[] = [
  // The sculpted and painted bodies, made by scripts/bake.ts and scripts/birds.ts and packed by scripts/parts.ts.
  { name: "bodies", url: from("creature-kit", "creature-bodies.tar"), sha256: "63a811ac2a5a278eb69d1895022fba45c50c8d756676b81b687350d50271b050", license: "MIT AND CC0-1.0", credit: "Moritz Brantner. Stone photographed by ambientCG (CC0)" },
  // Trees to dress the scenes, cut from a build of vegetation-kit by village-kit's scripts/trees.ts.
  { name: "village-trees", url: from("village-kit", "village-trees.tar"), sha256: "fa807e2dc44190cb4298d0f64c8c2f2f81125db9770d7ef00efa6cddab5328d2", license: "MIT AND CC0-1.0", credit: "Moritz Brantner, vegetation-kit at 0190ddd, with leaf and bark scans by ambientCG and bark by Quaternius (CC0)", publish: ["tree.apple", "tree.pear", "tree.oak", "tree.birch", "bush.hawthorn-1", "bush.elder-1"], family: "Trees for the scenes" },
];
