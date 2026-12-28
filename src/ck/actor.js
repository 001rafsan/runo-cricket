// One person on the field: walks and runs with recorded steps, plays the written movements, and slides from one into the other without a jump.
import { qmul, qrot, qlerp, qfrom, norm, sub, add, BAT, ARM, HED, NEK, N } from './rig.js';
import { solve, flip, Move, LEN, HAND } from './pose.js';
const { sin, cos, max, min, abs, hypot, PI, acos } = Math, turnTo = (a, b, k) => a + Math.atan2(sin(b - a), cos(b - a)) * k, A = new Float32Array(LEN), QY = [1, 0, 0, 0], T4 = [1, 0, 0, 0], smooth = t => t * t * (3 - 2 * t);
export const CLOCK = { t: 0 };
let PACE = null; // metres a second that the feet of each recorded gait cover
function paces(clips, rig) { PACE = {}; for (const k of ['walk', 'stroll', 'jog', 'run', 'sprint']) { const c = clips.c[k]; let best = 0; const n = 40; let last = null; const v = []; for (let i = 0; i <= n; i++) { const h = clips.read(k, c.len * i / n, rig.q); rig.place([0, h[1], 0]); const f = [rig.p[12], rig.p[20]].map(p => [...p]); if (last) for (const j of [0, 1]) if (f[j][1] < .16) v.push((last[j][2] - f[j][2]) / (c.len / n)); last = f; } v.sort((a, b) => a - b); best = v[Math.floor(v.length * .6)] || 1; PACE[k] = max(.6, best); } PACE.walk = min(PACE.walk, 1.7); }
const GAIT = [['stroll', .9], ['walk', 2.1], ['jog', 3.6], ['run', 5.4], ['sprint', 99]];

export class Actor {
  constructor(person, clips) { this.p = person; this.clips = clips; this.x = this.z = this.yaw = this.s = 0; this.out = { q: Array.from({ length: N }, () => [1, 0, 0, 0]), hip: [0, .9, 0], bat: [0, 1, 0] }; this.old = { q: Array.from({ length: N }, () => [1, 0, 0, 0]), hip: [0, .9, 0], bat: [0, 1, 0] }; this.fade = 0; this.fd = .2; this.key = ''; this.ph = Math.random(); this.seed = Math.random() * 40; this.act_ = null; this.base = null; this.look = null; this.lookW = 0; this.fresh = true; if (!PACE) paces(clips, person.rig); }
  get left() { return this.p.left; }
  // a movement whose moment t = 0 falls at clock time `at`. fix: keep the feet at a place {x, z}; otherwise it goes with the man
  act(move, { at = CLOCK.t, yaw = null, fix = null, left = false, fade = .16, rate = 1, stay = false, then = null, name = '' } = {}) { this.act_ = { m: move, at, yaw, fix, left, rate, stay, then, name, id: Math.random() }; this.fd = fade; return this.act_; }
  stop(fade = .22) { if (this.act_) { this.act_ = null; this.fd = fade; } }
  get busy() { return !!this.act_; }
  // how someone stands when nothing happens: a pose, or null for the recorded idling
  rest(p, fade = .35, left = false) { if (this.base === p) return; this.base = p; this.baseLeft = left; this.fd = fade; this.bk = (this.bk || 0) + 1; }
  put(x, z, yaw) { this.x = x; this.z = z; if (yaw != null) this.yaw = yaw; this.fresh = true; return this; }
  // the state of the walk; called with the place the match gives
  go(x, z, yaw, s) { this.x = x; this.z = z; this.yaw = yaw; this.s = s; }
  frame(dt, eye) {
    const now = CLOCK.t, r = this.p.rig, a = this.act_, q = r.q; let key, yaw = this.yaw, hx = 0, hy = .9, hz = 0, X = this.x, Z = this.z;
    if (a && now > a.at + a.m.b / a.rate && !a.stay) { this.act_ = null; this.fd = max(this.fd, .28); a.then?.(); return this.frame(dt, eye); }
    if (a) { key = a.id; a.m.at((now - a.at) * a.rate, A); let P = A; P.left = false; if (a.left) P = flip(A); solve(r, P); if (a.yaw != null) yaw = a.yaw; if (a.fix) { X = a.fix.x; Z = a.fix.z; } [hx, hy, hz] = r.p[0]; }
    else if (this.s > .35) { let g = GAIT.find(k => this.s < k[1])[0]; if (this.gait && g !== this.gait) { const i = GAIT.findIndex(k => k[0] === this.gait), lim = GAIT[i][1], low = i ? GAIT[i - 1][1] : 0; if (this.s < lim * 1.08 && this.s > low * .92) g = this.gait; } this.gait = g; key = g; const c = this.clips.c[g]; this.ph += dt * this.s / PACE[g] / c.len; this.ph %= 1; const h = this.clips.read(g, this.ph * c.len, q); hx = h[0] * .0; hy = h[1]; hz = 0; this.carry(r); }
    else if (this.base) { this.gait = null; key = 'b' + this.bk; let P; if (this.base instanceof Move) P = this.base.at((now + this.seed) % this.base.b, A); else { A.set(this.base); P = A; } const w = now * 1.5 + this.seed; P[1] += sin(w) * .006; P[7] += sin(w + .6) * .9; P[6] += sin(w * .37) * 1.2; P[0] += sin(w * .31) * .008; P.left = false; if (this.baseLeft) P = flip(P); solve(r, P);[hx, hy, hz] = r.p[0]; }
    else { this.gait = null; const k = this.idle || 'idle'; key = k; const c = this.clips.c[k], h = this.clips.read(k, (now + this.seed) % (c.len - .1), q); hx = h[0] - (c.x0 ??= c.p[0] / 8192); hy = h[1]; hz = h[2] - (c.z0 ??= c.p[2] / 8192); this.carry(r); }
    const o = this.out, u = this.old; if (key !== this.key) { if (this.fresh) { this.fade = 0; this.fresh = false; } else { for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) u.q[i][j] = o.q[i][j]; for (let j = 0; j < 3; j++) { u.hip[j] = o.hip[j]; u.bat[j] = o.bat[j]; } u.hip[0] += this.ox - this.x; u.hip[2] += this.oz - this.z; u.bat[0] += this.ox - this.x; u.bat[2] += this.oz - this.z; this.fade = 1; } this.key = key; this.fdNow = this.fd; this.fd = .2; }
    this.fade = max(0, this.fade - dt / max(.01, this.fdNow || .2)); const f = smooth(this.fade); QY[0] = cos(yaw / 2); QY[2] = sin(yaw / 2); QY[1] = QY[3] = 0; const sy = sin(yaw), cy = cos(yaw), k = this.p.k, ex = X - this.x, ez = Z - this.z; const hip = [hx * cy + hz * sy + ex / k, hy, hz * cy - hx * sy + ez / k], b = r.p[BAT], bat = [b[0] * cy + b[2] * sy + ex / k, b[1], b[2] * cy - b[0] * sy + ez / k];
    for (let i = 0; i < N; i++) { qmul(T4, QY, q[i]); if (f > 0) qlerp(o.q[i], T4, u.q[i], f); else for (let j = 0; j < 4; j++) o.q[i][j] = T4[j]; } for (let j = 0; j < 3; j++) { o.hip[j] = hip[j] + (u.hip[j] - hip[j]) * f; o.bat[j] = bat[j] + (u.bat[j] - bat[j]) * f; } this.ox = this.x; this.oz = this.z;
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) q[i][j] = o.q[i][j]; r.place(o.hip); r.p[BAT] = [...o.bat];
    if (this.look) { const w = this.lookW = min(1, this.lookW + dt * 3), h = r.p[HED], d = norm([(this.look[0] - this.x) / k - h[0], this.look[1] / k - h[1] - .08, (this.look[2] - this.z) / k - h[2]]), c = this.lv ??= [...d]; for (let i = 0; i < 3; i++) c[i] += (d[i] - c[i]) * min(1, dt * 7); const e = norm([...c]), fw = qrot([0, 0, 0], q[HED], [0, 0, 1]), ch = qrot([0, 0, 0], q[3], [0, 0, 1]), full = qfrom([0, 0, 0, 0], fw, e), an = 2 * acos(min(1, abs(full[0]))), side = acos(max(-1, min(1, e[0] * ch[0] + e[1] * ch[1] + e[2] * ch[2]))), wt = w * (a?.m.eyes ?? .85) * (side > 1.9 ? max(0, 1 - (side - 1.9) * 2) : 1), t = an > 1.15 ? 1.15 / an * wt : wt; qlerp(T4, [1, 0, 0, 0], full, t); const nq = qmul([0, 0, 0, 0], T4, q[HED]); qlerp(T4, [1, 0, 0, 0], full, t * .45); q[NEK] = qmul([0, 0, 0, 0], T4, q[NEK]); q[HED] = nq; r.put(HED); } else this.lookW = 0;
    r.fill(0, this.x, 0, this.z, k); this.cx = this.x + o.hip[0] * k; this.cz = this.z + o.hip[2] * k; this.hipY = o.hip[1] * k; if (eye) { const D = hypot(eye.x - this.cx, eye.y - 1, eye.z - this.cz) * (eye.f || 1); this.D = D; this.p.lod(D < 11 ? 0 : D < 30 ? 1 : 2); }
  }
  // the bat in one hand while walking or running
  carry(r) { if (this.p.role !== 'batter') return; const s = this.p.left ? 'L' : 'R', j = ARM[s] + 3, H = HAND[s]; r.place([0, r.p[0][1], 0]); const d = qrot([0, 0, 0], r.q[j], H.i), n = qrot([0, 0, 0], r.q[j], H.n), palm = add(r.p[j], qrot([0, 0, 0], r.q[j], H.palm)); const t = norm([d[0] * .35, d[1] * .3 - .85, d[2] * .35 + .42]); r.p[BAT] = add(palm, t, -.10); const z = norm(sub(n, [t[0] * (n[0] * t[0] + n[1] * t[1] + n[2] * t[2]), t[1] * (n[0] * t[0] + n[1] * t[1] + n[2] * t[2]), t[2] * (n[0] * t[0] + n[1] * t[1] + n[2] * t[2])])); const q1 = qfrom([0, 0, 0, 0], [0, -1, 0], t), f0 = qrot([0, 0, 0], q1, [0, 0, 1]), q2 = qfrom([0, 0, 0, 0], f0, z); r.q[BAT] = qmul([0, 0, 0, 0], q2, q1); }
  // where the palm of a hand is in the world
  hand(s = 'R') { const r = this.p.rig, j = ARM[s] + 3, H = HAND[s], v = add(r.p[j], qrot([0, 0, 0], r.q[j], H.palm)), n = qrot([0, 0, 0], r.q[j], H.n), k = this.p.k; return [this.x + (v[0] + n[0] * .035) * k, (v[1] + n[1] * .035) * k, this.z + (v[2] + n[2] * .035) * k]; }
  bone(i) { const p = this.p.rig.p[i], k = this.p.k; return [this.x + p[0] * k, p[1] * k, this.z + p[2] * k]; }
}
export { turnTo };
