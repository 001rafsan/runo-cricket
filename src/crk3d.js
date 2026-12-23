// The cricket of RUNO Cricket's 3D stadium match: ball flight, shots, fielding, running and the computer's play, kept apart
// from the picture so it can be checked alone. Metres and seconds, always as if the batter were right-handed: the batter
// stands at z = -9 looking to +z, the off side is -x. (For a left-hander the picture mirrors x.)
export const R = 60, CONTACT = -8.45, STUMPS = -10.06, CREASE = -8.84, BAT = { x: .38, z: -9.02 }, RUN = 2.5, FIRST = 2.15;
export const SWING = .12; // from the key press to bat on ball
export const Q = { perfect: .045, good: .095, ok: .15, edge: .205 }; // timing windows, seconds either side
const { sin, cos, abs, max, min, hypot, sign, atan2, PI, floor, sqrt } = Math, clamp = (v, a, b) => max(a, min(b, v)), wrap = a => atan2(sin(a), cos(a));

// ---- the field
const P = { slip: [-1.9, -15.6, 'স্লিপ'], slip2: [-3.7, -15.1, 'দ্বিতীয় স্লিপ'], gully: [-8.5, -14, 'গালি'], point: [-24, -10, 'পয়েন্ট'], cover: [-23, 7, 'কভার'], midoff: [-9.5, 23, 'মিড-অফ'], midon: [9.5, 23, 'মিড-অন'], midwkt: [22, 5, 'মিডউইকেট'], sqleg: [23, -12, 'স্কয়ার লেগ'], third: [-19, -25, 'থার্ড ম্যান'],
  dthird: [-27, -47, 'ডিপ থার্ড'], dpoint: [-55, -13, 'ডিপ পয়েন্ট'], dcover: [-49, 25, 'ডিপ কভার'], longoff: [-23, 50, 'লং-অফ'], longon: [23, 50, 'লং-অন'], dmidwkt: [49, 24, 'ডিপ মিডউইকেট'], dsqleg: [54, -15, 'ডিপ স্কয়ার লেগ'], dfleg: [25, -48, 'ফাইন লেগ'] };
export const FIELDS = {
  attack: { n: 'আক্রমণাত্মক', at: ['slip', 'slip2', 'gully', 'point', 'cover', 'midoff', 'midon', 'midwkt', 'dfleg'] },
  normal: { n: 'স্বাভাবিক', at: ['slip', 'point', 'cover', 'midoff', 'midon', 'dmidwkt', 'dsqleg', 'dthird', 'longon'] },
  defend: { n: 'রক্ষণাত্মক', at: ['point', 'cover', 'midwkt', 'third', 'longoff', 'longon', 'dmidwkt', 'dcover', 'dsqleg'] },
};
export function field(kind = 'normal', rnd = Math.random) { // bowler, keeper, then nine more
  return [{ n: 'বোলার', x: -.5, z: 6.6, spd: 6, react: .42, reach: 1.1 }, { n: 'উইকেটকিপার', x: -.25, z: -17.5, spd: 5, react: .2, reach: 1.7 }, ...FIELDS[kind].at.map(k => { const [x, z, n] = P[k], j = abs(z + 15) < 1.5 ? .3 : 2; return { n, k, x: x + (rnd() - .5) * j, z: z + (rnd() - .5) * j, spd: 6.9, react: k.startsWith('slip') || k === 'gully' ? .16 : .34, reach: k.startsWith('slip') ? 1.35 : 1.5, deep: hypot(x, z) > 38 }; })];
}

// ---- the ball from the hand to the bat: pitches at (bx, bz); swing bends it in the air, turn after the bounce
export function delivery({ bx, bz, v, swing = 0, turn = 0, spin = false, rx = -.35, ry = 2.12, rz = 8.75 }) {
  const d = hypot(bx - rx, bz - rz), t1 = d / v; let vz = (bz - rz) / t1, vx = (bx - rx - .5 * swing * t1 * t1) / t1, vy = (4.9 * t1 * t1 - ry) / t1, t = 0, up = false, tc = null, cx = 0, cy = 0, sx = 9, sy = 9, bounce = null;
  const p = { x: rx, y: ry, z: rz }, pts = [{ t: 0, ...p }], dt = 1 / 120;
  while (p.z > -18 && t < 4) {
    const o = { ...p }; t += dt; if (!up) vx += swing * dt; vy -= 9.8 * dt; p.x += vx * dt; p.y += vy * dt; p.z += vz * dt;
    if (p.y <= .036 && vy < 0) { p.y = .036; if (!up) { up = true; bounce = { x: p.x, z: p.z, t }; vy = -vy * (spin ? .54 : .52); vx = vx * .9 + turn; vz *= spin ? .84 : .9; } else vy = -vy * .5; }
    pts.push({ t, ...p });
    if (tc == null && p.z <= CONTACT) { const k = (o.z - CONTACT) / (o.z - p.z); tc = t - dt + dt * k; cx = o.x + (p.x - o.x) * k; cy = o.y + (p.y - o.y) * k; }
    if (o.z > STUMPS && p.z <= STUMPS) { const k = (o.z - STUMPS) / (o.z - p.z); sx = o.x + (p.x - o.x) * k; sy = o.y + (p.y - o.y) * k; }
  }
  return { pts, tc, cx, cy, sx, sy, stumps: abs(sx) < .15 && sy < .78, wide: sx < -1.02 || sx > .82 || sy > 2.1, bounce, v, spin, len: bz < -8.2 ? 'yorker' : bz < -6.3 ? 'full' : bz < -3.6 ? 'good' : bz < -1.2 ? 'short' : 'bouncer' };
}
export function at(pts, t) {
  if (t <= pts[0].t) return pts[0]; const last = pts[pts.length - 1]; if (t >= last.t) return last;
  let lo = 0, hi = pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].t <= t) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi], k = (t - a.t) / (b.t - a.t); return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, air: a.air };
}

// ---- shots. Which stroke a direction means, and how well it suits this ball (0 = made for it, more = harder)
export function stroke(dir, kind, del) {
  const a = atan2(dir[0], dir[1]), leg = a > 0, A = abs(a), low = del.cy < .42, high = del.cy > .92; let clip, name, x = 0;
  if (kind === 'def') return { clip: 'block', name: 'ডিফেন্স', x: high ? .02 : 0, a };
  if (kind === 'loft') {
    if (A < .85) { clip = 'loft'; name = leg && A > .3 ? 'লং-অনের ওপর দিয়ে' : A > .3 ? 'কভারের ওপর দিয়ে' : 'সোজা ব্যাটে তোলা শট'; x = high ? .035 : del.cy < .2 ? .03 : 0; }
    else if (leg) { clip = low ? 'sweep' : 'pull'; name = low ? 'স্লগ সুইপ' : high ? 'হুক শট' : 'পুল শট'; x = del.cy < .2 ? .045 : del.cx < -.35 ? .03 : 0; }
    else { clip = 'cut'; name = 'আপার কাট'; x = low ? .045 : del.cx > -.05 ? .035 : 0; }
  } else if (A < .32) { clip = 'drive'; name = 'স্ট্রেট ড্রাইভ'; x = high ? .04 : 0; }
  else if (!leg && A < 1.15) { clip = 'cover'; name = A < .62 ? 'অফ ড্রাইভ' : 'কভার ড্রাইভ'; x = high ? .035 : del.cx > .18 ? .025 : 0; }
  else if (!leg) { clip = 'cut'; name = A > 2.1 ? 'লেট কাট' : 'স্কয়ার কাট'; x = low ? .04 : del.cx > -.05 ? .03 : 0; }
  else if (A < 1.0) { clip = 'glance'; name = A < .6 ? 'অন ড্রাইভ' : 'ফ্লিক'; x = high ? .03 : del.cx < -.4 ? .035 : 0; }
  else if (A < 1.95) { clip = high || !del.spin && !low ? 'pull' : low ? 'sweep' : 'pull'; name = clip === 'sweep' ? 'সুইপ' : 'পুল শট'; x = clip === 'pull' && del.cy < .5 ? .035 : del.cx < -.4 ? .03 : 0; }
  else { clip = 'glance'; name = 'লেগ গ্ল্যান্স'; x = del.cx < -.25 ? .04 : 0; }
  return { clip, name, x, a };
}
export function grade(e, x = 0, win = 1) { const q = max(0, abs(e) + x) / win; return q < Q.perfect ? 'perfect' : q < Q.good ? 'good' : q < Q.ok ? 'ok' : q < Q.edge ? 'edge' : 'miss'; }
// e: how early (-) or late (+) the press was; kind 'ground' | 'loft' | 'def'; dir [x, z]; win: how forgiving
export function shot({ e, kind, dir, del, rnd = Math.random, win = 1 }) {
  const st = stroke(dir, kind, del); let g = grade(e, st.x + (kind === 'loft' ? .010 : 0), win); if (g === 'ok' && rnd() < .2) g = 'edge';
  if (g === 'miss') return { ...st, g, kind };
  const o = { x: del.cx, y: clamp(del.cy, .25, 1.7), z: CONTACT }; let a = st.a, v, el, edge = null;
  if (g === 'edge') { const r = rnd();
    if (kind === 'loft' && r < .4) { edge = 'top'; a = st.a + (rnd() - .5) * 1.6; v = 15 + rnd() * 5; el = 58 + rnd() * 16; }
    else if (r < .72) { edge = 'outside'; a = -PI + (.05 + rnd() * .75); v = 15 + rnd() * 9; el = 1 + rnd() * 13; }
    else { edge = 'inside'; a = PI - (.15 + rnd() * .8); v = 11 + rnd() * 8; el = -3 + rnd() * 5; if (del.stumps && rnd() < .3) return { ...st, g, kind, edge, on: true }; } }
  else { const pf = g === 'perfect' ? 1 : g === 'good' ? .85 : .64; a += g === 'perfect' ? (rnd() - .5) * .08 : sign(e || 1) * min(.8, abs(e) * 3) + (rnd() - .5) * .16;
    if (kind === 'loft') { v = 29.6 * pf + rnd() * 2 + (del.v - 22) * .12; el = 32 + rnd() * 10; } else if (kind === 'def') { v = 2.5 + rnd() * 3; el = -4; } else { v = 26.4 * pf + rnd() * 2.5 + (del.v - 22) * .15; el = st.clip === 'pull' ? -1 + rnd() * 5 : .5 + rnd() * 4.5; } }
  const r = el * PI / 180; return { ...st, g, kind, edge, el, speed: v, launch: { ...o, vx: sin(a) * cos(r) * v, vz: cos(a) * cos(r) * v, vy: sin(r) * v } };
}
// the flight and roll of a hit ball, to the rope or to rest
export function flight(L) {
  const p = { x: L.x, y: L.y, z: L.z }; let { vx, vy, vz } = L, t = 0, air = true, bound = null, land = null; const pts = [{ t, ...p, air }], dt = 1 / 60;
  while (t < 11) {
    t += dt; if (air) { const k = 1 - .006 * dt * hypot(vx, vy, vz); vx *= k; vz *= k; } p.x += vx * dt; p.z += vz * dt; if (p.y > .037 || vy > 0) { vy -= 9.8 * dt; p.y += vy * dt; }
    if (p.y <= .036) { p.y = .036; if (air) land = { x: p.x, z: p.z, t }; if (vy < -1.6) { const k = vy < -6 ? .72 : .88; vy = -vy * .42; vx *= k; vz *= k; } else { vy = 0; const s = hypot(vx, vz), n = max(0, s - 4.5 * dt); if (n < .05) { pts.push({ t, ...p, air: false }); break; } vx *= n / s; vz *= n / s; } air = false; }
    pts.push({ t, ...p, air }); if (hypot(p.x, p.z) >= R) { bound = air ? 6 : 4; for (let k = 0; k < 50; k++) { t += dt; p.x += vx * dt; p.z += vz * dt; vy -= 9.8 * dt; p.y = max(.036, p.y + vy * dt); if (p.y <= .036) { vx *= .93; vz *= .93; vy = 0; } pts.push({ t, ...p, air: false, over: true }); } break; }
  }
  const cross = bound ? pts.find(q => q.over)?.t ?? t : t; return { pts, bound, tEnd: cross, land };
}
// who gets there first and what comes of it
export function plan(fl, F, { catchP = .9, rnd = Math.random } = {}) {
  let best = null; const pts = fl.pts;
  F.forEach((f, i) => {
    let hit = null; for (let k = 2; k < pts.length; k++) { const p = pts[k]; if (p.over) break; if (p.y > 2.7) continue; const d = hypot(p.x - f.x, p.z - f.z); if (d <= f.reach + f.spd * max(0, p.t - f.react)) { hit = p; break; } }
    if (!hit && !fl.bound) { const e = pts[pts.length - 1], d = hypot(e.x - f.x, e.z - f.z); hit = { ...e, t: max(e.t, f.react + max(0, d - f.reach) / f.spd), air: false }; }
    if (hit && (!best || hit.t < best.t)) best = { i, t: hit.t, p: hit, far: hypot(hit.x - f.x, hit.z - f.z) - f.spd * max(0, hit.t - f.react) };
  });
  if (!best) return { bound: fl.bound, runs: fl.bound, t: fl.tEnd, who: null };
  const c = best.p.air && best.p.y > .07, hard = clamp((best.far - .3) / 1.4, 0, 1) * .4 + (best.t < .45 ? .22 : 0) + (best.p.y > 2.2 ? .12 : 0);
  if (c && rnd() < catchP - hard) return { who: best.i, t: best.t, p: best.p, caught: true, runs: 0, dive: best.far > .9 };
  const t = best.t + (c ? .9 : .12) + (best.far > .9 ? .5 : 0), q = best.p, throwT = .38 + min(hypot(q.x, q.z - STUMPS), hypot(q.x, q.z + STUMPS)) / 27, end = hypot(q.x, q.z - STUMPS) < hypot(q.x, q.z + STUMPS) ? -1 : 1;
  return { who: best.i, t, at: best.t, p: { ...q, air: false }, dropped: c, dive: best.far > .9, throwT, end, back: t + throwT, runs: best.i <= 1 && best.t < 1.2 ? 0 : t + throwT < FIRST ? 0 : clamp(1 + floor((t + throwT - FIRST) / RUN), 1, 3) };
}
// one more run than is safe: how likely the throw beats the batter
export const need = runs => FIRST + (runs - 1) * RUN; // seconds a number of runs takes
export const risk = (runs, back) => clamp(.22 + (need(runs) - back) * .75, 0, .97);

// ---- the computer
const gauss = rnd => sqrt(-2 * Math.log(1 - rnd())) * cos(2 * PI * rnd());
export const BOWLS = {
  seam: { n: 'সোজা', v: 25 }, in: { n: 'ইনসুইং', v: 24, swing: 2.6 }, out: { n: 'আউটসুইং', v: 24, swing: -2.6 }, slow: { n: 'স্লোয়ার', v: 18.5 },
  off: { n: 'অফ স্পিন', v: 15, turn: 1.6, spin: true }, leg: { n: 'লেগ স্পিন', v: 14.5, turn: -1.8, spin: true }, arm: { n: 'আর্ম বল', v: 17.5, turn: .1, spin: true },
};
export const PACE = ['seam', 'in', 'out', 'slow'], SPIN = ['off', 'leg', 'arm'];
export function botBowl({ pace, level = 1, rnd = Math.random, aggr = .5 }) { // level 0 easy, 1 middle, 2 hard
  const k = pace ? (rnd() < .4 ? 'seam' : PACE[1 + floor(rnd() * 3)]) : SPIN[floor(rnd() * 2.6)], b = BOWLS[k], r = rnd(), yk = .08 + level * .06, sh = pace ? .16 : .06;
  const bz = r < yk ? -8.9 + rnd() * .6 : r < yk + sh ? -1.4 + rnd() * 2 : r < yk + sh + .16 ? -3.4 + rnd() * 1.6 : r < .72 ? -6.2 + rnd() * 2.2 : -8 + rnd() * 1.6;
  const wide = rnd() < .045 - level * .012, bx = wide ? (rnd() < .7 ? -1.1 - rnd() * .3 : .8 + rnd() * .2) : -.12 + (rnd() - .5) * (.95 - level * .1) - (b.turn || 0) * .24 - (b.swing || 0) * .03;
  return { k, bx, bz, v: b.v * (.96 + rnd() * .08) + (pace ? level * 1.3 - .8 : level * .5), swing: (b.swing || 0) * (.7 + rnd() * .5 + level * .1), turn: (b.turn || 0) * (.7 + rnd() * .5 + level * .12), spin: !!b.spin, no: rnd() < .012 };
}
export function trouble(del, last, k) { // how hard a ball is: length, line, change from the last one
  let d = { yorker: 1.05, full: .45, good: .85, short: .5, bouncer: .8 }[del.len]; if (abs(del.sx) < .22) d += .14; if (del.sx < -.7 || del.sx > .35) d -= .15; if (del.spin) d += .06;
  if (last) { if (last.k !== k) d += .14; else d -= .06; if (last.len === del.len) d -= .10; } return clamp(d, .15, 1.35);
}
export function botBat(del, F, { level = 1, aggr = .4, last = null, k = '', release = 0, rnd = Math.random } = {}) {
  const tr = trouble(del, last, k), sig = [.120, .099, .084][level] * (.62 + tr * .62) * (1 + release * .22); let e = gauss(rnd) * sig, best = null;
  if (rnd() < tr * tr * [.085, .062, .045][level] * (1 + release * .4)) e = (rnd() < .5 ? -1 : 1) * (.2 + rnd() * .12); // beaten by a good one
  for (let a = -2.5; a <= 2.5; a += .14) for (const kind of ['ground', 'loft']) {
    const dir = [sin(a), cos(a)], st = stroke(dir, kind, del); let gap = 1.2; for (const f of F.slice(2)) { if (kind === 'loft' ? !f.deep : f.deep && rnd() < .5) continue; const fa = atan2(f.x - BAT.x, f.z - BAT.z); gap = min(gap, abs(wrap(a - fa))); }
    const s = gap * .8 - st.x * 22 + (kind === 'loft' ? aggr * 1.35 - 1.0 : 0) + rnd() * .75; if (!best || s > best.s) best = { s, dir, kind };
  }
  if (del.len === 'yorker' && rnd() < .3 - aggr * .25 || del.len === 'good' && rnd() < .16 - aggr * .16) best.kind = 'def'; const w = gauss(rnd) * [.34, .26, .18][level], [dx, dz] = best.dir; return { e, kind: best.kind, dir: best.kind === 'def' ? [0, 1] : [dx * cos(w) + dz * sin(w), dz * cos(w) - dx * sin(w)], leave: del.wide && rnd() < .85 };
}

// what a ball that beats the bat does
export function beaten(del, { free = false, rnd = Math.random, pad = true } = {}) {
  if (!free && del.stumps) return pad && del.sy < .62 && del.bounce && abs(del.bounce.x) < .24 && rnd() < .34 ? 'lbw' : 'bowled'; return del.wide ? 'wide' : 'dot';
}
// one whole ball, for the balance check
export function playBall(b, F, sw, { rnd = Math.random, catchP = .9, win = 1 } = {}) {
  const del = delivery(b); if (sw.leave) return { g: 'leave', out: null, runs: 1, wide: true }; const s = shot({ ...sw, del, rnd, win }); if (s.g === 'miss' || s.on) { const r = s.on ? 'bowled' : beaten(del, { rnd }); return { g: s.g, out: r === 'bowled' || r === 'lbw' ? r : null, runs: r === 'wide' ? 1 : 0, wide: r === 'wide' }; }
  const p = plan(flight(s.launch), F, { catchP, rnd }); return { g: s.g, kind: sw.kind, name: s.name, out: p.caught ? 'caught' : null, runs: p.runs || 0, bound: p.bound };
}
