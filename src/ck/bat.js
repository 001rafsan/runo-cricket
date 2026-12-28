// The strokes and the meeting of bat and ball. A stroke only says what the batter wants; where the ball goes comes from the blow:
// the speed and weight of the bat, where on the blade it struck, how the face stood, and how early or late the swing was.
import { M, R, STUMP, CREASE } from './ball.js';
const { abs, max, min, sin, cos, hypot, atan2, PI, sign, exp, sqrt } = Math, D = PI / 180, clamp = (v, a, b) => max(a, min(b, v));

// az: where it goes, 0 = back past the bowler, + = the off side, 90 = square, 180 = behind. len: which lengths it suits (metres in front of
// the stumps where the ball pitched). line: how far outside off (+) or leg (-) it suits. hi: heights it suits. v: bat upright, h: bat lying.
// sp: speed of the bat in m/s for push, stroke, loft. d: how far in front of the popping crease it is met. face: how much a mistake turns the ball.
export const SHOTS = {
  straight: { n: 'স্ট্রেট ড্রাইভ', foot: 'f', az: 4, len: [1.6, 6.2], line: [-.12, .28], hi: [.08, .62], bat: 'v', sp: [10, 22, 25.5], d: .75 },
  cover: { n: 'কভার ড্রাইভ', foot: 'f', az: 46, len: [1.8, 6.2], line: [.1, .75], hi: [.08, .62], bat: 'v', sp: [10, 22, 26], d: .7 },
  square: { n: 'স্কয়ার ড্রাইভ', foot: 'f', az: 76, len: [2, 6.2], line: [.3, .95], hi: [.08, .62], bat: 'v', sp: [9, 21, 25], d: .45 },
  ondrive: { n: 'অন ড্রাইভ', foot: 'f', az: -26, len: [1.6, 6], line: [-.3, .14], hi: [.08, .62], bat: 'v', sp: [10, 21, 27], d: .75 },
  flick: { n: 'ফ্লিক', foot: 'f', az: -68, len: [1.4, 6.8], line: [-.4, .08], hi: [.08, .75], bat: 'v', sp: [9, 19, 25], d: .5 },
  glance: { n: 'লেগ গ্ল্যান্স', foot: 'f', az: -138, len: [2, 9], line: [-.5, 0], hi: [.1, 1], bat: 'v', sp: [5, 9, 14], d: .1 },
  sweep: { n: 'সুইপ', foot: 'f', az: -106, len: [1.6, 5.4], line: [-.4, .3], hi: [.05, .5], bat: 'h', sp: [10, 19, 25], d: .7, spin: 1 },
  slog: { n: 'স্লগ', foot: 'f', az: -48, len: [1.2, 6.4], line: [-.4, .35], hi: [.08, .8], bat: 'v', sp: [13, 25, 28], d: .7 },
  punch: { n: 'ব্যাকফুট পাঞ্চ', foot: 'b', az: 32, len: [5.6, 9.6], line: [-.05, .5], hi: [.4, 1.12], bat: 'v', sp: [9, 19, 23], d: -.45 },
  cut: { n: 'কাট', foot: 'b', az: 92, len: [5.6, 11], line: [.3, 1.1], hi: [.35, 1.35], bat: 'h', sp: [10, 22, 26], d: -.55 },
  late: { n: 'লেট কাট', foot: 'b', az: 142, len: [5, 10], line: [.18, .95], hi: [.25, 1], bat: 'h', sp: [5, 9, 13], d: -.95 },
  pull: { n: 'পুল', foot: 'b', az: -78, len: [6.4, 12.5], line: [-.55, .4], hi: [.65, 1.65], bat: 'h', sp: [11, 22, 26], d: -.35 },
  hook: { n: 'হুক', foot: 'b', az: -128, len: [8.4, 14], line: [-.55, .3], hi: [1.15, 1.95], bat: 'h', sp: [9, 18, 23], d: -.4 },
  leg: { n: 'ব্যাকফুট ফ্লিক', foot: 'b', az: -104, len: [5.6, 10.5], line: [-.55, .08], hi: [.35, 1.2], bat: 'v', sp: [7, 14, 21], d: -.4 },
  back: { n: 'ব্যাকফুট ড্রাইভ', foot: 'b', az: -8, len: [5.4, 9.4], line: [-.2, .22], hi: [.35, 1.1], bat: 'v', sp: [8, 18, 24], d: -.4 },
  advance: { n: 'এগিয়ে মার', foot: 's', az: 0, len: [1.8, 7.6], line: [-.35, .45], hi: [.08, .8], bat: 'v', sp: [13, 25, 28], d: 2.2, out: 1.9 },
  inside: { n: 'ইনসাইড আউট', foot: 's', az: 50, len: [1.6, 7.2], line: [-.3, .5], hi: [.08, .75], bat: 'v', sp: [13, 24, 29], d: 1.6, out: 1.3 },
  heli: { n: 'হেলিকপ্টার', foot: 's', az: -34, len: [.2, 4.2], line: [-.3, .3], hi: [.04, .6], bat: 'v', sp: [14, 25, 29], d: .45 },
  scoop: { n: 'স্কুপ', foot: 's', az: -166, len: [.6, 7], line: [-.35, .3], hi: [.1, 1.1], bat: 'v', sp: [5, 8, 11], d: .35, up: 1 },
  reverse: { n: 'রিভার্স সুইপ', foot: 's', az: 112, len: [1.4, 5.6], line: [-.2, .5], hi: [.05, .55], bat: 'h', sp: [10, 18, 23], d: .6, spin: 1 },
  upper: { n: 'আপার কাট', foot: 's', az: 150, len: [7.4, 14], line: [.05, .95], hi: [1, 2.05], bat: 'h', sp: [7, 11, 15], d: -.7, up: 1 },
  block: { n: 'ডিফেন্স', foot: 'f', az: 8, len: [1, 7.2], line: [-.35, .4], hi: [.03, .75], bat: 'v', sp: [1.2, 1.2, 1.2], d: .55, def: 1 },
  stand: { n: 'ব্যাকফুট ডিফেন্স', foot: 'b', az: 4, len: [5, 12], line: [-.35, .4], hi: [.3, 1.3], bat: 'v', sp: [1, 1, 1], d: -.5, def: 1 },
  leave: { n: 'ছেড়ে দেওয়া', foot: 'l', leave: 1 },
};
const RING = { f: [['glance', 180], ['square', 90], ['cover', 46], ['straight', 6], ['ondrive', -26], ['flick', -66], ['sweep', -104], ['glance', -138], ['glance', -180]], b: [['late', 180], ['late', 142], ['cut', 92], ['punch', 34], ['back', -6], ['pull', -62], ['leg', -104], ['hook', -134], ['late', -180]], s: [['upper', 180], ['upper', 150], ['reverse', 108], ['inside', 50], ['advance', 4], ['heli', -36], ['heli', -70], ['scoop', -150], ['scoop', -180]] };

// Which stroke the player means. ball = where it will arrive: { len, line, hi, pace }; aim in degrees (off +) or null; foot f, b, s, l or a (choose for me); power 0 push, 1 stroke, 2 loft
export function choose({ foot = 'a', aim = null, power = 1 }, ball) {
  if (foot === 'l') return 'leave'; const auto = foot === 'a'; if (auto) foot = ball.len > (ball.pace > 27 ? 6.4 : 5.7) && ball.hi > .5 ? 'b' : 'f';
  if (aim == null) { if (power === 0) return foot === 'b' ? 'stand' : 'block'; aim = foot === 's' ? 2 : ball.line < -.08 ? (foot === 'b' ? -78 : -60) : ball.line < .16 ? (foot === 'b' ? (ball.hi > .95 ? -78 : 0) : power === 2 ? -40 : 4) : ball.line < .42 ? 44 : foot === 'b' ? 92 : 72; }
  let a = aim; while (a > 180) a -= 360; while (a < -180) a += 360; let best = null, bd = 1e9; for (const [k, z] of RING[foot]) { const d = abs(z - a); if (d < bd) { bd = d; best = k; } }
  if (foot === 'f' && power === 2 && a < -30 && a > -92) best = 'slog'; if (foot === 'f' && best === 'sweep' && ball.pace > 27) best = 'flick';
  if (foot === 'f' && auto && ball.line > .55 && a < -20) best = 'slog'; if (best === 'hook' && ball.hi < 1.05) best = 'leg'; if (best === 'pull' && ball.hi < .55) best = ball.line > .25 ? 'pull' : 'leg'; if (best === 'cut' && ball.line < .12) best = 'punch';
  return best;
}
// how badly a stroke suits a ball: 0 = made for it
export const misfit = (S, b) => { const o = (v, [a, c], k) => v < a ? (a - v) * k : v > c ? (v - c) * k : 0; return { x: o(b.line, S.line, 1) * (b.line < S.line[0] ? -1 : 1), y: o(b.hi, S.hi, 1) * (b.hi < S.hi[0] ? -1 : 1), l: o(b.len, S.len, .22), s: S.spin && b.pace > 27 ? .35 : 0 }; };

const nrm = v => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, dir = (az, el, h) => [-h * sin(az * D) * cos(el * D), sin(el * D), cos(az * D) * cos(el * D)];
// az is measured from straight down the ground (+z) towards the off side; the off side is -x for a right-hander (h = 1)

// Speed after the blow. n = the way the face looks, vb = bat, y = up or down the blade from the sweet spot, d = sideways from its middle
export function strike(v, w, n, vb, y, d) {
  const rel = [v[0] - vb[0], v[1] - vb[1], v[2] - vb[2]], vn = rel[0] * n[0] + rel[1] * n[1] + rel[2] * n[2]; if (vn > 0) return null; const inv = .8 + (y - .02) ** 2 / .1 + d * d / .0014, mb = 1 / inv, e = clamp(.52 - abs(y) * 1.1 - abs(d) * 1.6, .16, .52), j = -(1 + e) * vn * mb / (mb + M), t = [rel[0] - vn * n[0], rel[1] - vn * n[1], rel[2] - vn * n[2]], ts = hypot(...t) || 1e-9, f = min(.18 * j, ts * 2 / 7);
  const o = [0, 1, 2].map(i => v[i] + j * n[i] - t[i] / ts * f), c = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], ws = f / ts * 2.5 / R; return { v: o, w: [0, 1, 2].map(i => w[i] * .4 + c[i] * ws * .8), j };
}

// The whole meeting. ball: state at the moment it reaches the hitting place; late: seconds, + = swung too late; skill 0..1; ease widens the timing
// off: { d, y } small errors of the hands. Returns { hit:false } or { hit, v, w, edge, q, tm } with q = 0..1 how clean it was
export function meet({ shot, power = 1, aim = null, late = 0, ball, info, h = 1, ease = 1, skill = .7, slip = 0, r }) {
  const S = SHOTS[shot]; if (!S || S.leave) return { hit: false, leave: true, tm: 'none' }; const g = r ? r.n : () => 0, tau = late * 1000 / ease, at = abs(tau), mf = misfit(S, info), def = S.def || power === 0 && S.sp[0] < 12;
  const tm = at < 24 ? 'perfect' : at < 52 ? 'good' : tau < 0 ? 'early' : 'late', reach = def ? 125 : 104; if (at > reach) return { hit: false, tm, tau };
  const wild = 1 + max(0, mf.l) * .8 + mf.s, hand = (.0105 + (1 - skill) * .02) * wild * (def ? .75 : power === 2 ? 1.2 : 1);
  let d = g() * hand + mf.x * .26 + slip + max(0, at - 26) / 1000 * .72 * (r ? sign(r() - .42) || 1 : 1), y = g() * hand * 1.7 + (S.bat === 'v' ? mf.y * .2 : 0), z = S.bat === 'h' ? g() * hand + mf.y * .22 + max(0, at - 52) / 1000 * .5 * g() : 0; // z: over or under a lying bat
  if (S.bat === 'h') { y = d * .8; d = z; }
  const lim = .054 + R * .93; if (abs(d) > lim || abs(y) > .33) return { hit: false, tm, tau, d };
  const want = clamp(aim == null ? S.az : S.az + clamp(((aim - S.az + 540) % 360) - 180, -24, 24), -178, 178), up = S.up ? (power === 0 ? 16 : power === 1 ? 24 : 38) : power === 2 ? (S.bat === 'h' ? 33 : 34) : def ? -14 : power === 0 ? -5 : S.bat === 'h' ? 1 : 1.5;
  const turn = S.bat === 'h' ? .62 : S.def ? .12 : .3, lift = S.def ? .05 : S.bat === 'h' ? .06 : .24; let az = want + tau * turn * (S.foot === 's' && S.up ? .4 : 1) * (want < -100 || want > 130 ? .4 : 1) + g() * 3.2 * wild, el = up - tau * lift * (power === 2 ? .8 : 1) + g() * 2.6 * wild;
  const bs = S.sp[power] * (.86 + .14 * skill) * (1 - min(.5, (at / 125) ** 1.35)) * (def && !S.def ? .8 : 1) * (1 - min(.35, mf.l * .4 + abs(mf.x) * .3)), goal = dir(az, el, h);
  let n = [...goal]; for (let i = 0; i < 3; i++) { const o = strike(ball.v, ball.w, n, n.map(k => k * bs), 0, 0); if (!o) break; const u = nrm(o.v); n = nrm(n.map((k, a) => k + (goal[a] - u[a]) * .75)); } // the batter turns the face so that a clean blow goes the way they mean
  const ad = abs(d), edge = ad > .046, bend = ad < .046 ? ad / .046 * 5 : 14 + (ad - .046) / (lim - .046) * 66, sg = sign(d) || 1; let nn; if (S.bat === 'v') { const a = -sg * bend * D * h, c = cos(a), s = sin(a); nn = [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c]; } else { const f = hypot(n[0], n[2]) || 1e-6, a = atan2(n[1], f) + sg * bend * D; nn = [n[0] / f * cos(a), sin(a), n[2] / f * cos(a)]; }
  const o = strike(ball.v, ball.w, nn, n.map(k => k * bs), y, edge ? ad * .7 : d); if (!o) return { hit: false, tm, tau, d }; if (S.def) o.v = o.v.map(k => k * .62);
  const q = clamp(1 - (ad / .054) ** 2 * .7 - (y / .2) ** 2 * .5 - (at / 110) ** 2 * .6, 0, 1); return { hit: true, v: o.v, w: o.w, edge: edge ? (S.bat === 'v' ? (sg > 0 ? 'outside' : 'inside') : sg > 0 ? 'top' : 'bottom') : '', q, tm, tau, d, y, az, el, n: nn, kmh: hypot(...o.v) * 3.6, shot, power };
}
export { STUMP, CREASE };
