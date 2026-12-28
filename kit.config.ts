import { defineKit } from "@moritzbrantner/asset-kit-core";
import { sources } from "./kit.sources.ts";
import { pieces } from "./src/pieces.ts";

export default defineKit({
  name: "creature-kit",
  title: "Creature",
  sources,
  grounds: ["grass", "dirt", "rock"],
  budget: { triangles: 90_000, materials: 6, megabytes: 280 },
  pieces: (context) => pieces(context, process.env.KIT_ONLY ? new RegExp(process.env.KIT_ONLY) : undefined),
});
