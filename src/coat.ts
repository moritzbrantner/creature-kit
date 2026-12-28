// Coats of animals: what colour the hair has at a place, by breed, age and season. A coat is a function of the body, so it
// fits every mesh of the species and has no seam.
import type { Vec } from "./flesh.ts";
import { clamp, hash, noise, rough, step } from "./noise.ts";
import type { Growth } from "./pattern.ts";
import type { Plan } from "./quadruped.ts";
import { type Site, stripeWay } from "./site.ts";

export type Colour = [number, number, number];
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** A colour as painters write it, in the linear light that shading wants. */
export const ink = (hex: string): Colour => [1, 3, 5].map((i) => toLinear(Number.parseInt(hex.slice(i, i + 2), 16) / 255)) as Colour;
export const screen = (c: number) => Math.round(255 * clamp(c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
const mix = (a: Colour, b: Colour, t: number): Colour => { const k = clamp(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };

export type Look = { /** 0 newborn, 1 grown */ age?: number; /** 0 summer, 1 winter */ season?: number; seed?: number };
/** Tiles of `size` metres that are `long` times longer than wide. */
export type Cover = { kind: "scales" | "feathers"; size: number; long: number };
export type Coat = { name: string; species: string; growth?: (look: Required<Look>, plan: Plan) => Growth | undefined; paint(site: Site, look: Required<Look>): Colour; /** What covers the skin at a place, if it is not hair. */ cover?(s: Site): Cover | undefined; mane?: string; /** Colour of the wings: row of feathers from the long ones up, place along the feather, place along the wing, luck. For skin, the last two are the place between the fingers and noise. */ wing?(row: number, along: number, out: number, luck: number): Colour; /** Length of the hair on the body against the species' own */ length?: number; iris?: string };

/** Skin that carries no hair, hoof and horn are much the same for all breeds of a species. */
const finish = (s: Site, c: Colour, skin: Colour, horn: Colour, hornTip: Colour, inner: Colour): Colour => {
  let out = mix(c, inner, s.ear * 0.9);
  out = mix(out, skin, s.bare);
  out = mix(out, mix(skin, [0.004, 0.003, 0.003], 0.5), s.dark * 0.92);
  const grain = 0.5 + 0.5 * noise(s.p[0] * 90, s.p[1] * 26, s.p[2] * 90, 5), tone = 0.72 + 0.56 * grain;
  const k = mix(horn, hornTip, step(1.15, 1.7, s.p[1]) * 0.9 * step(0.35, 0.65, rough(s.p[0] * 3, s.p[1] * 3, s.p[2] * 3, 2, 3) + 0.5));
  return mix(out, [k[0] * tone, k[1] * tone, k[2] * tone], s.horn);
};
/** Lighter and darker hair: single strands, and clouds as wide as a hand. */
const live = (s: Site, c: Colour, depth = 0.3): Colour => { const cloud = rough(s.p[0] * 7, s.p[1] * 7, s.p[2] * 5, 3, 11), k = 1 + (s.strand - 0.5) * depth * 2 + cloud * 0.22; return [c[0] * k, c[1] * k, c[2] * k * (1 + cloud * 0.05)]; };
const edge = (s: Site, f = 1, seed = 0) => noise(s.p[0] * 24 * f, s.p[1] * 24 * f, s.p[2] * 24 * f, seed) * 0.5 + noise(s.p[0] * 80 * f, s.p[1] * 80 * f, s.p[2] * 80 * f, seed + 1) * 0.25 + (s.strand - 0.5) * 0.7;

const horseSkin = ink("#2a2422"), hoof = ink("#4a4038"), hoofPale = ink("#8d7a62"), black = ink("#17120f");
/** White on the face and feet, different for every horse. */
function markings(s: Site, c: Colour, look: Required<Look>, much: number): Colour {
  const r = (n: number) => noise(look.seed * 3.7 + n * 9.1, n, 0.5, 77) * 0.5 + 0.5, white = ink("#e9e2d6");
  const blaze = r(1) < much ? step(0.055 + 0.03 * r(2), 0.03, Math.abs(s.p[0]) / 0.6 + edge(s, 1.4, 2) * 0.012) * s.face * step(0.12, 0.2, s.s) * step(1.02, 0.7 + 0.3 * r(3), s.s) * step(-0.05, 0.02, s.u) : 0;
  const leg = (s.fore ? 0 : 2) + (s.p[0] > 0 ? 0 : 1), high = r(5 + leg) < much ? 0.98 - 0.32 * r(9 + leg) : 2;
  return mix(c, white, Math.max(blaze, step(high - 0.02, high + 0.02, s.leg + edge(s, 1, 4) * 0.03)) * (1 - s.horn));
}
const horse = (name: string, o: { body: string; belly: string; points: string; muzzle: string; mane: string; white: number; how?: (s: Site, c: Colour, look: Required<Look>) => Colour; growth?: Coat["growth"] }): Coat => {
  const [body, belly, points, muzzle] = [o.body, o.belly, o.points, o.muzzle].map(ink);
  return {
    name, species: "horse", mane: o.mane, growth: o.growth, iris: "#2b160b",
    paint(s, look) {
      let c = mix(belly, body, step(0.02, 0.6, s.back));
      c = mix(c, body, look.season * 0.3);
      c = mix(c, points, Math.max(step(0.24, 0.72, s.leg + edge(s, 0.5) * 0.08), step(0.6, 1, s.ear) * 0.5, s.tail));
      c = mix(c, muzzle, s.face * step(0.66, 0.92, s.s) * 0.92);
      c = mix(c, muzzle, s.face * 0.4 * step(0.16, 0.05, Math.hypot(s.s - 0.34, s.u + 0.03)));
      c = o.how ? o.how(s, c, look) : c;
      return finish(s, live(s, markings(s, c, look, o.white), 0.2), horseSkin, mix(hoof, hoofPale, noise(s.p[0] * 30, 1, look.seed) * 0.5 + 0.4), hoof, mix(muzzle, body, 0.4));
    },
  };
};
export const coats: Coat[] = [
  horse("bay", { body: "#6e3b1c", belly: "#8a5630", points: "#1a1310", muzzle: "#2b1c15", mane: "#15100e", white: 0.45 }),
  horse("chestnut", { body: "#8a4a22", belly: "#a86a3c", points: "#7c4120", muzzle: "#6b4231", mane: "#a05a2c", white: 0.75 }),
  horse("black", { body: "#1f1a19", belly: "#2a2220", points: "#141110", muzzle: "#1a1615", mane: "#100e0e", white: 0.4 }),
  horse("grey", {
    body: "#83817f", belly: "#b9b5ae", points: "#3c3a3a", muzzle: "#4a4543", mane: "#a7a39d", white: 0.1,
    growth: (look) => ({ kind: "net", scale: 0.105, seed: look.seed }),
    // Greys are born dark and turn white. The dapples lie in between.
    how: (s, c, look) => {
      const pale = ink("#e4e0d8"), body = mix(ink("#3a3636"), mix(c, pale, step(0.55, 1, look.age) * 0.85), step(0.05, 0.5, look.age));
      const dapple = (1 - s.mark) * step(0.7, 0.3, s.leg) * (1 - s.face * 0.7) * (1 - s.tail);
      return mix(body, pale, dapple * 0.62 * step(0.05, 0.35, look.age) * (1 - 0.6 * step(0.75, 1, look.age)));
    },
  }),
  { ...horse("white", { body: "#d9d2c6", belly: "#e6e0d5", points: "#c4bbae", muzzle: "#8d7f78", mane: "#e2dccf", white: 0 }), wing: (row, u, _out, luck) => { const k = (0.86 + 0.16 * luck) * (1 - 0.18 * step(0.5, 1, u) * (row === 0 ? 1 : 0)); return [0.8 * k, 0.77 * k, 0.71 * k]; } },
  horse("piebald", {
    body: "#2a1c15", belly: "#3a281e", points: "#241914", muzzle: "#4d3a33", mane: "#1a1412", white: 0,
    how: (s, c, look) => {
      const f = 2.1, patch = rough(s.p[0] * f + look.seed * 5.3, s.p[1] * f * 1.2, s.p[2] * f, 3, 40) + 0.12 * (1 - s.back) + step(0.45, 0.6, s.leg) * 0.5 - s.face * 0.35 + (s.face * step(0.05, 0.02, Math.abs(s.p[0])) * 0.5);
      return mix(c, ink("#e8e1d4"), step(-0.03, 0.03, patch + edge(s, 1, 3) * 0.03));
    },
  }),
  {
    name: "zebra", species: "zebra", mane: "#2a211c", iris: "#24140b", growth: (look, plan) => ({ kind: "stripes", scale: 0.082, seed: look.seed, along: stripeWay(plan) }),
    paint(s, look) {
      // The stripes fade out under the belly, close into black on the muzzle and turn into rings on the legs.
      const white = mix(ink("#e9e0d0"), ink("#d9c6a6"), step(0.2, 0.9, s.back) * 0.5), dark = ink("#1c1614"), stripe = step(0.34, 0.6, s.mark + edge(s, 1.5, 12) * 0.05) * step(-0.02, 0.22, s.back + s.leg * 2 + s.face);
      let c = mix(white, dark, stripe);
      c = mix(c, ink("#2b1f1a"), s.face * step(0.74, 0.86, s.s)); c = mix(c, dark, s.spine * 0.7);
      return finish(s, live(s, c, 0.16), horseSkin, hoof, hoof, ink("#cfc3b0"));
    },
  },
  ...(["red", "winter"] as const).map((name): Coat => ({
    name: name === "red" ? "red deer" : "highland deer", species: "deer", iris: "#20120a", mane: "#4b382a",
    growth: (look) => (look.age < 0.6 ? { kind: "spots", scale: 0.085, seed: look.seed } : undefined),
    paint(s, look) {
      const cold = clamp(name === "winter" ? 0.55 + look.season * 0.45 : look.season);
      const body = mix(ink("#7d4a26"), ink("#5d4e40"), cold), under = mix(ink("#b48e66"), ink("#8f8069"), cold), neck = mix(ink("#6b4429"), ink("#43362c"), cold);
      let c = mix(under, body, step(0.0, 0.5, s.back));
      c = mix(c, neck, s.neck * (0.35 + 0.4 * cold) * step(0.25, 0.8, look.age));
      c = mix(c, mix(body, black, 0.55), s.spine * 0.55);
      c = mix(c, ink("#c9ad82"), s.rump * 0.85); c = mix(c, ink("#8a5a34"), s.tail * 0.5);
      c = mix(c, mix(body, ink("#6b5a48"), 0.55), step(0.25, 0.6, s.leg) * 0.8);
      // Pale round the eye, on the chin and inside the ear, dark on the brow of the nose.
      const eye = step(0.17, 0.07, Math.hypot(s.s - 0.36, s.u - 0.01)), chin = step(-0.1, -0.15, s.u) * step(0.45, 0.8, s.s);
      c = mix(c, mix(body, ink("#6d5a4a"), 0.5), s.face * 0.6); c = mix(c, ink("#4a372a"), s.face * step(0.5, 0.75, s.s) * step(-0.06, 0, s.u) * 0.6);
      c = mix(c, ink("#cbb596"), s.face * Math.max(eye * 0.6, chin * 0.9, step(0.8, 0.9, s.s) * step(0.97, 0.93, s.s) * 0.65));
      if (look.age < 0.6) c = mix(c, ink("#efe2cb"), step(0.45, 0.75, s.mark) * step(0.35, 0.55, s.back) * (1 - s.face) * (1 - s.neck * 0.6) * step(0.4, 0.2, s.leg) * step(0.6, 0.25, look.age));
      return finish(s, live(s, c, 0.34), ink("#1c1614"), s.p[1] < 0.4 ? ink("#2b2320") : ink("#5a452f"), ink("#d3c3a4"), ink("#d8c7ad"));
    },
  })),
  ...([["timber wolf", "#7a6f60", "#d2c4a8", "#2a2622", "#9c7f57"], ["black wolf", "#2b2826", "#4a433c", "#131110", "#3a332d"], ["white wolf", "#d5cdbd", "#ece6d9", "#a99f8c", "#d9cba9"]] as const).map(([name, body, under, saddle, legs]): Coat => ({
    name, species: "wolf", iris: "#b8842b", mane: saddle,
    paint(s, look) {
      const [b, w, d, l] = [body, under, saddle, legs].map(ink);
      let c = mix(w, b, step(0.12, 0.62, s.back + edge(s, 0.3, 6) * 0.1));
      // Banded hair: dark tips gather in a saddle over the shoulders, back and tail.
      const tips = rough(s.p[0] * 11, s.p[1] * 11, s.p[2] * 7, 3, 21) + (s.strand - 0.5) * 0.9;
      c = mix(c, d, clamp(step(0.55, 0.95, s.back) * (0.55 + tips * 0.9) + s.tail * 0.35 * (0.6 + tips)) * (1 - s.face * 0.7) * (1 - look.season * 0.25));
      c = mix(c, l, step(0.12, 0.35, s.leg) * 0.75); c = mix(c, w, step(0.72, 0.95, s.leg) * 0.5);
      c = mix(c, d, s.tail * step(0.45, 0.36, s.p[1]) * 0.85);
      // The mask: pale cheeks and muzzle, a dark bridge from nose to brow.
      const cheek = step(0.02, -0.06, s.u) * step(0.1, 0.3, s.s), bridge = step(0.05, 0.02, Math.abs(s.p[0]) / 0.7) * step(0, 0.03, s.u + 0.02);
      c = mix(c, w, s.face * cheek * 0.9); c = mix(c, mix(d, b, 0.5), s.face * bridge * step(0.35, 0.6, s.s) * 0.7); c = mix(c, mix(b, d, 0.35), s.face * step(0.06, 0.12, s.u) * 0.55);
      c = mix(c, w, s.face * step(0.09, 0.05, Math.hypot(s.s - 0.47, s.u - 0.1)) * 0.6);
      return finish(s, live(s, c, 0.5), ink("#14110f"), ink("#26201c"), ink("#26201c"), mix(w, b, 0.4));
    },
  })),
  ...([["highland red", "#8f4a1d", "#a8622e"], ["highland black", "#241d1a", "#34291f"], ["dun", "#a5814f", "#c3a679"]] as const).map(([name, body, under]): Coat => ({
    name, species: "cattle", iris: "#2a170c", mane: body, length: 1,
    paint(s, look) {
      let c = mix(ink(under), ink(body), step(0, 0.5, s.back));
      c = mix(c, ink(body).map((v) => v * 0.7) as Colour, look.season * 0.35 + s.neck * 0.15);
      return finish(s, live(s, c, 0.4), ink(name === "highland black" ? "#1d1817" : "#6d4a3c"), s.p[1] < 0.4 ? ink("#3b3028") : ink("#cbb790"), ink("#4a3a2c"), ink(under));
    },
  })),
  {
    name: "friesian", species: "cattle", iris: "#24140b", mane: "#1a1614", length: 0.12,
    paint(s, look) {
      const f = 1.75, patch = rough(s.p[0] * f + look.seed * 4.1, s.p[1] * f, s.p[2] * f, 3, 60) * 1.15 + 0.16 * (s.back - 0.45) - step(0.3, 0.5, s.leg) * 0.9 + s.face * 0.3 - s.tail * 0.3 - s.face * step(0.05, 0.02, Math.abs(s.p[0])) * step(0.05, 0.3, s.s) * 0.7;
      const c = mix(ink("#ece5d8"), ink("#1b1716"), step(-0.015, 0.015, patch + edge(s, 1, 8) * 0.02));
      return finish(s, live(s, c, 0.16), mix(ink("#c08e80"), ink("#2a2220"), step(-0.1, 0.25, patch)), s.p[1] < 0.4 ? ink("#5a4c3f") : ink("#cbb790"), ink("#4a3a2c"), ink("#b58d7c"));
    },
  },
];
/** 1 on the arms of wings, which stand away from the trunk above the legs. */
const winged = (s: Site) => step(0.24, 0.3, Math.abs(s.p[0])) * step(0.9, 1.05, s.p[1]);
coats.push(
  {
    // An eagle in front and a lion behind: feathers thin out into hair over the ribs.
    name: "griffin", species: "griffin", iris: "#d99a1e", mane: "#3a2415",
    wing: (row, u, _out, luck) => { const long = mix(ink("#8a6a45"), ink("#2a1a10"), step(0.05, 0.6, u)), c = row === 0 ? mix(long, ink("#4a3018"), step(0.1, 0, Math.abs(((u * 6 + luck) % 1) - 0.5)) * 0.3) : mix(ink("#5c3a1f"), ink("#b98a4c"), step(0.35, 1, u) * (0.35 + 0.2 * row)), k = 1.15 * (0.8 + 0.4 * luck); return [c[0] * k, c[1] * k, c[2] * k]; },
    cover: (s) => (s.leg > 0.5 && s.fore ? { kind: "scales", size: 0.016, long: 1 } : (s.front + edge(s, 0.25, 31) * 0.12 > 0.5 || winged(s) > 0.5) && s.horn < 0.5 ? { kind: "feathers", size: 0.017 + 0.021 * (1 - s.face), long: 1.9 } : undefined),
    paint(s, look) {
      const front = Math.max(step(0.4, 0.6, s.front + edge(s, 0.25, 31) * 0.12), winged(s)), crown = step(0.3, 0.75, s.neck + s.face), tint = (0.86 + 0.28 * s.tile) * (0.82 + 0.4 * step(0.55, 1, s.strand));
      let bird = mix(mix(ink("#4a2d18"), ink("#6d4526"), s.tile), mix(ink("#a8763a"), ink("#d9b272"), s.tile), crown * (0.55 + 0.45 * s.back));
      bird = mix(bird, ink("#e6d3a8"), s.face * 0.35 * step(0.02, -0.08, s.u)); bird = [bird[0] * tint, bird[1] * tint, bird[2] * tint];
      let cat = mix(ink("#d0a76c"), ink("#a06f38"), step(0, 0.55, s.back)); cat = mix(cat, ink("#4a2f1b"), s.tail * 0.5 + s.spine * 0.3);
      let c = mix(live(s, cat, 0.26), bird, front);
      if (s.fore) { const k = 0.7 + 0.45 * s.tile; c = mix(c, ink("#c08a1f").map((v) => v * k) as Colour, step(0.46, 0.54, s.leg)); }
      c = mix(c, ink("#c9962a"), s.face * step(0.5, 0.58, s.s) * step(0.68, 0.62, s.s) * step(0.12, 0.05, Math.abs(s.u + 0.05)) * 0.7);
      void look;
      const beak = s.p[1] > 0.7 ? mix(ink("#d8a12e"), ink("#2b2622"), step(0.62, 0.86, s.s)) : ink("#1f1b18");
      return finish(s, c, ink("#33261d"), beak, beak, ink("#c9a878"));
    },
  },
  ...([["dragon red", "#6e1a12", "#c0641f", "#24100d", "#b98a50"], ["dragon green", "#28402a", "#8d8a45", "#121c14", "#b9b06a"]] as const).map(([name, main, glow, dark, under]): Coat => ({
    name, species: "dragon", iris: "#e0a01c",
    wing: (_row, along, _across, luck) => { const c = mix(mix(ink(main), ink(glow), 0.3 + 0.3 * step(0.3, 1, along)), ink(dark), (1 - luck) * 0.35 + 0.2 * step(0.85, 1, along)); return [c[0] * 1.6, c[1] * 1.6, c[2] * 1.6]; },
    // Small scales on face and joints, large ones on the back.
    cover: (s) => ({ kind: "scales", size: 0.017 + 0.03 * (1 - s.face) * (1 - 0.6 * s.leg) * (0.45 + 0.55 * s.back), long: 1.35 }),
    paint(s) {
      const belly = step(0.44, 0.08, s.back + (s.tile - 0.5) * 0.1) * (1 - s.face) * (1 - step(0.05, 0.3, s.leg)), k = 0.6 + 0.8 * s.tile, cloud = rough(s.p[0] * 2.4, s.p[1] * 2.4, s.p[2] * 1.7, 3, 14);
      let c = mix(ink(main), ink(dark), clamp(step(0.6, 1, s.back) * 0.75 + cloud * 0.9)); c = mix(c, ink(glow), clamp(0.35 * step(0.55, 0.25, s.back) + s.face * 0.25 + (s.strand - 0.55) * 0.35));
      c = [c[0] * k, c[1] * k, c[2] * k]; c = mix(c, ink(under).map((v) => v * (0.75 + 0.4 * s.tile)) as Colour, belly * 0.85);
      return finish(s, c, ink(dark), ink("#2b2320"), ink("#8f7c60"), ink(main).map((v) => v * 0.5) as Colour);
    },
  })),
);
export const coatOf = (name: string) => { const c = coats.find((x) => x.name === name); if (!c) throw new Error(`No coat ${name}`); return c; };
export const grown = (look: Look = {}): Required<Look> => ({ age: 1, season: 0, seed: 1, ...look });

/** Hair lying along `way` on a surface that faces `n`: how high the strand at `p` stands, 0 to 1. `width` is a strand in metres. */
export function strands(p: Vec, way: Vec, width: number, seed = 0): number {
  // Hair is stretched noise. Stretching needs a fixed point near by, or a small turn of the hair would shear the noise far
  // away from it. So there are many fixed points, and neighbouring ones fade into each other.
  const cell = width * 60, X = p[0] / cell, Y = p[1] / cell, Z = p[2] / cell, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z);
  let sum = 0, all = 0;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
    const fx = a ? X - i : 1 - X + i, fy = b ? Y - j : 1 - Y + j, fz = c ? Z - k : 1 - Z + k, w = (fx * fy * fz) ** 3;
    if (w < 1e-3) continue;
    const dx = (X - i - a) * cell, dy = (Y - j - b) * cell, dz = (Z - k - c) * cell, along = (dx * way[0] + dy * way[1] + dz * way[2]) * (1 - 1 / 14), s = 0.62 / width, o = seed + (i + a) * 7 + (j + b) * 131 + (k + c) * 977;
    const x = (dx - way[0] * along) * s, y = (dy - way[1] * along) * s, z = (dz - way[2] * along) * s;
    sum += w * (noise(x, y, z, o) + 0.6 * noise(x * 0.37, y * 0.37, z * 0.37, o + 5)); all += w;
  }
  return clamp(0.5 + (sum / all) * 0.62);
}

/** Scales and small feathers lie on the skin like tiles on a roof: each one rises towards its free end. Cells around
 * scattered points give their outlines, so they fit any surface and need no plane. */
export function tiles(p: Vec, way: Vec, n: Vec, size: number, long: number, seed = 0): { height: number; luck: number; edge: number; shaft: number } {
  // Lengths along the lie of the tiles count less, so that the cells become long.
  const side: Vec = [n[1] * way[2] - n[2] * way[1], n[2] * way[0] - n[0] * way[2], n[0] * way[1] - n[1] * way[0]], i = Math.floor(p[0] / size), j = Math.floor(p[1] / size), k = Math.floor(p[2] / size);
  let best = 9, next = 9, luck = 0, height = 0, shaft = 0;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) {
    const [x, y, z] = [i + a, j + b, k + c], h = hash(x, y, z, seed), dx = p[0] - (x + 0.5 + (h - 0.5) * 0.7) * size, dy = p[1] - (y + 0.5 + (((h * 7.13) % 1) - 0.5) * 0.7) * size, dz = p[2] - (z + 0.5 + (((h * 13.7) % 1) - 0.5) * 0.7) * size;
    const along = (dx * way[0] + dy * way[1] + dz * way[2]) / size, across = (dx * side[0] + dy * side[1] + dz * side[2]) / size, deep = (dx * n[0] + dy * n[1] + dz * n[2]) / size;
    // A tile covers what follows it, so its cell reaches further back than ahead.
    const d = Math.sqrt((Math.max(0, along) / long) ** 2 + (Math.min(0, along) * 1.5) ** 2 + across * across * 1.2 + deep * deep * 0.5);
    if (d < best) { next = best; best = d; luck = (h * 29.3) % 1; height = along; shaft = across; } else if (d < next) next = d;
  }
  const edge = clamp((next - best) * 3.2);
  return { height: clamp(0.45 + height * 0.42) * step(0, 0.35, edge), luck, edge, shaft: Math.exp(-((shaft / 0.07) ** 2)) };
}
/** Small feathers in layers: of all feathers that reach a place, the one that starts furthest back lies on top and shows its tip. */
export function vanes(p: Vec, way: Vec, n: Vec, size: number, long: number, seed = 0): { height: number; luck: number; edge: number; shaft: number } {
  const side: Vec = [n[1] * way[2] - n[2] * way[1], n[2] * way[0] - n[0] * way[2], n[0] * way[1] - n[1] * way[0]], q: Vec = [p[0] / size - way[0] * long * 0.5, p[1] / size - way[1] * long * 0.5, p[2] / size - way[2] * long * 0.5], i = Math.floor(q[0]), j = Math.floor(q[1]), k = Math.floor(q[2]);
  let best = 0, luck = 0, edge = 0, shaft = 0;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) {
    const [x, y, z] = [i + a, j + b, k + c], h = hash(x, y, z, seed), dx = p[0] / size - (x + 0.5 + (h - 0.5) * 0.8), dy = p[1] / size - (y + 0.5 + (((h * 7.13) % 1) - 0.5) * 0.8), dz = p[2] / size - (z + 0.5 + (((h * 13.7) % 1) - 0.5) * 0.8);
    const along = (dx * way[0] + dy * way[1] + dz * way[2]) / long;
    if (along <= best || along >= 1 || Math.abs(dx * n[0] + dy * n[1] + dz * n[2]) > 0.75) continue;
    const across = dx * side[0] + dy * side[1] + dz * side[2], half = 0.8 * Math.sqrt(1 - Math.max(0, (along - 0.45) / 0.55) ** 2.2) * (0.6 + 0.4 * step(0, 0.4, along)), rim = half - Math.abs(across);
    if (rim <= 0) continue;
    best = along; luck = (h * 29.3) % 1; edge = clamp(rim * 4); shaft = Math.exp(-((across / 0.06) ** 2));
  }
  return { height: clamp((best - 0.3) / 0.7) * (0.75 + 0.25 * step(0, 0.5, edge)), luck, edge, shaft };
}
