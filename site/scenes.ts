import type { Control, ShowScene, Values, View } from "@moritzbrantner/asset-kit-core/stage";
import * as THREE from "three";
import { find, planOf } from "../src/beasts.ts";
import { coatOf } from "../src/coat.ts";
import type { Parts } from "../src/compose.ts";
import { flock } from "../src/flock.ts";
import { cruise, gaitName, type Stance, straight, strideLength, Track } from "../src/gait.ts";
import { type Call, herd } from "../src/herd.ts";
import { bakedOf, canvas, dye, paint } from "../src/paint.ts";
import { apply, type Ground, Walker } from "../src/pose.ts";
import { boneOf, legs, type Rig, rigOf } from "../src/rig.ts";
import { mist } from "./air.ts";
import { field, land, type Pool, shore } from "./field.ts";
import { smooth } from "./noise.ts";
import { creature } from "./shape.ts";
import { Birds, Stock } from "./stock.ts";
import { water } from "./water.ts";

const range = (key: string, label: string, min: number, max: number, step: number, value: number, more: Partial<Control> = {}): Control => ({ key, label, type: "range", min, max, step, value, ...more } as Control);
const choice = (key: string, label: string, options: Record<string, string>, value: string, more: Partial<Control> = {}): Control => ({ key, label, type: "choice", options: Object.entries(options).map(([v, l]) => ({ value: v, label: l })), value, ...more } as Control);
const toggle = (key: string, label: string, value: boolean, more: Partial<Control> = {}): Control => ({ key, label, type: "toggle", value, ...more } as Control), seed = (value: number): Control => ({ key: "seed", label: "Seed", type: "seed", value });
const n = (v: Values, k: string) => Number(v[k]);
/** `cam=x,y,z,x,y,z,fov` in the address overrides the view, for pictures. */
const seen = (view: View): View => { const q = new URLSearchParams(location.hash.split("?")[1]).get("cam")?.split(",").map(Number); return q ? { position: [q[0], q[1], q[2]], target: [q[3], q[4], q[5]], fov: q[6] ?? view.fov } : view; };

// ---- First light at the pool

const pool: ShowScene = {
  id: "pool", title: "First light at the pool", mood: "dusk", ground: "none", haze: 0.0052, bloom: 0.14, turnSky: 24, duration: 90, start: 37,
  text: "Horses come down to drink, deer keep to the edge of the wood, and cattle graze behind. Let the time run: something frightens the horses, the rooks go up, and later everyone comes back. All of it follows from the seed.",
  controls: [seed(5), range("alarm", "Alarm after", 44, 70, 1, 56, { unit: "s" }), range("mist", "Mist", 0, 2, 0.1, 1, { live: true })],
  async build(stage, v) {
    const s = n(v, "seed"), alarm = n(v, "alarm"), hole: Pool = { at: [0, 0], radius: 5.6, wild: 0.24, seed: s }, ground = land(s, 1, hole), level = -0.06, lips: Ground = (x, z) => Math.max(level, ground(x, z)), view: View = seen({ position: [-5.4, 1.32, 5.6], target: [1.6, 0.95, -2.6], fov: 38 }), object = new THREE.Group();
    const horses = await Stock.of(stage, ["horse.chestnut", "horse.foal-bay", "horse.grey", "horse.piebald", "horse.bay", "horse.foal-grey", "horse.black"]), deer = await Stock.of(stage, ["deer.stag", "deer.hind", "deer.hind", "deer.fawn", "deer.hind", "deer.hind"], 1), cattle = await Stock.of(stage, ["cattle.highland-red", "cattle.highland-black", "cattle.calf-red", "cattle.dun", "cattle.highland-red", "cattle.friesian", "cattle.calf-friesian"], 1);
    const seconds = 92, avoid = [{ x: 0, z: 0, radius: 5.0 }], from = { x: -16, z: 6 }, flee: Call = { at: alarm, do: "flee", from, seconds: 7 };
    const h1 = herd({ members: horses.members({ 1: 0, 5: 4 }), seed: s, seconds, start: { x: 10, z: -9, radius: 4 }, avoid, calls: [{ at: 0, do: "graze", round: { x: 10, z: -9 }, radius: 4 }, { at: 3, do: "go", to: { x: 3.4, z: -2.6 }, radius: 4.2, drink: true }, flee, { at: alarm + 15, do: "graze", round: { x: 14, z: -16 }, radius: 7 }] });
    const h2 = herd({ members: deer.members({ 3: 1 }), seed: s + 1, seconds, start: { x: -7, z: -27, radius: 6 }, avoid, calls: [{ at: 0, do: "graze", round: { x: -7, z: -27 }, radius: 6 }, { ...flee, at: alarm + 1, seconds: 5 }, { at: alarm + 14, do: "graze", round: { x: -4, z: -38 }, radius: 7 }] });
    const h3 = herd({ members: cattle.members({ 2: 0, 6: 5 }), seed: s + 2, seconds, start: { x: 25, z: -30, radius: 9 }, avoid, calls: [{ at: 0, do: "graze", round: { x: 25, z: -30 }, radius: 9 }] });
    const on = (x: number, z: number, heading: number) => ({ at: [x, ground(x, z), z] as [number, number, number], heading }), rooks = await Birds.of(stage, "rook", 28), egrets = await Birds.of(stage, "egret", 3);
    const edge = (a: number, inside: number) => { let r = 9; while (shore(hole, Math.cos(a) * r, Math.sin(a) * r) > -inside) r -= 0.02; return [Math.cos(a) * r, Math.sin(a) * r] as const; };
    const w1 = flock({ count: 3, seed: s + 3, seconds, perches: [on(...edge(3.75, 0.35), 1.2), on(...edge(4.25, 0.3), 0.4), on(...edge(3.2, 0.25), 2.2)], air: { at: [-10, 9, -14], radius: 9 }, calls: [{ at: alarm + 0.4, do: "rise", from: [from.x, 0, from.z] }, { at: alarm + 14, do: "roost" }], speed: 7 });
    const w2 = flock({ count: 28, seed: s + 4, seconds, perches: Array.from({ length: 28 }, (_, i) => { const a = i * 2.4, r = 1.1 * Math.sqrt(i + 1), x = 12 + Math.cos(a) * r * 1.5, z = -22 + Math.sin(a) * r; return on(x, z, a * 3); }), air: { at: [2, 11, -20], radius: 12 }, calls: [{ at: 14, do: "rise" }, { at: 40, do: "roost" }, { at: alarm + 0.8, do: "rise", from: [from.x, 0, from.z] }, { at: alarm + 16, do: "roost" }] });
    const sheet = water([0, 0], 9.5, level), fog = mist([0, 0], 6.5), back = await field(stage, ground, { seed: s, from: [view.position[0], view.position[2]], look: [2, -3], pool: hole, clear: 26, trees: 14, blades: 7000, cards: 40_000, tall: 0.75, planted: [{ key: "tree.oak", at: [-14, -19], size: 1.1 }, { key: "tree.birch", at: [-19, -13] }, { key: "bush.hawthorn-1", at: [-10.5, -14] }, { key: "tree.oak", at: [31, -19], size: 1.15 }, { key: "bush.elder-1", at: [-9, -7.5], size: 0.8 }] });
    object.add(horses.object, deer.object, cattle.object, rooks.object, egrets.object, sheet.object, fog.object, back.object);
    let thick = n(v, "mist");
    const sample = (t: number, camera: THREE.Camera) => {
      const eye = camera.position; horses.herd(t, eye, h1, ground, lips); deer.herd(t, eye, h2, ground); cattle.herd(t, eye, h3, ground); rooks.fly(t, eye, w2); egrets.fly(t, eye, w1);
      const drinking = horses.hips.flatMap((hip, i) => { const m = h1.mood(i, t), q = h1.spot(i, t), ahead = hip * 1.42, x = q.x + Math.sin(q.heading) * ahead, z = q.z + Math.cos(q.heading) * ahead; return (m.graze ?? 0) > 0.9 && ground(x, z) < level ? [{ x, z, strength: 1 }] : []; });
      sheet.sample(t, drinking); fog.object.visible = thick > 0; fog.sample(t); fog.object.traverse((o) => { if (o instanceof THREE.Sprite) o.material.opacity *= thick; });
    };
    const first = new THREE.PerspectiveCamera(); first.position.set(...view.position); sample(37, first);
    return { object, sample, camera: view, set: (q) => { thick = n(q, "mist"); }, facts: () => ({ Animals: 20, Birds: 31 }), dispose() { horses.dispose(); deer.dispose(); cattle.dispose(); } };
  },
};

// ---- A world that travels under an animal, so that the viewer stays beside it

/** Prints of feet that stay on the ground for a while. */
function prints(count: number, size: number) {
  const g = new THREE.CircleGeometry(0.5, 14); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ name: "print", color: "#1c140c", transparent: true, opacity: 0.62, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), count), up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
  m.frustumCulled = false; m.userData.guide = true; m.renderOrder = 1;
  return { object: m, set(list: { x: number; z: number; heading: number }[], ground: Ground) { list.slice(0, count).forEach((p, i) => { const e = 0.06; normal.set(ground(p.x - e, p.z) - ground(p.x + e, p.z), 2 * e, ground(p.x, p.z - e) - ground(p.x, p.z + e)).normalize(); m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, ground(p.x, p.z) + 0.008, p.z), new THREE.Quaternion().setFromUnitVectors(up, normal).multiply(new THREE.Quaternion().setFromAxisAngle(up, p.heading)), new THREE.Vector3(size, 1, size * 1.25))); }); m.count = Math.min(count, list.length); m.instanceMatrix.needsUpdate = true; } };
}
/** The bones as lines that shine through the skin. */
function lines(rig: Rig) {
  const pairs = rig.bones.flatMap((b, i) => (b.parent > 0 && !/^(ear|ray)/.test(b.name) ? [[b.parent, i]] : [])), at = new Float32Array(pairs.length * 6), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(at, 3));
  const object = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#ffd08a", depthTest: false, transparent: true, opacity: 0.95 })); object.frustumCulled = false; object.renderOrder = 9; object.userData.guide = true;
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  return { object, set(pose: ReturnType<Walker["pose"]>) { const turn: THREE.Quaternion[] = [], place: THREE.Vector3[] = []; rig.bones.forEach((b, i) => { if (b.parent < 0) { turn.push(pose.turns[0].clone()); place.push(pose.root.clone()); return; } const from = rig.bones[b.parent].at; p.set(b.at[0] - from[0], b.at[1] - from[1], b.at[2] - from[2]); if (b.name === "loin") p.copy(pose.waist); place.push(p.clone().applyQuaternion(turn[b.parent]).add(place[b.parent])); turn.push(q.copy(turn[b.parent]).multiply(pose.turns[i]).clone()); }); pairs.forEach(([a, b], i) => { at.set(place[a].toArray(), i * 6); at.set(place[b].toArray(), i * 6 + 3); }); g.attributes.position.needsUpdate = true; } };
}
const LAP = 15;
/** A round course on the meadow, `side` metres outside its middle line. */
const course = (side = 0) => (d: number): Stance => { const a = d / LAP; return { x: Math.cos(a) * (LAP + side), z: -Math.sin(a) * (LAP + side), heading: Math.PI + a }; };
/** Moves the world so that a place on the course lies in the middle and the animal always looks the same way. */
const travel = (world: THREE.Object3D, at: Stance, y: number) => { world.rotation.y = -at.heading; world.position.set(-at.x, -y, -at.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -at.heading); world.updateMatrixWorld(true); };

const beasts = { "horse.chestnut": "Horse", "deer.stag": "Red deer stag", "wolf.timber": "Wolf", "cattle.highland-red": "Highland cow", zebra: "Zebra", "horse.foal-bay": "Foal", griffin: "Griffin", "dragon.red": "Dragon", pegasus: "Winged horse" };
const gaits: ShowScene = {
  id: "gaits", title: "Feet that hold the ground", mood: "day", ground: "none", haze: 0.0026, duration: 30, start: 6.2, turnSky: 60,
  text: "Drag the speed. The animal passes from walk to trot, canter and gallop at the speeds at which its legs ask for it. Each foot comes down on its own print and stays there until it lifts, on any slope. A small animal changes gait earlier than a large one.",
  controls: [choice("beast", "Animal", beasts, "horse.chestnut"), range("speed", "Speed", 0, 10, 0.1, 3.4, { live: true, unit: "m/s" }), range("rough", "Rough ground", 0, 2.5, 0.25, 1.25), range("graze", "Lower the head", 0, 1, 0.05, 0, { live: true }), toggle("bones", "Show the bones", false, { live: true })],
  async build(stage, v) {
    const key = String(v.beast), rough = n(v, "rough"), base = land(8, 0.8), ground: Ground = (x, z) => base(x, z) + rough * (0.17 * Math.sin(x * 0.83 + 1) * Math.cos(z * 0.71) + 0.09 * Math.sin(x * 1.9 + z * 1.3) + 0.028 * Math.sin(x * 4.3 - z * 3.1)), stock = await Stock.of(stage, [key]), rig = rigOf(planOf(find(key))), walker = new Walker(rig), [hip] = stock.hips, object = new THREE.Group(), world = new THREE.Group();
    const size = rig.plan.foot, steps = prints(40, Math.max(size.hind[0], size.fore[0]) * 1.9), skeleton = lines(rig), back = await field(stage, ground, { seed: 8, from: [LAP + 6, 0], look: [LAP, 0], around: true, clear: 27, trees: 22, blades: 9000, cards: 46_000, tall: 0.42 });
    world.add(stock.object, steps.object, skeleton.object, back.object); object.add(world);
    let speed = n(v, "speed"), graze = n(v, "graze"), track = straight(hip, speed), now = 0; const make = () => { track = new Track(course(), () => speed, 31, { hip }); };
    const set = (q: Values) => { speed = n(q, "speed"); graze = n(q, "graze"); skeleton.object.visible = q.bones === true; make(); }; set(v);
    const eye = new THREE.Vector3(), foot = { fore: rig.bones[rig.index[boneOf("fore", "foot", "L")]].at, hind: rig.bones[rig.index[boneOf("hind", "foot", "L")]].at };
    const sample = (t: number, camera: THREE.Camera) => {
      now = t; const at = track.body(t); travel(world, at, ground(at.x, at.z) * 0.6); eye.copy(camera.position).applyMatrix4(world.matrixWorld.clone().invert());
      stock.walk(t, eye, [track], { ground, mood: () => ({ graze: graze * (speed < 0.5 * cruise("trot", hip) ? 1 : 0.35) }) });
      if (skeleton.object.visible) skeleton.set(walker.pose(track, t, { ground, mood: { graze } }));
      const marks = legs.flatMap((leg) => track.steps[leg].filter((q) => q.on <= t && q.on > t - 40).map((q) => { const p = track.body((q.on + Math.min(q.off, q.on + 3)) / 2), end = leg.startsWith("fore") ? foot.fore : foot.hind, m = leg.endsWith("L") ? 1 : -1; return { on: q.on, heading: p.heading, x: p.x + Math.sin(p.heading) * (end[2] + size.hind[2] * 0.3) + Math.cos(p.heading) * end[0] * m, z: p.z + Math.cos(p.heading) * (end[2] + size.hind[2] * 0.3) - Math.sin(p.heading) * end[0] * m }; })).sort((a, b) => b.on - a.on);
      steps.set(speed > 0 ? marks : [], ground);
    };
    const s = Math.max(1, rig.plan.head.poll.y / 1.5, (rig.plan.wings ? 1.5 : 0)), view: View = seen({ position: [4.6 * s, 1.35 * s, 1.7 * s], target: [0, 0.78 * s, 0.1], fov: 38 }), first = new THREE.PerspectiveCamera(); first.position.set(...view.position); sample(6.2, first);
    return { object, set, sample, camera: view, facts: () => ({ Gait: gaitName(speed, hip), Stride: speed > 0 ? `${strideLength(speed, hip).toFixed(2)} m` : "none", "Feet on the ground": speed > 0 ? legs.filter((l) => track.foot(l, now).planted).length : 4, "Height of the hip": `${hip.toFixed(2)} m` }), dispose() { stock.dispose(); } };
  },
};

// ---- Coats

const wardrobe: Record<string, { label: string; grown: string; young?: string; coat: string }> = {
  grey: { label: "Grey horse", grown: "horse.grey", young: "horse.foal-grey", coat: "grey" }, piebald: { label: "Piebald horse", grown: "horse.piebald", young: "horse.foal-bay", coat: "piebald" }, chestnut: { label: "Chestnut horse", grown: "horse.chestnut", young: "horse.foal-bay", coat: "chestnut" }, bay: { label: "Bay horse", grown: "horse.bay", young: "horse.foal-bay", coat: "bay" },
  zebra: { label: "Zebra", grown: "zebra", coat: "zebra" }, deer: { label: "Red deer", grown: "deer.hind", young: "deer.fawn", coat: "red deer" }, stag: { label: "Highland stag", grown: "deer.stag", young: "deer.fawn", coat: "highland deer" }, friesian: { label: "Black and white cow", grown: "cattle.friesian", young: "cattle.calf-friesian", coat: "friesian" }, highland: { label: "Highland cow", grown: "cattle.highland-red", young: "cattle.calf-red", coat: "highland red" },
  timber: { label: "Timber wolf", grown: "wolf.timber", coat: "timber wolf" }, white: { label: "White wolf", grown: "wolf.white", coat: "white wolf" }, black: { label: "Black wolf", grown: "wolf.black", coat: "black wolf" },
};
const coats: ShowScene = {
  id: "coats", title: "A coat grown on the skin", mood: "day", ground: "none", haze: 0.0026, duration: 24, start: 2, turnSky: 60,
  text: "Every coat is painted here, now, on the body you see. Dapples and stripes grow on the skin itself until they fit it, so there is no seam. Change the age: a grey foal is born dark, and a red deer fawn has spots. Draw a seed for another animal of the same breed.",
  controls: [choice("coat", "Coat", Object.fromEntries(Object.entries(wardrobe).map(([k, w]) => [k, w.label])), "grey"), range("age", "Age", 0, 1, 0.05, 0.6), range("season", "Winter", 0, 1, 0.1, 0), seed(3)],
  async build(stage, v) {
    const w = wardrobe[String(v.coat)], age = n(v, "age"), key = age < 0.3 && w.young ? w.young : w.grown, plan = planOf(find(key)), rig = rigOf(plan), walker = new Walker(rig), { scene } = await stage.load(key), object = new THREE.Group(), ground = land(3, 0.6), t0 = performance.now();
    let hide!: THREE.SkinnedMesh; const hair: THREE.SkinnedMesh[] = []; scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; if (m.name === "hide") hide = m; else if (m.name !== "eyes") hair.push(m); m.frustumCulled = false; });
    const painted = paint(canvas(bakedOf(hide, rig), plan, rig), coatOf(w.coat), { age, season: n(v, "season"), seed: n(v, "seed") }), took = performance.now() - t0, map = new THREE.DataTexture(painted.data, painted.size, painted.size);
    map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 8; map.needsUpdate = true;
    const stuff = (hide.material as THREE.MeshStandardMaterial).clone(); stuff.map = map; hide.material = stuff;
    const maned = /horse/.test(key), own = (m: THREE.Mesh) => !(maned || (key === "zebra" && m.name === "hair1"));
    for (const m of hair) { m.geometry = m.geometry.clone(); dye(m, painted, own(m)); }
    const bones = rig.bones.map((b) => { const o = scene.getObjectByName(b.name); if (!o) throw new Error(`No bone ${b.name}`); return o; }), track = new Track(() => ({ x: 0, z: 0, heading: 0 }), () => 0, 25, { hip: walker.hip });
    object.add(scene, (await field(stage, ground, { seed: 3, from: [4, 1.6], clear: 22, trees: 18, blades: 9000, cards: 40_000, tall: 0.5 })).object);
    const s = plan.head.poll.y / 1.55, sample = (t: number) => { apply(rig, bones, walker.pose(track, 1, { ground, clock: t, mood: { look: 22 * Math.sin(t * 0.5) * smooth(0.2, 0.8, Math.abs(Math.sin(t * 0.21))), raise: 4 } })); }; sample(2);
    return { object, sample, camera: seen({ position: [3.7 * s, 1.35 * s, 1.75 * s], target: [0, 0.82 * s, 0.12 * s], fov: 36 }), facts: () => ({ "Painted in": `${(took / 1000).toFixed(1)} s`, Texels: (painted.size ** 2).toLocaleString("en") }), dispose() { map.dispose(); stuff.dispose(); for (const m of hair) m.geometry.dispose(); } };
  },
};

// ---- Creatures from parts

const parts: ShowScene = {
  id: "parts", title: "A creature from parts", mood: "dusk", ground: "none", haze: 0.004, duration: 30, start: 5, turnSky: 42, bloom: 0.1,
  text: "Choose a body, a head, horns, wings and a tail. The kit joins their measures and then grows one skin over all of them, so there is no seam to hide. The skeleton comes from the same measures, and the new creature walks at once.",
  controls: [choice("body", "Body", { lion: "Lion", horse: "Horse", stag: "Deer", wolf: "Wolf", cattle: "Bull" }, "lion"), choice("head", "Head", { eagle: "Eagle", dragon: "Dragon", horse: "Horse", stag: "Deer", wolf: "Wolf", cattle: "Cow", lion: "Lion" }, "dragon"), choice("horns", "Horns", { none: "None", antlers: "Antlers", ram: "Ram", long: "Long", crown: "Crown" }, "ram"),
    choice("wings", "Wings", { none: "None", feather: "Feathers", web: "Skin" }, "web"), choice("forelegs", "Forelegs", { own: "Of the body", talons: "Talons", lion: "Lion", horse: "Horse" }, "talons"), choice("tail", "Tail", { own: "Of the body", whip: "Whip", spade: "Spade", brush: "Brush" }, "spade"), choice("ridge", "Ridge", { none: "None", spikes: "Spikes", plates: "Plates" }, "plates"),
    range("neck", "Neck", 0.6, 1.6, 0.05, 1.05), range("headSize", "Size of the head", 0.8, 1.6, 0.05, 1.1), choice("cover", "Skin", { "dragon green": "Green scales", "dragon red": "Red scales", griffin: "Feathers and hair", "timber wolf": "Wolf", bay: "Bay horse", "red deer": "Red deer" }, "dragon green"), range("speed", "Speed", 0, 9, 0.1, 1.7, { live: true, unit: "m/s" }), range("spread", "Spread the wings", 0, 1, 0.05, 0.75, { live: true })],
  async build(stage, v) {
    const t0 = performance.now(), recipe: Parts = { body: v.body as Parts["body"], head: v.head as Parts["head"], horns: v.horns as Parts["horns"], wings: v.wings as Parts["wings"], wingSpan: v.wings === "web" ? 1.9 : 1.7, tail: v.tail as Parts["tail"], ridge: v.ridge as Parts["ridge"], neck: n(v, "neck"), headSize: n(v, "headSize"), scale: 1.35, ...(v.forelegs === "own" ? {} : { forelegs: v.forelegs as Parts["forelegs"] }) };
    const made = creature(recipe, String(v.cover)), took = performance.now() - t0, base = land(21, 0.9), ground: Ground = (x, z) => base(x, z) + 0.12 * Math.sin(x * 0.8 + 1) * Math.cos(z * 0.7), object = new THREE.Group(), world = new THREE.Group(), { hip } = made.walker;
    world.add(made.object, (await field(stage, ground, { seed: 21, from: [LAP + 6, 0], look: [LAP, 0], around: true, clear: 27, trees: 22, blades: 8000, cards: 42_000, tall: 0.5 })).object); object.add(world);
    let track!: Track, spread = 0, speed = 0; const set = (q: Values) => { speed = n(q, "speed"); spread = n(q, "spread"); track = new Track(course(), () => speed, 31, { hip }); }; set(v);
    const sample = (t: number) => { const at = track.body(t); travel(world, at, ground(at.x, at.z) * 0.6); made.pose(track, t, { ground, mood: { wings: spread, beat: spread * (4 + 9 * Math.sin(t * 2.1)), look: 16 * Math.sin(t * 0.7), jaw: 5 } }); }; sample(5);
    const s = made.plan.head.poll.y;
    return { object, set, sample, camera: seen({ position: [2.5 * s, 1.0 * s, 2.3 * s], target: [0, 0.62 * s, 0.05], fov: 42 }), facts: () => ({ "Made in": `${(took / 1000).toFixed(1)} s`, Bones: made.rig.bones.length, Gait: gaitName(speed, hip) }), dispose: made.dispose };
  },
};

// ---- Herd and flock

const herds: Record<string, { label: string; keys: string[]; young: string }> = { deer: { label: "Red deer", keys: ["deer.hind"], young: "deer.fawn" }, horse: { label: "Horses", keys: ["horse.bay", "horse.chestnut", "horse.black", "horse.grey", "horse.piebald"], young: "horse.foal-bay" }, zebra: { label: "Zebras", keys: ["zebra"], young: "zebra" }, cattle: { label: "Cattle", keys: ["cattle.friesian", "cattle.dun"], young: "cattle.calf-friesian" } };
const flight: ShowScene = {
  id: "herd", title: "A herd takes fright", mood: "dusk", ground: "none", haze: 0.0036, duration: 48, start: 17.6, turnSky: -35,
  text: "The nearest animal sees the wolf first, and the alarm runs through the herd. They bunch, turn together and keep out of each other's way, and the birds between them go up. Every animal has its own pose and its own footfalls. The herd is worked out once, so the timeline can jump.",
  controls: [choice("kind", "Herd", Object.fromEntries(Object.entries(herds).map(([k, h]) => [k, h.label])), "deer"), range("count", "Animals", 8, 60, 1, 34), range("birds", "Birds", 0, 80, 5, 45), range("alarm", "The wolf comes after", 8, 24, 1, 15, { unit: "s" }), seed(4)],
  async build(stage, v) {
    const s = n(v, "seed"), count = n(v, "count"), alarm = n(v, "alarm"), h = herds[String(v.kind)], ground = land(s + 30, 1.5), object = new THREE.Group(), keys: string[] = [], mothers: Record<number, number> = {};
    while (keys.length < count) { const i = keys.length; keys.push(v.kind === "deer" && i === 0 ? "deer.stag" : h.keys[Math.floor(((i * 7 + s) % 11) / 11 * h.keys.length)]); if (i % 5 === 3 && keys.length < count && h.young !== "zebra") { mothers[keys.length] = i; keys.push(h.young); } }
    const animals = await Stock.of(stage, keys, 1), wolf = await Stock.of(stage, ["wolf.timber"]), seconds = 50, from = { x: -15, z: 7 };
    const all = herd({ members: animals.members(mothers), seed: s, seconds, start: { x: 0, z: 0, radius: 4 + Math.sqrt(count) * 1.25 }, calls: [{ at: 0, do: "graze", round: { x: 0, z: 0 }, radius: 4 + Math.sqrt(count) * 1.25 }, { at: alarm, do: "flee", from, seconds: 8 }, { at: alarm + 17, do: "graze", round: { x: 34, z: -16 }, radius: 8 }] });
    // The wolf runs in, sees that it was seen, and turns away.
    const hip = wolf.hips[0], run = cruise("gallop", hip) * 0.8, way = (d: number): Stance => { const a = Math.min(d, 26) / 26, k = Math.max(0, d - 26) / 9, turn = Math.min(k, 2.2), heading = 1.85 + turn, x0 = -27 + Math.sin(1.85) * a * 26, z0 = 11 + Math.cos(1.85) * a * 26, R = 9; if (d <= 26) return { x: x0, z: z0, heading }; const more = Math.max(0, k - 2.2) * R; return { x: x0 + R * (Math.cos(1.85) - Math.cos(heading)) + Math.sin(heading) * more, z: z0 + R * (Math.sin(heading) - Math.sin(1.85)) + Math.cos(heading) * more, heading }; };
    const hunt = new Track(way, (t) => (t < alarm - 1.5 ? 0 : t < alarm + 3.4 ? run * smooth(alarm - 1.5, alarm - 0.4, t) : run + (cruise("trot", hip) - run) * smooth(alarm + 3.4, alarm + 5.5, t)), seconds, { hip }), birds = n(v, "birds"), rooks = birds ? await Birds.of(stage, "rook", birds) : undefined;
    const air = birds ? flock({ count: birds, seed: s + 9, seconds, perches: Array.from({ length: birds }, (_, i) => { const a = i * 2.4, r = 1.5 * Math.sqrt(i + 1), x = 5 + Math.cos(a) * r * 1.3, z = 7 + Math.sin(a) * r * 0.8; return { at: [x, ground(x, z), z] as [number, number, number], heading: a * 5 }; }), air: { at: [4, 10, -8], radius: 13 }, calls: [{ at: alarm + 0.3, do: "rise", from: [from.x, 0, from.z] }, { at: alarm + 20, do: "roost" }] }) : undefined;
    const view: View = seen({ position: [15, 4.2, 17], target: [1, 0.6, -1.5], fov: 40 }); object.add(animals.object, wolf.object, (await field(stage, ground, { seed: s + 30, from: [view.position[0], view.position[2]], clear: 36, trees: 18, blades: 6000, cards: 46_000, tall: 0.55 })).object); if (rooks) object.add(rooks.object);
    const sample = (t: number, camera: THREE.Camera) => { animals.herd(t, camera.position, all, ground); wolf.walk(t, camera.position, [hunt], { ground, mood: () => ({ ears: t > alarm - 2 ? 10 : 0 }) }); if (rooks && air) rooks.fly(t, camera.position, air); };
    const first = new THREE.PerspectiveCamera(); first.position.set(...view.position); sample(alarm + 2.6, first);
    const took = all.fright.filter(Number.isFinite); return { object, sample, camera: view, facts: () => ({ Animals: count, Birds: birds, "Alarm through the herd in": `${(Math.max(...took) - Math.min(...took)).toFixed(1)} s` }), dispose() { animals.dispose(); wolf.dispose(); } };
  },
};

// ---- Styles

const rows: Record<string, { label: string; keys: string[] }> = { wolf: { label: "Wolf", keys: ["stone.wolf", "wolf.timber", "carved.wolf", "spirit.wolf"] }, stag: { label: "Stag", keys: ["carved.stag", "deer.stag", "spirit.stag"] }, horse: { label: "Horse", keys: ["carved.horse", "horse.grey", "spirit.horse"] }, cattle: { label: "Cow", keys: ["carved.cattle", "cattle.highland-red"] }, griffin: { label: "Griffin", keys: ["stone.griffin", "griffin"] }, dragon: { label: "Dragon", keys: ["stone.dragon", "dragon.red"] } };
const styles: ShowScene = {
  id: "styles", title: "One animal, four materials", mood: "dusk", ground: "none", haze: 0.004, duration: 30, start: 5, turnSky: 42, bloom: 0.2,
  text: "Hair and hide, limewood cut with a knife, weathered stone, and threads of light. A style changes the shape, the paint and how light meets the surface. The skeleton stays the same, so a carved wolf walks as a wolf does.",
  controls: [choice("animal", "Animal", Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, r.label])), "wolf"), range("speed", "Speed", 0, 8, 0.1, 1.2, { live: true, unit: "m/s" })],
  async build(stage, v) {
    const { keys } = rows[String(v.animal)], stock = await Stock.of(stage, keys), wide = Math.max(1.15, stock.hips[0] * 1.35) * (/griffin|dragon/.test(keys[0]) ? 1.6 : 1), base = land(21, 0.7), ground: Ground = (x, z) => base(x, z) + 0.08 * Math.sin(x * 0.8 + 1) * Math.cos(z * 0.7), object = new THREE.Group(), world = new THREE.Group();
    world.add(stock.object, (await field(stage, ground, { seed: 21, from: [LAP + 6, 0], look: [LAP, 0], around: true, clear: 29, trees: 22, blades: 9000, cards: 42_000, tall: 0.4 })).object); object.add(world);
    const side = (i: number) => (i - (keys.length - 1) / 2) * wide; let tracks: Track[] = []; const set = (q: Values) => { const speed = n(q, "speed"); tracks = keys.map((_, i) => { const k = (LAP + side(i)) / LAP; return new Track((d) => course(side(i))((d + (i % 2 ? 0.35 : -0.25) * wide) / k), () => speed * k, 31, { hip: stock.hips[i] }); }); }; set(v);
    const eye = new THREE.Vector3(), middle = course(), sample = (t: number, camera: THREE.Camera) => { const at = middle(tracks[0].distance(t) / ((LAP + side(0)) / LAP)); travel(world, at, ground(at.x, at.z) * 0.6); eye.copy(camera.position).applyMatrix4(world.matrixWorld.clone().invert()); stock.walk(t, eye, tracks, { ground, mood: (i) => ({ look: 10 * Math.sin(t * 0.6 + i * 2) }) }); };
    const s = stock.hips[0], span = wide * keys.length, view: View = seen({ position: [span * 0.62, 1.15 * s + 0.35, 2.1 * s + span * 0.72], target: [0, 0.72 * s, 0], fov: 38 }), first = new THREE.PerspectiveCamera(); first.position.set(...view.position); sample(5, first);
    return { object, set, sample, camera: view, facts: () => Object.fromEntries(keys.map((k) => [find(k).style.title, `${(stage.piece(k).files[0].triangles / 1000).toFixed(0)}k triangles`])), dispose() { stock.dispose(); } };
  },
};

export const scenes: ShowScene[] = [pool, gaits, coats, parts, flight, styles];

