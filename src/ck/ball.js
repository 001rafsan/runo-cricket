// The ball, in metres, seconds and kilograms. Nothing here knows about pictures.
// The pitch lies along z: the bowler lets go near z = +9 and the striker's stumps stand at z = -10.06. x is to the right as
// seen from behind the bowler, y is up. Spin is a turn vector in radians a second.
export const M = .16, R = .0362, G = 9.81, AREA = Math.PI * R * R, AIR = 1.19, KB = .5 * AIR * AREA / M;
export const STUMP = 10.06, CREASE = STUMP - 1.22, HALF = .1143, BAILS = .711, WIDE = 1.525; // crease = popping crease, half = half the width of the stumps
const { hypot, sqrt, abs, max, min, exp } = Math;

// a small seeded random, so that the same ball can be bowled again
export function rng(seed = 1) { let a = seed >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.n = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) * 1.414; }; r.get = () => a; r.set = v => { a = v >>> 0; }; return r; }

export const newBall = () => ({ p: [0, 1, 9], v: [0, 0, 0], w: [0, 0, 0], sw: 0, roll: false, still: false, hits: 0 });
export const copy = b => ({ p: [...b.p], v: [...b.v], w: [...b.w], sw: b.sw, roll: b.roll, still: b.still, hits: b.hits });

// drag, the side push of the seam (strongest between about 100 and 135 km/h) and the lift of the spin
export function pull(v, w, sw, o) {
  const s = hypot(v[0], v[1], v[2]) || 1e-6, cd = .36 + .1 * exp(-(((s - 18) / 12) ** 2)), d = KB * cd * s; o[0] = -d * v[0]; o[1] = -G - d * v[1]; o[2] = -d * v[2];
  if (sw) { const cs = .2 * sw * min(1, max(0, (s - 15) / 11)) * min(1, max(.35, (47 - s) / 9)), h = hypot(v[0], v[2]) || 1e-6, k = KB * cs * s * s / h; o[0] += -v[2] * k; o[2] += v[0] * k; }
  const u = hypot(w[0], w[1], w[2]); if (u > 5) { const cl = 1 / (2.2 + s / (R * u)), k = KB * cl * s / u; o[0] += k * (w[1] * v[2] - w[2] * v[1]); o[1] += k * (w[2] * v[0] - w[0] * v[2]); o[2] += k * (w[0] * v[1] - w[1] * v[0]); }
  return o;
}
const A = [0, 0, 0], B = [0, 0, 0], T = [0, 0, 0];

// a round ball striking flat ground: it keeps part of its fall, the skid is slowed by grip, and spin turns into sideways speed
export function bounce(b, sf, kick = 0) {
  const { v, w } = b, vn = -v[1], e = sf.e * (1 - .008 * max(0, vn - 4)), jn = (1 + e) * vn; let ux = v[0] + R * w[2] * (sf.turn ?? 1) * 1.7, uz = v[2] - R * w[0]; const u = hypot(ux, uz) || 1e-9, jt = min(sf.mu * jn, u * 2 / 7), fx = -ux / u * jt, fz = -uz / u * jt;
  v[0] += fx + kick; v[2] += fz; v[1] = e * vn; w[2] += fx * 2.5 / R; w[0] -= fz * 2.5 / R; w[1] *= .7; b.sw *= .25; b.hits++; return vn;
}
export const SURF = { true: { e: .6, mu: .30, n: 'সমান পিচ', seam: .22, turn: .85 }, green: { e: .64, mu: .27, n: 'ঘাসের পিচ', seam: .55, turn: .7 }, dry: { e: .54, mu: .42, n: 'শুকনো, ফাটা পিচ', seam: .18, turn: 1.25 }, grass: { e: .42, mu: .45 } };
const onPitch = p => abs(p[0]) < WIDE && abs(p[2]) < 11.6;

// one step of time. sf is the pitch; returns the falling speed if it bounced in this step, else 0
export function step(b, dt, sf = SURF.true, kick) {
  const { p, v, w } = b; if (b.still) return 0;
  if (b.roll) { const s = hypot(v[0], v[2]), d = (sf.slow ?? 2.1) + .012 * s * s; if (s < d * dt || s < .15) { v[0] = v[2] = 0; b.still = true; return 0; } const k = 1 - d * dt / s; v[0] *= k; v[2] *= k; p[0] += v[0] * dt; p[2] += v[2] * dt; p[1] = R; w[0] = v[2] / R; w[2] = -v[0] / R; return 0; }
  pull(v, w, b.sw, A); for (let i = 0; i < 3; i++) T[i] = v[i] + A[i] * dt * .5; pull(T, w, b.sw, B); for (let i = 0; i < 3; i++) { p[i] += T[i] * dt; v[i] += B[i] * dt; }
  if (p[1] < R && v[1] < 0) { const back = min(dt, (R - p[1]) / -v[1]); p[0] -= v[0] * back; p[2] -= v[2] * back; p[1] = R; const q = onPitch(p), vn = bounce(b, q ? sf : SURF.grass, q && kick ? kick : 0); p[0] += v[0] * back; p[2] += v[2] * back; p[1] = max(R, R + v[1] * back); if (v[1] < .55) { b.roll = true; v[1] = 0; p[1] = R; } return vn; }
  return 0;
}

// how the ball must leave the hand to land on a spot (x, z) at a speed (m/s): shoot, see where it lands, correct
export function launch(from, to, speed, w = [0, 0, 0], sw = 0) {
  const d = to[1] - from[2]; let vx = (to[0] - from[0]) / abs(d) * speed, vy = -1; const land = (x, y) => { const h = sqrt(max(1, speed * speed - x * x - y * y)), b = { p: [...from], v: [x, y, -h], w: [...w], sw, hits: 0 }; let q = [...b.p]; for (let i = 0; i < 700; i++) { q = [...b.p]; pull(b.v, b.w, b.sw, A); for (let k = 0; k < 3; k++) T[k] = b.v[k] + A[k] / 480; pull(T, b.w, b.sw, B); for (let k = 0; k < 3; k++) { b.p[k] += T[k] / 240; b.v[k] += B[k] / 240; } if (b.p[1] <= R) break; } const f = (q[1] - R) / max(1e-6, q[1] - b.p[1]); return [q[0] + (b.p[0] - q[0]) * f, q[2] + (b.p[2] - q[2]) * f]; };
  for (let i = 0; i < 12; i++) { const a = land(vx, vy), ex = to[0] - a[0], ez = to[1] - a[1]; if (hypot(ex, ez) < .004) break; const h = .02, b = land(vx + h, vy), c = land(vx, vy + h), j = [(b[0] - a[0]) / h, (c[0] - a[0]) / h, (b[1] - a[1]) / h, (c[1] - a[1]) / h], det = j[0] * j[3] - j[1] * j[2]; if (abs(det) < 1e-7) break; vx += max(-3, min(3, (ex * j[3] - ez * j[1]) / det)); vy += max(-3, min(3, (ez * j[0] - ex * j[2]) / det)); }
  return [vx, vy, -sqrt(max(1, speed * speed - vx * vx - vy * vy))];
}

// the whole path from here, as rows of time, place and whether it has touched the ground
export function path(b0, sf, { T: long = 9, dt = 1 / 120, every = 2, stop } = {}) { const b = copy(b0), out = []; let g = b.hits > 0 && !!b0.ground; for (let i = 0, t = 0; t <= long; i++, t += dt) { if (i % every === 0) out.push({ t, x: b.p[0], y: b.p[1], z: b.p[2], g, s: hypot(b.v[0], b.v[2]) }); if (step(b, dt, sf)) g = true; if (stop?.(b, t) || b.still) { out.push({ t: t + dt, x: b.p[0], y: b.p[1], z: b.p[2], g, s: 0 }); break; } } return out; }
