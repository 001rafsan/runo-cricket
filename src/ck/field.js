// Where the fielders stand and what each can reach. Angles as in bat.js: 0 back past the bowler, + the off side, 180 behind the bat.
import { CREASE } from './ball.js';
const { sin, cos, hypot, min, max, abs, PI, sqrt } = Math, D = PI / 180;
export const ROPE = [66, 69], RING = 27.4; // half the ground across and along; the 30-yard ring
export const rim = (x, z, k = 1) => (x / (ROPE[0] * k)) ** 2 + (z / (ROPE[1] * k)) ** 2; // over 1 = past the rope
export const NAME = { wk: 'উইকেটকিপার', slip: 'স্লিপ', slip2: 'সেকেন্ড স্লিপ', gully: 'গালি', point: 'পয়েন্ট', bpoint: 'ব্যাকওয়ার্ড পয়েন্ট', cover: 'কভার', xcover: 'এক্সট্রা কভার', midoff: 'মিড অফ', midon: 'মিড অন', midwkt: 'মিড উইকেট', square: 'স্কয়ার লেগ', fine: 'ফাইন লেগ', sfine: 'শর্ট ফাইন', third: 'থার্ড ম্যান', dpoint: 'ডিপ পয়েন্ট', dcover: 'ডিপ কভার', longoff: 'লং অফ', longon: 'লং অন', cow: 'কাউ কর্নার', dmid: 'ডিপ মিড উইকেট', dsq: 'ডিপ স্কয়ার', short: 'শর্ট লেগ', silly: 'সিলি পয়েন্ট', bowler: 'বোলার' };
const P = { slip: [166, 13.5], slip2: [158, 13.8], gully: [138, 13], point: [92, 25], bpoint: [112, 25], cover: [62, 26], xcover: [42, 27], midoff: [20, 29], midon: [-20, 29], midwkt: [-52, 26], square: [-92, 25], sfine: [-138, 24], fine: [-146, 58], third: [146, 58], dpoint: [93, 61], dcover: [60, 66], longoff: [18, 74], longon: [-18, 74], cow: [-38, 72], dmid: [-62, 66], dsq: [-96, 61], short: [-70, 4.5], silly: [60, 4] };
// out = how many stand outside the ring (2 in the power play, 5 after it)
export const SETS = {
  attack: { n: 'আক্রমণ', pace: ['slip', 'slip2', 'gully', 'point', 'cover', 'midoff', 'midon', 'midwkt', 'fine'], spin: ['slip', 'silly', 'short', 'point', 'cover', 'midoff', 'midon', 'midwkt', 'dsq'], out: 1 },
  power: { n: 'পাওয়ার প্লে', pace: ['slip', 'bpoint', 'cover', 'midoff', 'midon', 'midwkt', 'square', 'fine', 'third'], spin: ['slip', 'point', 'cover', 'midoff', 'midon', 'midwkt', 'sfine', 'dsq', 'dcover'], out: 2 },
  even: { n: 'মাঝামাঝি', pace: ['bpoint', 'cover', 'midoff', 'midwkt', 'longon', 'dsq', 'fine', 'third', 'dcover'], spin: ['slip', 'point', 'xcover', 'midwkt', 'longoff', 'longon', 'dmid', 'dsq', 'dcover'], out: 5 },
  spread: { n: 'ছড়ানো', pace: ['point', 'xcover', 'midwkt', 'sfine', 'dpoint', 'longoff', 'longon', 'dmid', 'dsq'], spin: ['point', 'cover', 'midwkt', 'sfine', 'dcover', 'longoff', 'longon', 'dmid', 'dsq'], out: 5 },
  offside: { n: 'অফ সাইড', pace: ['slip', 'point', 'cover', 'midoff', 'midon', 'midwkt', 'dpoint', 'dcover', 'third'], spin: ['slip', 'point', 'xcover', 'cover', 'midon', 'midwkt', 'dcover', 'longoff', 'dpoint'], out: 3 },
  legside: { n: 'লেগ সাইড', pace: ['bpoint', 'cover', 'midoff', 'midon', 'square', 'fine', 'dsq', 'dmid', 'longon'], spin: ['point', 'xcover', 'midoff', 'midon', 'sfine', 'dsq', 'dmid', 'cow', 'square'], out: 4 },
};
export const legal = (k, power) => SETS[k].out <= (power ? 2 : 5);
export function stand(k, spin, h = 1) { return SETS[k][spin ? 'spin' : 'pace'].map(n => { const [a, r] = P[n]; let x = -h * r * sin(a * D), z = -CREASE + r * cos(a * D); const q = sqrt(rim(x, z)); if (q > .945) { x *= .945 / q; z *= .945 / q; } return { n, x, z }; }); }
export const near = n => ['slip', 'slip2', 'gully', 'short', 'silly'].includes(n);

// how long to cover a distance from standing: quick to 7 m/s
export const runTime = (d, v = 7, a = 5.5) => { const r = v * v / (2 * a); return d < r ? sqrt(2 * d / a) : v / a + (d - r) / v; };
// The first place on the ball's way that a fielder can reach. way = rows from ball.js path; t0 = seconds before they start moving
export function meetBall(f, way, { react = .32, v = 7, arm = .62, dive = 1.75, skill = .8 } = {}) {
  let air = null, gr = null; const lunge = f.close ? 2.6 : 0; for (const q of way) {
    if (q.t < .06) continue; const d = hypot(q.x - f.x, q.z - f.z), T = q.t - react; if (T <= 0 && d > arm) continue; const run = max(0, runReach(max(0, T), v)), slack = run + arm - d, sd = run + dive - d;
    if (!q.g && !air && q.y < 2.75 && q.y > .02) { if (slack >= 0 && q.y < 2.15) air = { ...q, d, how: 'catch', slack }; else if (slack >= 0 && q.y < 2.75) air = { ...q, d, how: 'jump', slack }; else if (sd + lunge * min(.3, max(0, T)) >= 0 && q.y < 1.5) air = { ...q, d, how: 'dive', slack: sd }; }
    if (!gr && (q.g || q.y < 1.1) && q.y < 1.35) { if (slack >= 0) gr = { ...q, d, how: q.y > .5 ? 'take' : 'pick', slack }; else if (sd >= 0 && q.y < .9 && q.s > 5) gr = { ...q, d, how: 'dive', slack: sd }; }
    if (gr && (air || q.g)) break;
  }
  const e = way[way.length - 1]; if (!gr && e && !e.s) { const d = hypot(e.x - f.x, e.z - f.z); gr = { ...e, t: max(e.t, react + runTime(max(0, d - arm), v)), d, how: 'pick', slack: 0 }; } // it has come to rest: walk up to it
  return { air, gr };
}
export const runReach = (t, v = 7, a = 5.5) => t < v / a ? .5 * a * t * t : v * v / (2 * a) + (t - v / a) * v;
// after the air chance: hold it?
export const holds = (c, skill, close) => { const tm = c.t; let p = c.how === 'catch' ? .965 : c.how === 'jump' ? .62 : .5; if (c.slack < .5 && c.how === 'catch') p -= .1; if (close) p = c.how === 'dive' ? .42 + min(.2, max(0, tm - .45)) : .86; if (c.s > 32) p -= .12; return min(.99, max(.08, p + (skill - .75) * .55)); };
