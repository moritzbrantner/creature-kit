// Herds: animals that keep their distance, drift apart while they graze, follow the one that leaves, and run together. The
// herd is worked out once in fixed steps from its seed. What is left is a table, so any moment can be shown in any order,
// and every member gets a `Track`, on which its feet hold the ground as if it walked alone.
import { cruise, Track } from "./gait.ts";
import { clamp, hash, step } from "./noise.ts";
import type { Mood } from "./pose.ts";

export type Spot = { x: number; z: number };
export type Member = { /** Height of the hip. */ hip: number; /** Room it wants on every side. */ room?: number; /** Young animals stay with this member. */ mother?: number };
export type Call =
  /** Graze around a place. */ | { at: number; do: "graze"; round: Spot; radius: number }
  /** Follow the leader to a place, and drink there if it is water. */ | { at: number; do: "go"; to: Spot; radius: number; gait?: "walk" | "trot"; drink?: boolean }
  /** Something frightens the herd. The alarm starts at whoever is nearest and passes from one to the next. */ | { at: number; do: "flee"; from: Spot; seconds: number };
export type Round = Spot & { radius: number };
export type HerdOptions = { members: Member[]; seed: number; seconds: number; calls: Call[]; /** Where the herd stands at the beginning. */ start: Round; avoid?: Round[]; /** Steps a second in the table. */ rate?: number };
export type Herd = { tracks: Track[]; mood(member: number, time: number): Mood; /** What a member is doing. */ doing(member: number, time: number): "graze" | "stand" | "walk" | "run"; spot(member: number, time: number): Spot & { heading: number; speed: number }; /** When each member took fright, if it did. */ fright: number[]; rate: number };

type Pose2 = Spot & { heading: number };
/** The nearest way from one body to another, seen from above: a body is a line from chest to rump with a width. */
export function between(a: Pose2, ha: number, b: Pose2, hb: number) {
  let best = Infinity, x = 0, z = 0;
  for (const p of [-0.55, 0.05, 0.65]) for (const q of [-0.55, 0.05, 0.65]) { const dx = a.x + Math.sin(a.heading) * p * ha - b.x - Math.sin(b.heading) * q * hb, dz = a.z + Math.cos(a.heading) * p * ha - b.z - Math.cos(b.heading) * q * hb, d = Math.hypot(dx, dz); if (d < best) { best = d; x = dx; z = dz; } }
  return { gap: best - 0.2 * (ha + hb), x: x / (best || 1), z: z / (best || 1) };
}
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export function herd(options: HerdOptions): Herd {
  const { members, seed, seconds, calls, start, avoid = [], rate = 10 } = options, n = members.length, dt = 1 / rate, rows = Math.ceil(seconds * rate) + 2;
  const table = Array.from({ length: 5 }, () => new Float32Array(rows * n)), [X, Z, H, V, G] = table, luck = (i: number, k: number, a = 0) => hash(i, k, a, seed);
  const room = members.map((m) => m.room ?? m.hip * 0.75), at = members.map((_, i): Spot & { heading: number; speed: number; graze: number } => ({ x: 0, z: 0, heading: luck(i, 1) * 6.28, speed: 0, graze: 0 })), fright = members.map(() => Infinity), slowTurn = members.map(() => 0);
  // Places at the beginning: the best of many tries for each, so that nobody stands in another.
  const free = (p: Spot, i: number, others: number) => { let gap = Infinity; for (let j = 0; j < others; j++) if (j !== i) gap = Math.min(gap, between({ ...p, heading: at[i].heading }, members[i].hip, at[j], members[j].hip).gap - 0.6 * (room[i] + room[j])); for (const a of avoid) gap = Math.min(gap, Math.hypot(p.x - a.x, p.z - a.z) - a.radius - room[i]); return gap; };
  members.forEach((m, i) => { let best = -Infinity; for (let k = 0; k < 40; k++) { const c = m.mother === undefined ? start : { ...at[m.mother], radius: 2.2 * m.hip + room[m.mother] }, a = luck(i, 2, k) * 6.28, r = c.radius * Math.sqrt(luck(i, 3, k)), p = { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r }, gap = Math.min(1, free(p, i, i)); if (gap > best) { best = gap; at[i].x = p.x; at[i].z = p.z; } if (gap >= 1) break; } });
  let call: Call = { at: 0, do: "graze", round: start, radius: start.radius }, calm = 0;
  const goal = members.map(() => ({ x: 0, z: 0, until: -1, stand: 0, going: false, there: false }));
  for (let row = 0; row < rows; row++) {
    const t = row * dt;
    for (const c of calls) if (c.at <= t && c.at > t - dt) { call = c; if (c.do === "flee") calm = c.at + c.seconds; for (const g of goal) { g.until = -1; g.going = g.there = false; } if (c.do !== "flee") fright.forEach((f, i) => { if (f + 1e-9 < t) fright[i] = Infinity; }); }
    at.forEach((a, i) => { X[row * n + i] = a.x; Z[row * n + i] = a.z; H[row * n + i] = a.heading; V[row * n + i] = a.speed; G[row * n + i] = a.graze; });
    const before = at.map((a) => ({ ...a }));
    if (call.do === "flee") {
      // Fright starts where the danger is and runs through the herd faster than any animal.
      const { from } = call, order = before.map((a) => Math.hypot(a.x - from.x, a.z - from.z)), first = Math.min(...order);
      members.forEach((_, i) => { if (fright[i] === Infinity || fright[i] < (call as Call).at) fright[i] = call.at + 0.15 + (order[i] - first) / 34 + 0.35 * luck(i, 4, Math.round(call.at)); });
    }
    members.forEach((m, i) => {
      const a = at[i], me = before[i], g = goal[i], walk = cruise("walk", m.hip);
      let want = 0, wx = 0, wz = 0, graze = 1;
      const scared = call.do === "flee" && t >= fright[i], running = scared && t < calm;
      if (scared) {
        const { from } = call as Extract<Call, { do: "flee" }>, dx = me.x - from.x, dz = me.z - from.z, d = Math.hypot(dx, dz) || 1;
        const near = 1 + 14 / d; wx = (dx / d) * near; wz = (dz / d) * near; graze = 0;
        // Alone is dangerous: they turn towards the others and run the way the others run.
        let cx = 0, cz = 0, hx = 0, hz = 0, k = 0;
        before.forEach((o, j) => { if (j === i) return; const e = Math.hypot(o.x - me.x, o.z - me.z); if (e > 22) return; const w = 1 / (1 + e * 0.15); cx += (o.x - me.x) * w; cz += (o.z - me.z) * w; hx += Math.sin(o.heading) * o.speed * w; hz += Math.cos(o.heading) * o.speed * w; k += w; });
        if (k) { const c = Math.hypot(cx, cz) || 1, h = Math.hypot(hx, hz) || 1; wx += (cx / c) * Math.min(0.5, (c / k) * 0.06) + (hx / h) * 0.8; wz += (cz / c) * Math.min(0.5, (c / k) * 0.06) + (hz / h) * 0.8; }
        want = running ? cruise("gallop", m.hip) * (0.72 + 0.12 * luck(i, 5)) : walk * step(calm + 7 + 4 * luck(i, 6), calm + 2, t);
      } else {
        const home = m.mother !== undefined ? { ...before[m.mother], radius: 1.6 * m.hip + room[m.mother] + 0.6 } : call.do === "graze" ? { ...call.round, radius: call.radius } : call.do === "go" ? { ...call.to, radius: call.radius } : { ...me, radius: 1 }, away = Math.hypot(home.x - me.x, home.z - me.z);
        if (call.do === "flee") graze = 0;
        else if (call.do === "go" && m.mother === undefined) {
          // The first one leaves at once. The others look up, wait, and leave when the gap grows.
          const lead = before[0], gone = Math.hypot(lead.x - me.x, lead.z - me.z), delay = i === 0 ? 0 : 1.5 + 5 * luck(i, 7, Math.round(call.at)) + Math.min(6, gone * 0.12);
          if (!g.going && t > call.at + delay) { g.going = true; const s = luck(i, 8) * 6.28, r = home.radius * Math.sqrt(0.15 + 0.85 * luck(i, 9)); g.x = home.x + Math.cos(s) * r; g.z = home.z + Math.sin(s) * r; }
          const left = Math.hypot(g.x - me.x, g.z - me.z);
          if (g.going && (left < 0.7 * m.hip || (away < home.radius * 1.15 && t > call.at + 12 && me.speed < walk * 0.45))) g.there = true;
          if (g.going && !g.there) { wx = g.x - me.x; wz = g.z - me.z; want = Math.min(call.gait === "trot" ? cruise("trot", m.hip) * 0.85 : walk * (0.92 + 0.2 * luck(i, 10) + (i ? 0.12 : 0)), 0.25 + left * 0.45); graze = 0; }
          else graze = g.there && call.drink ? 1 : 0;
        } else {
          // Grazing is a few steps, then a while on one spot, always a little further from the crowd.
          if (t > g.until) { const k = Math.round(t * rate), s = luck(i, 11, k) * 6.28, r = m.hip * (0.5 + 2.4 * luck(i, 12, k)), back = Math.min(1, Math.max(0, away / home.radius - 0.7) * 2); g.x = me.x + Math.cos(s) * r * (1 - back) + (home.x - me.x) * back * 0.6; g.z = me.z + Math.sin(s) * r * (1 - back) + (home.z - me.z) * back * 0.6; g.stand = t + 3 + 9 * luck(i, 13, k); g.until = g.stand + 6; }
          const left = Math.hypot(g.x - me.x, g.z - me.z), behind = away > home.radius * 1.5;
          if ((t > g.stand || behind) && left > 0.35 * m.hip) { wx = g.x - me.x; wz = g.z - me.z; want = behind ? Math.min(cruise("trot", m.hip) * 0.8, 0.4 + (away - home.radius) * 0.5) : walk * 0.42; if (behind) { wx = home.x - me.x; wz = home.z - me.z; graze = 0; } }
          // Now and then one lifts its head and looks round.
          const watch = luck(i, 14, Math.floor(t / 7 + luck(i, 15) * 7)); if (watch > 0.78) graze = 0;
        }
      }
      // Keep room, more ahead than behind, and go round what is in the way.
      const w = Math.hypot(wx, wz) || 1; wx /= w; wz /= w; let px = 0, pz = 0, close = 0;
      let brake = Infinity;
      before.forEach((o, j) => {
        if (j === i || Math.abs(o.x - me.x) + Math.abs(o.z - me.z) > 14) return;
        const b = between(me, m.hip, o, members[j].hip), need = (room[i] + room[j]) * (scared ? 0.8 : 1) + me.speed * 0.12; if (b.gap > need) return;
        const f = clamp((need - b.gap) / need, 0, 1.4), ahead = -(b.x * Math.sin(me.heading) + b.z * Math.cos(me.heading)); px += b.x * f * 3.4; pz += b.z * f * 3.4; if (ahead < 0.3) close = Math.max(close, f);
        // Whoever stands in the way is waited for.
        if (ahead > 0.45) brake = Math.min(brake, Math.max(0, b.gap - 0.1 * m.hip) * (scared ? 4 : 1.4) + Math.max(0, o.speed * Math.cos(turnTo(me.heading, o.heading))) * 0.95);
      });
      for (const o of avoid) { const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz) || 0.01, need = o.radius + room[i] + me.speed * 0.7; if (d > need) continue; const f = (need - d) / need, s = Math.sign(dx * wz - dz * wx) || 1; px += (dx / d) * f * 6 + (dz / d) * s * f * -2; pz += (dz / d) * f * 6 + (dx / d) * s * f * 2; close = Math.max(close, f); }
      if (close > (g.there ? 0.75 : 0.35) && want < walk * 0.5) want = Math.max(want, walk * Math.min(0.8, close * 2.2));
      want = Math.min(want, brake); wx += px; wz += pz;
      const course = Math.atan2(wx, wz), off = want > 0.05 ? turnTo(me.heading, course) : 0;
      // An animal cannot turn on the spot: the way it can bend grows with its speed, until speed itself widens the bow.
      if (Math.abs(off) > 1.2) want = Math.min(want, scared ? walk * 1.6 : walk * 0.7);
      const rise = scared ? 5.5 : 0.9, fall = scared ? 4 : 1.4, target = a.speed + clamp(want - a.speed, -fall * dt, rise * dt); a.speed = target < 0.03 && want === 0 ? 0 : target;
      const most = Math.min(a.speed / (0.95 * m.hip), 4.6 / Math.max(0.5, a.speed)), rateNow = clamp(off * 2.2, -most, most); slowTurn[i] += clamp(rateNow - slowTurn[i], -5 * dt, 5 * dt); if (a.speed < 0.02) slowTurn[i] = 0;
      slowTurn[i] = clamp(slowTurn[i], -most, most);
      a.heading += slowTurn[i] * dt; a.x += Math.sin(a.heading) * a.speed * dt; a.z += Math.cos(a.heading) * a.speed * dt;
      a.graze += clamp(graze * (a.speed < walk * 0.6 ? 1 : 0) - a.graze, -dt / (scared ? 0.35 : 1.1), dt / 1.6);
    });
    // Whoever is touched steps aside, slowly enough that its feet can follow.
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (Math.abs(at[i].x - at[j].x) + Math.abs(at[i].z - at[j].z) > 8) continue;
      const b = between(at[i], members[i].hip, at[j], members[j].hip), touch = 0.12 * (members[i].hip + members[j].hip) - b.gap; if (touch <= 0) continue;
      const k = Math.min(touch * 0.5, (0.4 + 0.3 * Math.max(at[i].speed, at[j].speed)) * dt); at[i].x += b.x * k; at[i].z += b.z * k; at[j].x -= b.x * k; at[j].z -= b.z * k;
    }
    for (const a of at) for (const o of avoid) { const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz) || 1, touch = o.radius + 0.3 - d; if (touch > 0) { const k = Math.min(touch, (0.5 + a.speed) * dt); a.x += (dx / d) * k; a.z += (dz / d) * k; } }
  }
  const read = (list: Float32Array, i: number, t: number) => { const x = clamp(t * rate, 0, rows - 1.001), r = Math.floor(x), f = x - r; return list[r * n + i] + (list[(r + 1) * n + i] - list[r * n + i]) * f; };
  const tracks = members.map((m, i) => {
    // The way as a function of the distance walked.
    const far = new Float64Array(rows); for (let r = 1; r < rows; r++) far[r] = far[r - 1] + Math.hypot(X[r * n + i] - X[(r - 1) * n + i], Z[r * n + i] - Z[(r - 1) * n + i]);
    const place = (d: number) => {
      if (d <= 0) return { x: X[i] + Math.sin(H[i]) * d, z: Z[i] + Math.cos(H[i]) * d, heading: H[i] };
      let low = 0, high = rows - 1; while (low < high) { const mid = (low + high) >> 1; if (far[mid] < d) low = mid + 1; else high = mid; }
      const r = Math.max(1, low), k = far[r] - far[r - 1], f = k > 1e-9 ? clamp((d - far[r - 1]) / k) : 1, a = (r - 1) * n + i, b = r * n + i, more = Math.max(0, d - far[rows - 1]);
      return { x: X[a] + (X[b] - X[a]) * f + Math.sin(H[b]) * more, z: Z[a] + (Z[b] - Z[a]) * f + Math.cos(H[b]) * more, heading: H[a] + (H[b] - H[a]) * f };
    };
    return new Track(place, (t) => (t <= 0 ? V[i] : (far[Math.min(rows - 1, Math.floor(t * rate) + 1)] - far[Math.min(rows - 2, Math.floor(t * rate))]) * rate), seconds, { hip: m.hip, from: -1 });
  });
  const doing: Herd["doing"] = (i, t) => { const v = read(V, i, t); return v > cruise("trot", members[i].hip) * 0.7 ? "run" : v > 0.08 ? "walk" : read(G, i, t) > 0.5 ? "graze" : "stand"; };
  return {
    tracks, doing, fright, rate,
    spot: (i, t) => ({ x: read(X, i, t), z: read(Z, i, t), heading: read(H, i, t), speed: read(V, i, t) }),
    mood(i, t) {
      const graze = read(G, i, t), up = 1 - graze, still = step(0.6, 0.05, read(V, i, t)), slow = Math.floor(t / 5 + luck(i, 16) * 5), f = step(0, 0.25, (t / 5 + luck(i, 16) * 5) % 1), look = (k: number) => (luck(i, 17, k) - 0.5) * 80, scare = t >= fright[i] ? step(fright[i], fright[i] + 0.3, t) : 0;
      return { graze: graze * (0.97 + 0.03 * Math.sin(t * 1.1 + i)), jaw: 9 * step(0.6, 1, graze) + 5 * still * up * (luck(i, 18, slow) > 0.6 ? 1 : 0), look: up * still * (look(slow - 1) + (look(slow) - look(slow - 1)) * f), raise: up * still * 8 + scare * 10, ears: scare * -12, tail: 0.6 + 1.2 * (luck(i, 19, slow) > 0.6 ? 1 : 0) + scare, breath: 0.22 + 0.1 * luck(i, 20) };
    },
  };
}
