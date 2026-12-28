import { showcase } from "@moritzbrantner/asset-kit-core/stage";
import { scenes } from "./scenes.ts";

await showcase({
  title: "Creature",
  tagline: "Animals and monsters with feet that hold the ground, coats that grow, and herds that think of their neighbours.",
  repository: "https://github.com/moritzbrantner/creature-kit",
  theme: { accent: "#d8a56a", paper: "#1b1a17", ink: "#efe9dc" },
  scenes,
});
