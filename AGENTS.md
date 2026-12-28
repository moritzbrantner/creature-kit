# Creature kit

- `src/` holds the systems and knows nothing of `site/`. `flesh` turns shapes into a distance function and a skin. `quadruped` turns the measures of a species (`Plan`) into shapes. `rig` gives bones and weights. `gait` and `pose` make an animal walk. `coat`, `pattern`, `hair`, `styles` and `paint` cover it. `compose` joins parts of plans. `herd`, `flock` and `crowd` make many.
- Animals face +Z, their left side is +X, units are metres. Every bone rests without a turn, so a pose is a list of turns.
- Everything follows from seed and options. Motion is a closed function of time, or a table worked out once. Do not keep state from frame to frame: scenes are scrubbed, reversed and photographed.
- A change to a plan, a coat or hair needs a new bake: `bun scripts/bake.ts <kind> [style] [filter]` (about 80 seconds and 3 GB each), `bun scripts/birds.ts`, then `bun scripts/parts.ts <file.tar>`. Upload the archive to a release under a new name and pin its hash in `kit.sources.ts`. Never replace or delete what `sources-v1` holds. `KIT_SOURCES=<folder>` reads archives from a folder while you work.
- Look at bodies as clay first: `bun scripts/sculpt.ts <species>` draws them from all sides in seconds. Solve the shape there before you bake.
- `test/gait.test.ts` holds the promise about feet. `SHOW=1` prints the numbers. `test/pieces.test.ts` opens the files: winding, weights, levels, clips.
- Hair strips must face away from the skin. Two-sided materials turn their normals, so a strip that is wound the wrong way is lit from inside and looks black.
- Stripes need a direction in one substance only. Spots need large seeds. Both were found by trial and are noted in `pattern.ts`.
- All coats of one kind share mesh, normal and roughness textures. Only the colour differs, and the build stores equal pictures once.
- `bun run check`, then `bunx asset-kit all`. `KIT_ONLY="^(horse|wolf)"` builds a few pieces only. `cam=x,y,z,x,y,z,fov` in the address of a scene sets a free view.
