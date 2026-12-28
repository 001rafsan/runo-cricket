// A pose says where the hips, chest, head, feet, hands and bat are; the skeleton does the rest. Poses are lists of numbers, so that
// they can be mixed, mirrored for left-handers and run through one after another.
// Body space: +z ahead, +x to the body's left, y up; metres and degrees.
import { Rig, ARM, LEG, BAT, qmul, qrot, qlerp, euler, qpair, norm, cross, dot, sub, add, mix } from './rig.js';
const D = Math.PI / 180, { hypot, max, min, abs, sin, cos } = Math;
// numbers: hip 0-2, hip turn 3-5, chest turn 6-8, head turn 9-10, feet L 11-15, R 16-20 (place, yaw, heel lift), hands L 21-32, R 33-44 (place, fingers, palm, elbow), bat 45-53 (top of the handle, down the blade, face), grip L 54, R 55, head lean 56
export const LEN = 57;
const DEF = { hip: [0, .885, 0], hr: [0, 0, 0], ch: [0, 4, 0], hd: [0, 0], hl: 0, LF: [.12, 0, 0, 8, 0], RF: [-.12, 0, 0, -8, 0], LH: [.27, .84, .06], RH: [-.27, .84, .06], LE: [.5, 0, -1], RE: [-.5, 0, -1], bat: [-.3, .85, .1], bd: [0, -1, 0], bf: [0, 0, 1], gL: 0, gR: 0 };
export function P(o, base) {
  const b = base ? { ...DEF, ...base.o, ...o } : { ...DEF, ...o }, a = new Float32Array(LEN), sh = [[.21, 1.42, 0], [-.21, 1.42, 0]]; a.set(b.hip, 0); a.set(b.hr, 3); a.set(b.ch, 6); a.set(b.hd, 9); a.set(b.LF, 11); a.set(b.RF, 16);
  for (const [s, i, S, k] of [['L', 21, sh[0], 1], ['R', 33, sh[1], -1]]) { const h = b[s + 'H'], f = b[s + 'f'] || norm(sub(h, S)), n = b[s + 'n'] || norm([-k, .1, .25]); a.set(h, i); a.set(f, i + 3); a.set(n, i + 6); a.set(b[s + 'E'], i + 9); }
  a.set(b.bat, 45); a.set(norm([...b.bd]), 48); a.set(norm([...b.bf]), 51); a[54] = b.gL; a[55] = b.gR; a[56] = b.hl; a.o = b; return a;
}
// the same pose for the other hand
export function flip(a) { const o = new Float32Array(LEN), neg = [0, 3, 5, 6, 8, 9, 56]; o.set(a); for (const i of neg) o[i] = -a[i]; const foot = (f, t) => { o[t] = -a[f]; o[t + 1] = a[f + 1]; o[t + 2] = a[f + 2]; o[t + 3] = -a[f + 3]; o[t + 4] = a[f + 4]; }; foot(11, 16); foot(16, 11); const hand = (f, t) => { for (let j = 0; j < 12; j++) o[t + j] = j % 3 ? a[f + j] : -a[f + j]; }; hand(21, 33); hand(33, 21); for (const i of [45, 48, 51]) o[i] = -a[i]; o[54] = a[55]; o[55] = a[54]; o.left = !a.left; return o; }
export const blend = (o, a, b, t) => { for (let i = 0; i < LEN; i++) o[i] = a[i] + (b[i] - a[i]) * t; o.left = b.left; return o; };
// a movement: poses at times, run through smoothly. hold: the speed at that pose is zero
export class Move {
  constructor(keys) { this.k = keys.map(([t, p, e]) => ({ t, p, e })); this.a = keys[0][0]; this.b = keys[keys.length - 1][0]; }
  at(t, o) { const k = this.k, n = k.length; if (t <= k[0].t) { o.set(k[0].p); return o; } if (t >= k[n - 1].t) { o.set(k[n - 1].p); return o; } let i = 0; while (k[i + 1].t < t) i++; const A = k[i], B = k[i + 1], Z = k[i - 1], Y = k[i + 2], h = B.t - A.t, u = (t - A.t) / h, u2 = u * u, u3 = u2 * u, a0 = 2 * u3 - 3 * u2 + 1, a1 = u3 - 2 * u2 + u, b0 = 3 * u2 - 2 * u3, b1 = u3 - u2;
    for (let j = 0; j < LEN; j++) { const p = A.p[j], q = B.p[j], s = (q - p) / h; let m0 = 0, m1 = 0; if (Z && !A.e) { const r = (p - Z.p[j]) / (A.t - Z.t); m0 = r * s <= 0 ? (r + s) * .18 : (r * h + s * (A.t - Z.t)) / (h + A.t - Z.t); const c = 2.6 * min(abs(r), abs(s)); if (r * s > 0) m0 = max(-c, min(c, m0)); } if (Y && !B.e) { const r = (Y.p[j] - q) / (Y.t - B.t); m1 = r * s <= 0 ? (r + s) * .18 : (r * h + s * (Y.t - B.t)) / (h + Y.t - B.t); const c = 2.6 * min(abs(r), abs(s)); if (r * s > 0) m1 = max(-c, min(c, m1)); } o[j] = a0 * p + a1 * h * m0 + b0 * q + b1 * h * m1; } return o; }
}
const HQ = [0, 0, 0, 0], CQ = [0, 0, 0, 0], KQ = [0, 0, 0, 0], FQ = [0, 0, 0, 0], v = (a, i) => [a[i], a[i + 1], a[i + 2]];
export let HAND = null; export const setHands = h => { HAND = h; };
// put a skeleton into a pose. look: a point in body space for the eyes (or null)
export function solve(r, a, look = null, lw = 1) {
  const q = r.q, p = r.p; euler(HQ, a[3] * D, a[4] * D, a[5] * D); euler(CQ, a[6] * D, a[7] * D, a[8] * D); q[0].splice(0, 4, ...HQ); q[1].splice(0, 4, ...qlerp(KQ, HQ, CQ, .22)); qlerp(q[2], HQ, CQ, .60); qlerp(q[3], HQ, CQ, 1); p[0] = [a[0], a[1], a[2]]; r.put(1); r.put(2); r.put(3); euler(KQ, a[9] * D, a[10] * D, a[56] * D); r.put(4);
  if (look) { qlerp(q[4], q[3], KQ, .45); r.put(5); const d = sub(look, add(p[5], [0, .09, 0])), y = Math.atan2(d[0], d[2]), pt = -Math.atan2(d[1], hypot(d[0], d[2])); euler(FQ, y, pt, a[56] * D); const c = q[3], cs = abs(c[0] * FQ[0] + c[1] * FQ[1] + c[2] * FQ[2] + c[3] * FQ[3]), an = 2 * Math.acos(min(1, cs)), lim = 1.25; qlerp(FQ, q[3], [...FQ], an > lim ? lim / an : 1); qlerp(KQ, [...KQ], FQ, lw); } qlerp(q[4], q[3], KQ, .45); qlerp(q[5], KQ, KQ, 0); r.put(5);
  // legs
  for (const [s, i] of [['L', 11], ['R', 16]]) { const j = LEG[s], yw = a[i + 3] * D, pt = a[i + 4] * D, fw = [sin(yw), 0, cos(yw)]; euler(FQ, yw, pt, 0); r.put(j); const pv = pt >= 0 ? .135 : -.05, c = qrot([0, 0, 0], FQ, [0, .102, -pv]), g = [a[i] + fw[0] * pv + c[0], a[i + 1] + c[1], a[i + 2] + fw[2] * pv + c[2]], kn = norm([fw[0] * .75 + sin(a[3] * D) * .35, .12, fw[2] * .75 + cos(a[3] * D) * .35]); r.reach(j, g, kn, q[0]); q[j + 2].splice(0, 4, ...FQ); if (pt > 0) { euler(q[j + 3], yw, pt * .25, 0); } else q[j + 3].splice(0, 4, ...FQ); r.put(j + 3); }
  // bat, then hands
  const bp = v(a, 45), bd = norm(v(a, 48)); let bf = v(a, 51); bf = norm(add(bf, bd, -dot(bf, bd))); r.p[BAT] = bp; const bq = qpair([0, -1, 0], [0, 0, 1], bd, bf); q[BAT] = bq; const lo = a.left ? 'L' : 'R';
  for (const [s, i, g] of [['L', 21, a[54]], ['R', 33, a[55]]]) { const j = ARM[s], H = HAND[s], k = s === 'L' ? 1 : -1; let pos = v(a, i), f = norm(v(a, i + 3)), n = norm(v(a, i + 6)), qh = qpair(H.d, H.n, f, n); if (g > .01) { const low = s === lo, ps = add(add(bp, bd, low ? .185 : .072), bf, -.010), pn = low ? norm(add(add([0, 0, 0], bf, .75), cross(bd, bf), (a.left ? 1 : -1) * .55)) : norm(add(add([0, 0, 0], bf, -.55), cross(bd, bf), (a.left ? -1 : 1) * -.75)); const qb = qpair(H.i, H.n, bd, pn); pos = mix(pos, ps, min(1, g)); qh = qlerp([0, 0, 0, 0], qh, qb, min(1, g)); }
    const w = sub(pos, qrot([0, 0, 0], qh, H.palm)); q[j].splice(0, 4, ...q[3]); r.put(j); const sh = r.put(j + 1), d = sub(w, sh), l = hypot(...d) || 1, e = qrot([0, 0, 0], q[3], [k, 0, 0]), lift = max(0, d[1] / l + .15) * .42 + max(0, l - .5) * .5, ax = norm(cross(e, d)); const an = min(.55, lift); const cq = [cos(an / 2), ax[0] * sin(an / 2), ax[1] * sin(an / 2), ax[2] * sin(an / 2)]; qmul(q[j], cq, q[3]); r.put(j + 1); r.reach(j + 1, w, norm(v(a, i + 9)), q[j]); q[j + 3] = qh; }
}
// a recorded movement read at time t into a skeleton (turns and hip place)
export class Clips {
  constructor(o) { this.c = {}; for (const k in o.head.clip) { const c = o.head.clip[k]; this.c[k] = { ...c, q: o.get(c.q), p: o.get(c.p), len: c.n * c.dt }; } this.hip = [0, 0, 0]; }
  read(k, t, q) { const c = this.c[k], B = 22; let x = t / c.dt; x = c.loop ? (x % c.n + c.n) % c.n : max(0, min(c.n - 1.001, x)); const i = Math.floor(x), j = c.loop ? (i + 1) % c.n : min(c.n - 1, i + 1), f = x - i; for (let b = 0; b < B; b++) { const u = (i * B + b) * 4, w = (j * B + b) * 4; for (let e = 0; e < 4; e++) { HQ[e] = c.q[u + e] / 32767; CQ[e] = c.q[w + e] / 32767; } qlerp(q[b], HQ, CQ, f); } for (let e = 0; e < 3; e++) this.hip[e] = (c.p[i * 3 + e] * (1 - f) + c.p[j * 3 + e] * f) / 8192; return this.hip; }
}
