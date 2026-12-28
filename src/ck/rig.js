// Small maths on flat arrays and a skeleton that finds its own elbows and knees. A turn is w, x, y, z; every bone keeps its turn against the resting body.
const { hypot, sqrt, sin, cos, max, min, abs, PI } = Math;
export const qmul = (o, a, b) => { const aw = a[0], ax = a[1], ay = a[2], az = a[3], bw = b[0], bx = b[1], by = b[2], bz = b[3]; o[0] = aw * bw - ax * bx - ay * by - az * bz; o[1] = aw * bx + ax * bw + ay * bz - az * by; o[2] = aw * by - ax * bz + ay * bw + az * bx; o[3] = aw * bz + ax * by - ay * bx + az * bw; return o; };
export const qrot = (o, q, v) => { const w = q[0], x = q[1], y = q[2], z = q[3], a = v[0], b = v[1], c = v[2], tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); o[0] = a + w * tx + y * tz - z * ty; o[1] = b + w * ty + z * tx - x * tz; o[2] = c + w * tz + x * ty - y * tx; return o; };
export const qfrom = (o, a, b) => { let w = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; if (w < 1e-4) { w = 0; if (abs(a[0]) < .8) { x = 0; y = a[2]; z = -a[1]; } else { x = -a[2]; y = 0; z = a[0]; } } const l = 1 / hypot(w, x, y, z); o[0] = w * l; o[1] = x * l; o[2] = y * l; o[3] = z * l; return o; };
export const qlerp = (o, a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; let l = 0; for (let i = 0; i < 4; i++) { o[i] = a[i] + (b[i] * s - a[i]) * t; l += o[i] * o[i]; } l = 1 / (sqrt(l) || 1); for (let i = 0; i < 4; i++) o[i] *= l; return o; };
// yaw (about y), then nod (about x), then lean (about z), in radians
export const euler = (o, y, p, r) => { const a = sin(y / 2), b = cos(y / 2), c = sin(p / 2), d = cos(p / 2), e = sin(r / 2), f = cos(r / 2); o[0] = b * d * f + a * c * e; o[1] = b * c * f + a * d * e; o[2] = a * d * f - b * c * e; o[3] = b * d * e - a * c * f; return o; };
export const norm = v => { const l = 1 / (hypot(v[0], v[1], v[2]) || 1); v[0] *= l; v[1] *= l; v[2] *= l; return v; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const frame = (d, n) => { const x = norm([...d]), z = norm(cross(x, n)), y = cross(z, x); return [x, y, z]; };
// the turn that takes the pair of directions a1, a2 to b1, b2
export function qpair(a1, a2, b1, b2) {
  const A = frame(a1, a2), B = frame(b1, b2), m = (r, c) => B[0][r] * A[0][c] + B[1][r] * A[1][c] + B[2][r] * A[2][c], t = m(0, 0) + m(1, 1) + m(2, 2), q = [0, 0, 0, 0];
  if (t > 0) { const s = sqrt(t + 1) * 2; q[0] = s / 4; q[1] = (m(2, 1) - m(1, 2)) / s; q[2] = (m(0, 2) - m(2, 0)) / s; q[3] = (m(1, 0) - m(0, 1)) / s; } else { const i = m(0, 0) > m(1, 1) ? (m(0, 0) > m(2, 2) ? 0 : 2) : m(1, 1) > m(2, 2) ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = sqrt(max(1e-9, 1 + m(i, i) - m(j, j) - m(k, k))) * 2; q[1 + i] = s / 4; q[0] = (m(k, j) - m(j, k)) / s; q[1 + j] = (m(j, i) + m(i, j)) / s; q[1 + k] = (m(k, i) + m(i, k)) / s; } return q;
}
const T0 = [0, 0, 0], Q0 = [0, 0, 0, 0], Q1 = [0, 0, 0, 0], ONE = [1, 0, 0, 0];

export const BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'L UpperArm', 'L Forearm', 'L Hand', 'L Thigh', 'L Calf', 'L Foot', 'L Toe0', 'R Clavicle', 'R UpperArm', 'R Forearm', 'R Hand', 'R Thigh', 'R Calf', 'R Foot', 'R Toe0', 'Bat'], N = 23, BAT = 22;
export const [PEL, SP, SP1, SP2, NEK, HED] = [0, 1, 2, 3, 4, 5], ARM = { L: 6, R: 14 }, LEG = { L: 10, R: 18 };
const UP = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 0, 10, 11, 12, 3, 14, 15, 16, 0, 18, 19, 20, -1]; // shoulders hang on the chest and thighs on the hips, whatever the file says

export class Rig {
  constructor(rest) { this.rest = [...rest.slice(0, 22), [0, 0, 0]]; this.q = Array.from({ length: N }, () => [1, 0, 0, 0]); this.p = this.rest.map(r => [...r]); this.m = new Float32Array(N * 12); this.off = this.rest.map((r, i) => UP[i] < 0 ? r : sub(r, this.rest[UP[i]])); }
  put(i) { const a = UP[i], o = qrot(T0, this.q[a], this.off[i]), b = this.p[a], c = this.p[i]; c[0] = b[0] + o[0]; c[1] = b[1] + o[1]; c[2] = b[2] + o[2]; return c; }
  // all joints from the turns: for recorded movements and for blends
  place(hip) { const p = this.p[0]; p[0] = hip[0]; p[1] = hip[1]; p[2] = hip[2]; for (let i = 1; i < 22; i++) this.put(i); }
  // matrices for the card, with the whole body's place in the world (yaw, x, y, z, size)
  fill(yaw, X, Y, Z, k = 1) { const m = this.m, cy = [cos(yaw / 2), 0, sin(yaw / 2), 0]; for (let i = 0; i < N; i++) { const q = qmul(Q0, cy, this.q[i]), w = q[0], x = q[1], y = q[2], z = q[3], r = this.rest[i], P = qrot(T0, cy, this.p[i]), j = i * 12, a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - w * z), c = 2 * (x * z + w * y), d = 2 * (x * y + w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - w * x), g = 2 * (x * z - w * y), h = 2 * (y * z + w * x), l = 1 - 2 * (x * x + y * y), s = i === BAT ? 1 : k; m[j] = a * s; m[j + 1] = b * s; m[j + 2] = c * s; m[j + 3] = P[0] * k - (a * r[0] + b * r[1] + c * r[2]) * k + X; m[j + 4] = d * s; m[j + 5] = e * s; m[j + 6] = f * s; m[j + 7] = P[1] * k - (d * r[0] + e * r[1] + f * r[2]) * k + Y; m[j + 8] = g * s; m[j + 9] = h * s; m[j + 10] = l * s; m[j + 11] = P[2] * k - (g * r[0] + h * r[1] + l * r[2]) * k + Z; } }
  // bend the upper and lower limb (a, a+1) so that the end (a+2) reaches a place; pole says where the elbow or knee points
  reach(a, goal, pole, qa) {
    const b = a + 1, c = a + 2, P = this.p[a], L1 = hypot(...this.off[b]), L2 = hypot(...this.off[c]); let d = sub(goal, P), D = hypot(...d); const lim = (L1 + L2) * .998; if (D > lim) { d = d.map(v => v * lim / D); D = lim; } D = max(D, abs(L1 - L2) + .03); norm(d);
    const x = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = sqrt(max(0, L1 * L1 - x * x)); let u = add(pole, d, -dot(pole, d)); if (hypot(...u) < 1e-4) u = [0, 0, 1]; norm(u); const e = add(add(P, d, x), u, h), g = add(P, d, D), r1 = norm(qrot([0, 0, 0], qa, this.off[b])), t1 = norm(sub(e, P)); qmul(this.q[a], qfrom(Q1, r1, t1), qa);
    const r2 = norm(qrot([0, 0, 0], this.q[a], this.off[c])), t2 = norm(sub(g, e)); qmul(this.q[b], qfrom(Q1, r2, t2), this.q[a]); this.p[b] = e; this.p[c] = g; return g;
  }
}
export { ONE };
