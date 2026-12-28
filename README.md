# Creature kit

Animals and monsters that hold the ground they walk on. Bodies are sculpted from anatomy, coats grow on the skin, monsters are joined from parts, and herds and flocks live from one seed.

![Horses drinking at a pool at first light](docs/pool.jpg)

**[Open the showcase](https://moritzbrantner.github.io/creature-kit/)**: drag the speed of a wolf, grow the dapples of a grey horse, build a monster, or frighten a herd. Any piece can be downloaded as GLB.

## What it does

| System | What you can rely on |
| --- | --- |
| **Gaits** (`gait`, `pose`, `clips`) | Walk, trot, canter and gallop follow from speed and the length of the legs, so a foal trots where its mother still walks. A foot that is down does not move: 0.0 mm on a straight way, flat or hilly, and less than 2 % of the hip height in a tight turn. Knees bend the right way, the back swings, and the head reaches the grass or the water. Any moment can be asked for in any order. |
| **Coats** (`coat`, `pattern`, `paint`, `hair`) | Dapples, stripes and spots grow by reaction and diffusion on the mesh itself, so there is no seam. A coat takes age, season and a seed. Grey foals are born dark. Hair lies along the body, manes and tails are combed over it, and wolves carry fur in shells. Feathers and scales overlap. |
| **Creatures from parts** (`compose`, `wing`) | Choose a body, a head, forelegs, horns, wings, a tail and a ridge. The measures are joined first and one skin is grown over them, so nothing has to be welded. The skeleton comes from the same measures, and the gaits work at once. |
| **Herds and flocks** (`herd`, `bird`, `flock`, `crowd`) | Grazing, following a leader to water, flight, and coming back. Alarm passes from one animal to the next. Bodies keep apart. Birds perch, rise, circle and return to their places. A herd is worked out once from its seed, and every member still sets its own feet. `Crowd` draws many animals with poses of their own in a few draw calls. |

## Styles

![The same wolf in stone, hair, wood and light](docs/styles.jpg)

**Natural**, **carved wood**, **weathered stone** and **spirit**. A style changes the measures, carves the body, and paints it. The skeleton stays the same. A style is one entry in `src/styles.ts`.

## Use the pieces

Download the archive of the [latest release](https://github.com/moritzbrantner/creature-kit/releases/latest). `kit.json` lists every piece with its levels of detail, cost, bounds, collision, clips, licence and origin. Files are glTF 2.0 in metres, Y up, without mesh compression. Textures are KTX2. Animals face +Z.

- **Clips**: `idle`, `alert`, `graze`, `walk`, `trot`, `canter` and `gallop`. Winged creatures also have `wings-stretch` and `wings-beat`. Birds have `perch`, `peck`, `fly` and `glide`. Clips run on the spot.
- **Moving without sliding**: `data.clips.walk.speed` is the speed in metres a second that belongs to the clip. Play the clip faster by the same share as the animal moves faster. `feet` tells when each foot comes down and lifts, as shares of the clip. Use it for sounds and prints.
- **Sockets**: `data.sockets` names a bone and a place on it for a rider, a bridle or a lantern.
- **Levels**: four for animals, three for birds. `distance` tells from where to use each one. All levels hang on the same bones, so a level can change in the middle of a clip.
- **Materials**: `hide` for the skin, `hair` and `fur` as cut-out strips and shells, `eye`, and `feathers` or `web` for wings. Vertex colours of hair and fur belong to the picture. The alpha of `fur` decides how long its hair is.

## Use the code

```sh
bun add "git+https://github.com/moritzbrantner/creature-kit.git#<commit>" three
```

```ts
import { apply, compose, find, planOf, rigOf, Track, Walker } from "@moritzbrantner/creature-kit";

const rig = rigOf(planOf(find("horse.bay"))), walker = new Walker(rig);
// A way as a function of distance, and a speed as a function of time.
const track = new Track((d) => ({ x: 0, z: d, heading: 0 }), (t) => Math.min(6, t), 60, { hip: walker.hip });
const pose = walker.pose(track, time, { ground: (x, z) => heightAt(x, z), mood: { look: 20 } });
apply(rig, bones, pose);   // bones of the file, in the order of rig.bones

const monster = compose({ body: "lion", head: "dragon", horns: "ram", wings: "web", tail: "spade" });
```

`herd({ members, seed, seconds, start, calls })` gives a `Track` and a mood for every member. `paint(canvas(...), coat, { age, season, seed })` paints a new coat for a body from a file.

To add a species, write its measures as a `Plan` in `src/species`, look at it with `bun scripts/sculpt.ts <name>`, and add it to `src/beasts.ts`. To add a coat, add an entry to `src/coat.ts`. To add a style, add an entry to `src/styles.ts`.

## Limits

- Four legs, or two legs and wings for birds. There are no people, snakes, fish or insects.
- Creatures on four legs do not fly. Their wings fold, spread and beat, but there is no flight for them.
- Gaits are kinematics. They know no weight, no stumbling and no jumping. In a turn tighter than about eight times the hip height a foot can slide by up to 2 % of the hip height.
- Collision is a set of boxes for the standing animal. There are no ragdolls.
- The coat of a wolf is drawn with cut-out shells, which cost many layers from close by. Use the second level when the wolf is not the subject.
- Herds avoid circles and each other. They do not look for a way round walls.
- The bodies are sculpted by numbers and not scanned. They hold up at about two metres. Lips, eyelids and the inside of the mouth are simple, and lids do not close.

## Build it

```sh
bun install
bun run check          # types, footfalls, patterns, joined bodies, herds, clips and files
bunx asset-kit all     # kit, page, pictures and archive in dist/
bunx asset-kit serve
```

The baked bodies lie in the release `sources-v1`. To bake them again you need `ktx` and a Python environment in `.kit/venv` with `xatlas`, `numpy` and `Pillow`. `bun scripts/bake.ts <kind> [style]` bakes one body, and `bun scripts/parts.ts <file.tar>` packs them.

## Credits

Code and models are MIT. The stone style uses [Rock043S](https://ambientcg.com/view?id=Rock043S) by ambientCG (CC0). Trees in the showcase come from [vegetation-kit](https://github.com/moritzbrantner/vegetation-kit), with leaf and bark scans by ambientCG and bark by Quaternius (CC0). Terrain, grass and water of the page are copied from [village-kit](https://github.com/moritzbrantner/village-kit). Skies and ground come with [asset-kit-core](https://github.com/moritzbrantner/asset-kit-core). Gait changes follow the rule of dynamic similarity by Alexander and Jayes (1983). Patterns follow the model of Gray and Scott.
