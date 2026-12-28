// Where the picture is taken from.
import { CREASE, STUMP } from './ball.js';
const { sin, cos, hypot, max, min, atan2, exp, PI, tan } = Math, mix = (a, b, t) => a + (b - a) * t;
export function cameras(cam) {
  const p = [0, 5, 24], l = [0, 1, -9]; let fov = 16, want = null, cut = true, shake = 0, t = 0, k = 4; const S = { lens: null, p, l };
  S.shot = (f, { cutTo = false, ease = 4 } = {}) => { want = f; t = 0; k = ease; if (cutTo) cut = true; }; S.shake = v => { shake = max(shake, v); };
  S.step = (dt, asp) => { t += dt; const w = want?.(t, dt) || { p, l, fov }; const f = cut ? 1 : 1 - exp(-dt * (w.k || k)); for (let i = 0; i < 3; i++) { p[i] = mix(p[i], w.p[i], f); l[i] = mix(l[i], w.l[i], cut ? 1 : 1 - exp(-dt * (w.kl || (w.k || k) * 1.6))); } fov = mix(fov, w.fov, f); cut = false; const off = hypot(w.p[0] - p[0], w.p[1] - p[1], w.p[2] - p[2]), near = max(0, 1 - off / 1.5); S.lens = w.lens && near > 0 ? [w.lens[0] + off, w.lens[1] * near] : null; /* the far things go soft only once the camera has arrived */ const wide = asp < 1.5 ? 1 + (1.5 - asp) * .5 : 1; shake *= exp(-dt * 7); cam.fov = 2 * Math.atan(tan(fov * PI / 360) * wide) * 180 / PI; cam.aspect = asp; cam.position.set(p[0] + sin(t * 61) * shake * .05, p[1] + cos(t * 53) * shake * .05, p[2]); cam.lookAt(l[0], l[1], l[2]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return w; };
  // the batter's view: high behind the bowler's arm
  S.bat = (x = 0) => () => ({ p: [.0 + x * .4, 4.9, 25.5], l: [x * .25, .92, -8.2], fov: 13.6, k: 3 });
  S.bowl = (x = 0) => () => ({ p: [.0 + x * .4, 4.5, 24.5], l: [x * .2, .75, -7], fov: 15.5, k: 3 });
  // after the blow: behind the ball, high enough to see the men in the field
  S.chase = (ball, vel) => { const a0 = atan2(vel[0], vel[2]), up = vel[1] > 7; return (t) => { const b = ball(), a = a0, d = up ? mix(26, 19, min(1, t / 2)) : 24, px = b[0] - sin(a) * d, pz = b[2] - cos(a) * d, r = hypot(px / 60, pz / 63), s = r > 1 ? 1 / r : 1; return { p: [px * s, max(up ? 7 : 8.5, b[1] * .55 + (up ? 6 : 8)), pz * s], l: [b[0] + sin(a) * 3, max(.6, b[1] * .92), b[2] + cos(a) * 3], fov: 34, k: min(5, 1.4 + t * 3.2), kl: min(12, 5 + t * 5) }; }; };
  S.end = e => () => ({ p: [6.8, 1.75, e * (STUMP - 1.4)], l: [-.3, .72, e * (STUMP - .9)], fov: 30, k: 30 });
  S.face = (who, { d = 3.4, h = 1.5, a = .4, fov = 26, turn = .1, y = 1.42 } = {}) => t => { const x = who.cx ?? who.x, z = who.cz ?? who.z, w = who.yaw + a + turn * t; return { p: [x + sin(w) * d, h, z + cos(w) * d], l: [x, y, z], fov, k: 6, lens: [d, 1.5] }; };
  S.orbit = (r0, h, y = 6, sp = .04, a0 = 0) => t => { const a = a0 + t * sp; return { p: [sin(a) * r0, h, cos(a) * r0], l: [0, y, 0], fov: 46, k: 20 }; };
  return S;
}
