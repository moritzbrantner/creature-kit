// From measures to files: skin, texture atlas, hair, levels of detail and skeleton of one animal, in as many coats as wanted.
import * as THREE from "three";
import { bleed, cover } from "../src/atlas.ts";
import { type Coat, type Colour, grown, ink, type Look, screen, strands, tiles, vanes } from "../src/coat.ts";
import { eyes, iris } from "../src/eye.ts";
import { body, type Shape, skin, type Surface, unit, type Vec } from "../src/flesh.ts";
import type { Groom } from "../src/groom.ts";
import { comb, locks, shells, stubble } from "../src/hair.ts";
import { clamp, hash, noise, step } from "../src/noise.ts";
import { canvasCell, grow, Nearby } from "../src/pattern.ts";
import { flesh, headFrame, type Plan } from "../src/quadruped.ts";
import { type Rig, rigOf, skeletonOf, weigh } from "../src/rig.ts";
import { blank, channels, hollow, layOf, siter, survey, surveyor } from "../src/site.ts";
import type { Photograph, Style } from "../src/styles.ts";
import { feathers, plumage, veins, web } from "../src/wing.ts";
import { largest, picture, thin, unwrap } from "./mesh.ts";

export type Order = {
  name: string; plan: Plan; shapes?: Shape[]; rig?: Rig; style: Style; size: number; /** Triangles of each level. */ levels: number[];
  photograph?: Photograph; coats: { key: string; coat: Coat; look?: Look; groom?: Groom }[];
};
type Part = { position: Float32Array; normal: Float32Array; uv: Float32Array; index: Uint32Array; colour?: Float32Array };
export type Made = { key: string; levels: THREE.Group[]; rig: Rig; triangles: number[] };

const LOCK = 0.06;
export async function animal(order: Order, say: (text: string) => void): Promise<Made[]> {
  const { name, style, size: SIZE, photograph } = order, levelsOf = order.levels.map((n) => Math.round(n * (style.share ?? 1))), plan = style.plan?.(order.plan) ?? order.plan, H = plan.hind.top.y, L = plan.head.length, { at } = headFrame(plan.head);
  const shapes = order.shapes ?? flesh(plan), smooth = body(shapes, { floor: 0 }), solid = style.carve ? body(shapes, { floor: 0, extra: (d, x, y, z) => style.carve!(d, x, y, z, H) }) : smooth;
  const fine = largest(skin(solid, H * (plan.wings ? 0.0065 : 0.0048), [{ axis: 2, from: plan.head.poll.z - 0.08 * L, to: 9, cell: L * 0.0068 }, { axis: 1, from: at(1, -0.25, 0)[1], to: at(0, 0.6, 0)[1], cell: L * 0.0075 }, { axis: 0, from: -0.22 * L, to: 0.22 * L, cell: L * 0.007 }]));
  say(`${fine.index.length / 3} triangles of flesh`);
  const marks = survey(smooth, fine, L), look1 = surveyor(smooth, L);
  const middle = at(0.55, -0.05, 0), low = await thin(fine, levelsOf[0], undefined, style.facets ? 0.2 : 0.02);
  // The face gets more of the texture than the flank: it is unwrapped from a copy whose head is larger.
  const whole = unwrap(low, SIZE, name, (p) => { const d = Math.hypot(p[0], p[1] - middle[1], p[2] - middle[2]) / L, k = 1 + 0.75 * clamp((0.95 - d) / 0.4); return [p[0] * k, middle[1] + (p[1] - middle[1]) * k, middle[2] + (p[2] - middle[2]) * k]; });
  const mesh: Part & { from: Uint32Array } = style.facets ? facet(whole) : { ...whole, from: Uint32Array.from({ length: whole.position.length / 3 }, (_, i) => i) };
  say(`${mesh.index.length / 3} triangles, ${mesh.position.length / 3} points`);
  const rig = order.rig ?? rigOf(plan), hold = weigh(rig, smooth, whole, 10), lay = layOf(rig), sky = hollow(solid, whole, H), { position: P0, normal: N0, uv: U0 } = whole;
  const { position: P, normal: N, uv: U, index: I } = mesh, points = P0.length / 3, lays0 = new Float32Array(points * 3), ao = Float32Array.from(mesh.from, (i) => sky[i]), lays = new Float32Array(P.length);
  for (let i = 0; i < points; i++) lays0.set(lay(hold.joints, hold.weights, i), i * 3);
  mesh.from.forEach((i, o) => lays.set(lays0.subarray(i * 3, i * 3 + 3), o * 3));
  const map = cover(mesh, SIZE), near = new Nearby(fine.position, H * 0.009), site = siter(plan), n = SIZE * SIZE;
  const jobs = order.coats.map(({ coat, look, ...rest }) => {
    const full = grown({ seed: 4, ...look }), growth = style.finish ? undefined : coat.growth?.(full, plan);
    let grownOn: { near: Nearby; mark: Float32Array } | undefined;
    if (growth) { const canvas = skin(smooth, canvasCell(growth)); grownOn = { near: new Nearby(canvas.position, canvasCell(growth) * 1.6), mark: grow(canvas, growth) }; }
    return { ...rest, coat, look: full, grownOn, colour: new Uint8Array(n * (style.clear ? 4 : 3)) };
  });
  const normal = new Uint8Array(n * 3), orm = new Uint8Array(n * 3), glow = style.glows ? new Uint8Array(n * 3) : undefined;
  const ids = new Int32Array(5), ws = new Float32Array(5), id3 = new Int32Array(3), w3 = new Float32Array(3), wide = H * 0.0011;
  const markAt = (g: { near: Nearby; mark: Float32Array } | undefined, p: Vec) => { if (!g) return 0; let sum = 0; const got = g.near.find(p[0], p[1], p[2], id3, w3); for (let x = 0; x < got; x++) sum += g.mark[id3[x]] * w3[x]; return sum; };
  for (let o = 0; o < n; o++) {
    const t = map.triangle[o];
    if (t < 0) continue;
    const i = I[t], j = I[t + 1], k = I[t + 2], a = map.a[o], b = map.b[o], c = 1 - a - b, mix = (x: Float32Array, d: number) => x[i * 3 + d] * a + x[j * 3 + d] * b + x[k * 3 + d] * c;
    const p: Vec = [mix(P, 0), mix(P, 1), mix(P, 2)], m: Vec = [mix(N, 0), mix(N, 1), mix(N, 2)];
    let l = Math.hypot(...m) || 1; m[0] /= l; m[1] /= l; m[2] /= l;
    const got = near.find(p[0], p[1], p[2], ids, ws, fine.normal, m[0], m[1], m[2]), q: Vec = [0, 0, 0], ch = blank();
    for (let e = 0; e < got; e++) { const v = ids[e], w = ws[e]; q[0] += fine.normal[v * 3] * w; q[1] += fine.normal[v * 3 + 1] * w; q[2] += fine.normal[v * 3 + 2] * w; for (const key of channels) ch[key] += marks[key][v] * w; }
    if (!got || style.facets) q.splice(0, 3, ...m);
    // Where horn meets skin the points of the mesh are too far apart, so the body itself is asked.
    if ((ch.horn > 0.01 && ch.horn < 0.99) || (ch.plate > 0.01 && ch.plate < 0.99)) look1(p[0], p[1], p[2], ch);
    l = Math.hypot(...q) || 1; q[0] /= l; q[1] /= l; q[2] /= l;
    // The hair lies in the skin.
    const way: Vec = [mix(lays, 0), mix(lays, 1), mix(lays, 2)], d = way[0] * q[0] + way[1] * q[1] + way[2] * q[2];
    way[0] -= q[0] * d; way[1] -= q[1] * d; way[2] -= q[2] * d; l = Math.hypot(...way) || 1; way[0] /= l; way[1] /= l; way[2] /= l;
    const side: Vec = [q[1] * way[2] - q[2] * way[1], q[2] * way[0] - q[0] * way[2], q[0] * way[1] - q[1] * way[0]], shade = ao[i] * a + ao[j] * b + ao[k] * c, f: Vec = [...q];
    let rough = 0.7, metal = 0, tiling = 0, gloss = 0, lit = 0.55 + 0.45 * shade;
    if (style.finish) {
      // A finish is a height above the skin. Its slope turns the normal.
      const thread = style.clear ? strands(p, way, H * 0.004) : 0.5, made = style.finish(site(p, q, ch, shade, thread), H, photograph), e = H * 0.0014, lift = (d: Vec) => style.finish!(site([p[0] + d[0] * e, p[1] + d[1] * e, p[2] + d[2] * e], q, ch, shade), H, photograph).height;
      if (!style.clear) { const hx = lift(side), hy = lift(way); for (let x = 0; x < 3; x++) f[x] -= clamp((hx - made.height) / e, -1.2, 1.2) * side[x] + clamp((hy - made.height) / e, -1.2, 1.2) * way[x]; }
      ({ rough, metal } = made); lit = style.clear ? 1 : 0.35 + 0.65 * shade;
      for (const job of jobs) { const w = style.clear ? 4 : 3; for (let x = 0; x < 3; x++) job.colour[o * w + x] = screen(made.colour[x] * lit); if (w === 4) job.colour[o * 4 + 3] = 255 * (made.cover ?? 1); }
      if (glow) for (let x = 0; x < 3; x++) glow[o * 3 + x] = screen(made.glow?.[x] ?? 0);
    } else {
      const hair = (1 - ch.horn) * (1 - ch.bare) * (1 - ch.dark) * (1 - ch.plate), e = wide * 0.5, tile = jobs[0].coat.cover?.(site(p, q, ch, shade)), at = (p: Vec) => (tile!.kind === "feathers" || ch.face < 0.5 ? vanes : tiles)(p, way, q, tile!.size, tile!.long);
      let s0 = 0.5, luck = 0.5;
      if (tile) {
        const t0 = at(p), r = tile.size * 0.07, tx = at([p[0] + side[0] * r, p[1] + side[1] * r, p[2] + side[2] * r]), ty = at([p[0] + way[0] * r, p[1] + way[1] * r, p[2] + way[2] * r]), deep = tile.kind === "scales" ? 2.4 : 1.5, on = 1 - ch.horn;
        const barb = tile.kind === "feathers" ? strands(p, unit([way[0] + side[0] * Math.sign(t0.shaft - 0.5) * 0.4, way[1] + side[1] * 0.4, way[2] + side[2] * 0.4]), wide, 3) - 0.5 : 0;
        for (let x = 0; x < 3; x++) f[x] -= ((clamp((tx.height - t0.height) / 0.07, -3, 3) * side[x] + clamp((ty.height - t0.height) / 0.07, -3, 3) * way[x]) * deep * 0.16 + barb * 0.25 * side[x]) * on;
        s0 = clamp(t0.height + barb * 0.35 + (tile.kind === "feathers" ? t0.shaft * 0.12 : 0)); luck = t0.luck; tiling = on; gloss = tile.kind === "scales" ? 0.26 : 0.06;
      } else {
        s0 = strands(p, way, wide);
        const bump = (strands([p[0] + side[0] * e, p[1] + side[1] * e, p[2] + side[2] * e], way, wide) - s0) * 1.05 * hair * (1 - ch.face * 0.4);
        for (let x = 0; x < 3; x++) f[x] -= side[x] * bump;
      }
      if (hair < 0.9) {
        const g = H * 0.0035, pore = (x: number, y: number, z: number) => noise(x / g, y / g, z / g, 3), h0 = pore(...p), r = H * 0.0012;
        const grain = ch.horn > 0.5 ? [noise(p[0] * 420, p[1] * 60, p[2] * 420, 8), 0] : [pore(p[0] + side[0] * r, p[1] + side[1] * r, p[2] + side[2] * r) - h0, pore(p[0] + way[0] * r, p[1] + way[1] * r, p[2] + way[2] * r) - h0], amount = ch.horn > 0.5 ? 0.07 : 0.3 * Math.max(ch.bare, ch.plate);
        for (let x = 0; x < 3; x++) f[x] -= (grain[0] * side[x] + grain[1] * way[x]) * amount;
      }
      const root = tiling ? 1 - tiling * (gloss > 0.1 ? 0.42 : 0.55) * (1 - step(0.02, 0.42, s0)) : 0.84 + 0.16 * s0 * hair + 0.08 * (1 - hair);
      for (const job of jobs) { const here = site(p, q, ch, shade, s0, markAt(job.grownOn, p)); here.tile = luck; const rgb = job.coat.paint(here, job.look); for (let x = 0; x < 3; x++) job.colour[o * 3 + x] = screen(rgb[x] * root * lit); }
      rough = clamp(0.72 - (s0 - 0.5) * 0.16 - ch.bare * 0.3 - ch.dark * 0.25 - ch.horn * 0.22 + (plan.foot.kind === "hoof" ? -0.12 : 0.06) - gloss * (0.4 + 0.6 * s0), 0.25);
    }
    // Into the frame of the texture.
    const e1: Vec = [P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]], e2: Vec = [P[k * 3] - P[i * 3], P[k * 3 + 1] - P[i * 3 + 1], P[k * 3 + 2] - P[i * 3 + 2]];
    const u1 = U[j * 2] - U[i * 2], v1 = U[j * 2 + 1] - U[i * 2 + 1], u2 = U[k * 2] - U[i * 2], v2 = U[k * 2 + 1] - U[i * 2 + 1], det = u1 * v2 - u2 * v1 || 1e-12;
    const T: Vec = [0, 1, 2].map((x) => (e1[x] * v2 - e2[x] * v1) / det) as Vec, dt = T[0] * m[0] + T[1] * m[1] + T[2] * m[2];
    T[0] -= m[0] * dt; T[1] -= m[1] * dt; T[2] -= m[2] * dt; l = Math.hypot(...T) || 1; T[0] /= l; T[1] /= l; T[2] /= l;
    const B: Vec = [m[1] * T[2] - m[2] * T[1], m[2] * T[0] - m[0] * T[2], m[0] * T[1] - m[1] * T[0]], flip = det < 0 ? -1 : 1;
    // Rows run down in the picture and glTF's green points up the picture.
    let nx = f[0] * T[0] + f[1] * T[1] + f[2] * T[2], ny = -(f[0] * B[0] + f[1] * B[1] + f[2] * B[2]) * flip, nz = Math.max(0.15, f[0] * m[0] + f[1] * m[1] + f[2] * m[2]);
    l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    normal[o * 3] = 127.5 + nx * 127.5; normal[o * 3 + 1] = 127.5 + ny * 127.5; normal[o * 3 + 2] = 127.5 + nz * 127.5;
    orm[o * 3] = 255 * shade; orm[o * 3 + 1] = 255 * rough; orm[o * 3 + 2] = 255 * metal;
  }
  for (const x of [normal, orm, ...(glow ? [glow] : []), ...jobs.map((j) => j.colour)]) bleed(x, x.length / n, map);
  say("painted");
  const [normalMap, ormMap, glowMap] = await Promise.all([picture(normal, SIZE, SIZE, "normal"), picture(orm, SIZE, SIZE / 2, "orm"), glow ? picture(glow, SIZE, SIZE, "color") : undefined]);
  // Coarser skins keep the texture, so they are thinned with it.
  const skins = [mesh];
  for (const target of levelsOf.slice(1)) { const t = await thin(whole, target, whole.uv, 0.2), part = { ...t, uv: t.uv! }; if (!style.facets) skins.push(part); else { const cut = facet(part); skins.push({ ...cut, from: cut.from.map((i) => t.from[i]) }); } }
  const down = style.bald ? undefined : await thin(whole, 4400, whole.uv, 0.2);
  const ball = eyes(plan), m0 = ball.position.length / 3, headOnly = { joints: new Uint8Array(m0 * 4), weights: new Float32Array(m0 * 4) }; for (let i = 0; i < m0; i++) { headOnly.joints[i * 4] = rig.index.head; headOnly.weights[i * 4] = 1; }
  const gather = (from: ArrayLike<number>) => { const joints = new Uint8Array(from.length * 4), weights = new Float32Array(from.length * 4); for (let i = 0; i < from.length; i++) { joints.set(hold.joints.subarray(from[i] * 4, from[i] * 4 + 4), i * 4); weights.set(hold.weights.subarray(from[i] * 4, from[i] * 4 + 4), i * 4); } return { joints, weights }; };
  const lockMap = await picture(locks(512, 4), 512, 512, "cut"), furMap = await picture(stubble(256), 256, 256, "cut"), finder = new Nearby(P0, H * 0.03);
  const featherStuff = plan.wings?.kind === "feather" ? new THREE.MeshStandardMaterial({ name: "feathers", map: await picture(feathers(512), 512, 512, "cut"), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, vertexColors: true }) : undefined;
  const webStuff = plan.wings?.kind === "web" ? new THREE.MeshStandardMaterial({ name: "web", map: await picture(veins(1024), 1024, 1024, "color"), side: THREE.DoubleSide, roughness: 0.5, metalness: 0, vertexColors: true }) : undefined;
  const held = (p: Vec) => { finder.find(p[0], p[1], p[2], id3, w3); return id3[0]; };
  const out: Made[] = [];
  for (const job of jobs) {
    const hue = await picture(job.colour, SIZE, SIZE, style.clear ? "cut" : "color"), eyeMap = await picture(Uint8Array.from(iris(job.coat.iris ?? "#2b160b", plan.foot.kind === "paw" ? "round" : "lying"), screen), 128, 128, "color");
    const hide = new THREE.MeshStandardMaterial({ name: "hide", map: hue, normalMap, roughnessMap: ormMap, aoMap: ormMap, metalnessMap: ormMap, metalness: 1, roughness: 1, ...(glowMap ? { emissiveMap: glowMap, emissive: "#ffffff", emissiveIntensity: 1 } : {}), ...(style.clear ? { transparent: true, depthWrite: false } : {}) });
    const eye = style.eye ? new THREE.MeshStandardMaterial({ name: "eye", metalness: 0, roughness: style.eye[1], ...(style.glows ? { color: "#000000", emissive: style.eye[0], emissiveIntensity: 1 } : { color: style.eye[0] }) }) : new THREE.MeshStandardMaterial({ name: "eye", roughness: 0.06, metalness: 0, map: eyeMap });
    const hairStuff = new THREE.MeshStandardMaterial({ name: "hair", map: lockMap, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, vertexColors: true }), furStuff = new THREE.MeshStandardMaterial({ name: "fur", map: furMap, alphaTest: 0.5, roughness: 0.85, metalness: 0, vertexColors: true });
    const tint = (i: number): Vec => { const x = Math.min(SIZE - 1, Math.floor(U0[i * 2] * SIZE)), y = Math.min(SIZE - 1, Math.floor(U0[i * 2 + 1] * SIZE)), o = (y * SIZE + x) * 3; return [0, 1, 2].map((c) => (job.colour[o + c] / 255) ** 2.2) as Vec; };
    const groom = style.bald ? undefined : job.groom, sites = groom ? Array.from({ length: points }, (_, i) => { const ch = blank(), p: Vec = [P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]]; look1(...p, ch); return site(p, [N0[i * 3], N0[i * 3 + 1], N0[i * 3 + 2]], ch, sky[i], 0.5, 0); }) : [];
    const way = (i: number): Vec => [lays0[i * 3], lays0[i * 3 + 1], lays0[i * 3 + 2]], cut = groom?.locks?.({ flesh: smooth, plan, surface: whole, site: sites, way, hold: held, season: job.look.season }) ?? [], fur = groom?.fur;
    const maneInk = ink(job.coat.mane ?? "#1a1512"), levels: THREE.Group[] = [];
    for (const [level, s] of skins.entries()) {
      const root = new THREE.Group(), sk = skeletonOf(rig); root.name = job.key; root.add(sk.root);
      const add = (g: Part, w: { joints: Uint8Array; weights: Float32Array }, material: THREE.Material, label: string) => { if (!g.index.length) return; const x = new THREE.SkinnedMesh(geometry(g, w.joints, w.weights), material); x.name = label; root.add(x); root.updateMatrixWorld(true); x.bind(sk.skeleton, new THREE.Matrix4()); };
      add(s, gather(s.from), hide, "hide");
      if (level < 2) add(ball, headOnly, eye, "eyes");
      // Fewer and wider locks from afar.
      const share = [1, 0.42, 0.2, 0][level] ?? 0, wider = [1, 1.7, 2.6][level] ?? 1;
      for (const [c, { group, roots, segments }] of cut.entries()) {
        const some = roots.filter((_, i) => luck(i, c) < share).map((r) => ({ ...r, width: r.width * wider }));
        if (!some.length) continue;
        const hair = comb(smooth, some, { segments: Math.max(3, Math.round(segments / (1 + level * 0.5))), seed: 7 + c }), h = hair.hold.length, colour = new Float32Array(h * 4);
        for (let i = 0; i < h; i++) { const own = tint(hair.hold[i]), r = luck(hair.root[i], 91 + c), base: Colour = group === "mane" ? maneInk : own, k = (0.8 + 0.5 * r) * (0.78 + 0.42 * hair.far[i]) * (group === "own" ? 1.35 : 1.25); for (let x = 0; x < 3; x++) colour[i * 4 + x] = clamp(base[x] * k * (x === 2 ? 1 - 0.06 * hair.far[i] : 1)); colour[i * 4 + 3] = 1; }
        add({ ...hair, colour }, order.rig || !rig.index.switch1 ? gather(hair.hold) : swing(rig, hair, gather(hair.hold)), hairStuff, `hair${c || ""}`);
      }
      if (level < 2 && fur && down) {
        const base = level ? await thin(whole, 1900, whole.uv, 0.2) : down, area = extent(whole), from = base.from;
        const coat = shells({ ...base, uv: base.uv! }, (i) => fur(sites[from[i]], job.look.season), (i) => way(from[i]), (i) => tint(from[i]), level ? 4 : 7, area / LOCK);
        add(coat, gather(Array.from(coat.hold, (i) => from[i])), furStuff, "fur");
      }
      const wings = plan.wings;
      if (wings) {
        const detail = [1, 0.5, 0.2, 0.1][level] ?? 0.1, coat = job.coat, shade = style.wings ?? coat.wing ?? (() => maneInk);
        const made = wings.kind === "feather" ? plumage(rig, wings, (row, u, out, luck) => shade(row, u, out, luck), { detail }) : web(rig, plan, (across, along) => shade(0, along, across, noise(across * 14, along * 9, 1.5) * 0.5 + 0.5), { detail });
        add(made.surface, { joints: made.bones, weights: made.weights }, wings.kind === "feather" ? featherStuff! : webStuff!, "wings");
      }
      levels.push(root);
    }
    out.push({ key: job.key, rig, levels, triangles: levels.map((l) => { let sum = 0; l.traverse((x) => { if (x instanceof THREE.Mesh) sum += x.geometry.index!.count / 3; }); return sum; }) });
    say(`${job.key}: ${out.at(-1)!.triangles.join(", ")} triangles`);
  }
  return out;
}
const luck = (i: number, seed: number) => hash(i, seed, 3, 11);
/** Metres that the whole texture spans. */
function extent({ position: p, uv, index }: Part) {
  let real = 0, flat = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = [index[t], index[t + 1], index[t + 2]], e = [0, 1, 2].map((c) => p[j * 3 + c] - p[i * 3 + c]), g = [0, 1, 2].map((c) => p[k * 3 + c] - p[i * 3 + c]);
    real += Math.hypot(e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]); flat += Math.abs((uv[j * 2] - uv[i * 2]) * (uv[k * 2 + 1] - uv[i * 2 + 1]) - (uv[k * 2] - uv[i * 2]) * (uv[j * 2 + 1] - uv[i * 2 + 1]));
  }
  return Math.sqrt(real / flat);
}
/** Long hair of a tail hangs on bones of its own, so that it can swing. */
function swing(rig: Rig, hair: Surface & { root: Uint32Array }, held: { joints: Uint8Array; weights: Float32Array }) {
  const a = rig.bones[rig.index.switch1].at, b = rig.bones[rig.index.switch2].at, z = a[2] + 0.12;
  for (let i = 0; i < hair.position.length / 3; i++) {
    if (hair.position[i * 3 + 2] > z) continue;
    const y = hair.position[i * 3 + 1], one = clamp((a[1] - y) / (a[1] - b[1])), two = clamp((b[1] - y) / (a[1] - b[1]));
    if (!one) continue;
    held.joints.set([held.joints[i * 4], rig.index.switch1, rig.index.switch2, 0], i * 4); held.weights.set([1 - one, one * (1 - two), one * two, 0], i * 4);
  }
  return held;
}
/** Flat faces: every triangle gets points of its own, and keeps a little of the round. `from` says which point each was. */
function facet(m: Part): Part & { from: Uint32Array } {
  const n = m.index.length, out = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), index: Uint32Array.from({ length: n }, (_, i) => i), from: new Uint32Array(n) };
  for (let t = 0; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => m.position.subarray(m.index[t + k] * 3, m.index[t + k] * 3 + 3)), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...g) || 1;
    for (let k = 0; k < 3; k++) {
      const i = m.index[t + k], o = t + k, q = [0, 1, 2].map((x) => g[x] / l + m.normal[i * 3 + x] * 0.22), r = Math.hypot(...q) || 1;
      out.position.set(m.position.subarray(i * 3, i * 3 + 3), o * 3); out.normal.set(q.map((x) => x / r), o * 3); out.uv.set(m.uv.subarray(i * 2, i * 2 + 2), o * 2); out.from[o] = i;
    }
  }
  return { ...m, ...out };
}
/** Whole numbers of two bytes are exact enough for weights and colours, and half as large. */
const short = (a: Float32Array, size: number) => new THREE.BufferAttribute(Uint16Array.from(a, (v) => Math.round(clamp(v) * 65535)), size, true);
/** Four shares of a whole. Rounding must not change their sum, so the largest one takes what is left. */
export function shares(w: Float32Array) {
  const out = new Uint16Array(w.length);
  for (let i = 0; i < w.length; i += 4) { let sum = 0, most = 0; for (let k = 0; k < 4; k++) { out[i + k] = Math.round(clamp(w[i + k]) * 65535); sum += out[i + k]; if (out[i + k] > out[i + most]) most = k; } out[i + most] += 65535 - sum; }
  return new THREE.BufferAttribute(out, 4, true);
}
export function geometry(m: Part, j: Uint8Array, w: Float32Array) {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(m.position, 3)); g.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3)); g.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2));
  if (m.colour) g.setAttribute("color", short(m.colour, 4));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(j, 4)); g.setAttribute("skinWeight", shares(w)); g.setIndex(new THREE.BufferAttribute(m.position.length / 3 < 65535 ? Uint16Array.from(m.index) : m.index, 1)); return g;
}
