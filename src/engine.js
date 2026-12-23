// RUNO Cricket: flick cricket on a round field. Pure rules and physics: no screen, no network.
// The ground is a circle of radius 1 with the batter's ball in the middle and ten fielder discs around it. Every ball has
// two turns: first the fielding side may flick one fielder to a new spot (or keep the field), then the batting side flicks
// the ball (pull back, aim, power). A hard hit flies for a while: if it touches a fielder while in the air it is caught
// (out); if it clears the rope in the air it is a six, along the ground a four. Otherwise the runs come from how far the
// ball ends up; a ball stopped by a fielder on the ground loses a run. Both sides bat once; the side with more runs wins.
// 2 players, or 4 in two teams (0 and 2 against 1 and 3) who take turns.
export const FR = .052, BR = .024, ROPE = 1, REACH = .085; // a fielder dives this far for a catch
const DT = 1 / 300, EVERY = 6, MAXV = 2.6, FM = 5, BM = .3, FMAXV = 1.6;
export function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r3 = v => Math.round(v * 1000) / 1000;
export const FIELD = [[0, .2], [0, -.45], [.42, -.25], [-.42, -.25], [.45, .32], [-.45, .32], [.6, -.65], [-.6, -.65], [.84, .15], [-.84, .15]]; // keeper first
export const airOf = p => .15 + Math.max(0, Math.min(1, p)) * .9;
export const teamOf = p => p % 2;
export const runsAt = d => d < .32 ? 0 : d < .52 ? 1 : d < .74 ? 2 : 3;
// a hit: the ball from the middle; fielders are heavy discs. Frames carry the ball's height for the picture.
export function hitSim(field, angle, power, keep = true) {
  const pw = Math.max(0, Math.min(1, power)), v0 = .3 + pw * (MAXV - .3), air = airOf(pw);
  const B = [...field.map(([x, y]) => ({ x, y, r: FR, m: FM, vx: 0, vy: 0 })), { x: 0, y: 0, r: BR, m: BM, vx: Math.cos(angle) * v0, vy: Math.sin(angle) * v0, ball: true }], ball = B[B.length - 1];
  const frames = [], snap = h => keep && frames.push([...B.flatMap(b => [r3(b.x), r3(b.y)]), r3(h)]);
  let landed = false, dist = 0, out = null, six = false, four = false, stopped = false, catcher = -1, step = 0, fielded = -1;
  snap(0);
  while (step++ < 300 * 8) {
    let moving = false;
    for (const b of B) { const sp = Math.hypot(b.vx, b.vy); if (!sp) continue; const ns = Math.max(0, sp - (b.ball ? (dist < air ? .25 : 2.4 + sp) : 2.5 + sp) * DT); b.vx *= ns / sp; b.vy *= ns / sp; if (ns < .004) { b.vx = b.vy = 0; continue; } moving = true; b.x += b.vx * DT; b.y += b.vy * DT; if (b.ball) dist += ns * DT; }
    const flying = dist < air; if (!flying && !landed) { landed = true; ball.vx *= .25; ball.vy *= .25; } // the bounce takes most of the pace off
    for (let i = 0; i < B.length; i++) { const a = B[i]; for (let j = i + 1; j < B.length; j++) { const c = B[j];
      const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy, rr = a.r + c.r, reach = rr + ((a.ball || c.ball) && flying ? REACH : 0); if (d2 >= reach * reach || !d2) continue;
      if ((a.ball || c.ball) && flying) { catcher = a.ball ? j : i; out = 'caught'; ball.vx = ball.vy = 0; break; }
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny, push = (rr - d) / 2; a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
      if (a.ball || c.ball) { if (fielded < 0) fielded = a.ball ? j : i; ball.vx = ball.vy = 0; continue; } // fielded: the fielder stops it
      if (rel <= 0) continue; const J = (1 + .3) * rel / (1 / a.m + 1 / c.m); a.vx -= J / a.m * nx; a.vy -= J / a.m * ny; c.vx += J / c.m * nx; c.vy += J / c.m * ny; moving = true; } if (out) break; }
    const h = flying ? 4 * .5 * (dist / air) * (1 - dist / air) * Math.min(1, air) : 0;
    if (out) { snap(h); break; }
    if (Math.hypot(ball.x, ball.y) > ROPE) { if (flying) six = true; else four = true; snap(h); break; }
    if (step % EVERY === 0) snap(h); if (!moving) { stopped = true; break; }
  }
  snap(0);
  const d = Math.hypot(ball.x, ball.y), runs = out ? 0 : six ? 6 : four ? 4 : Math.max(0, runsAt(d) - (fielded >= 0 ? 1 : 0));
  return { frames, out, six, four, runs, catcher, fielded, air, rest: B.slice(0, -1).map(b => [r3(b.x), r3(b.y)]), ball: [r3(ball.x), r3(ball.y)] };
}
// a fielder moved by a flick (the ball is not in play)
export function moveSim(field, k, angle, power, keep = true) {
  const v0 = .15 + Math.max(0, Math.min(1, power)) * (FMAXV - .15), B = field.map(([x, y]) => ({ x, y, r: FR, m: 1, vx: 0, vy: 0 })); B[k].vx = Math.cos(angle) * v0; B[k].vy = Math.sin(angle) * v0;
  const frames = [], snap = () => keep && frames.push([...B.flatMap(b => [r3(b.x), r3(b.y)]), 0]); snap(); let step = 0;
  while (step++ < 300 * 6) { let moving = false;
    for (const b of B) { const sp = Math.hypot(b.vx, b.vy); if (!sp) continue; const ns = Math.max(0, sp - (1.4 + sp) * DT); b.vx *= ns / sp; b.vy *= ns / sp; if (ns < .004) { b.vx = b.vy = 0; continue; } moving = true; b.x += b.vx * DT; b.y += b.vy * DT; const d = Math.hypot(b.x, b.y); if (d > ROPE - FR) { b.x *= (ROPE - FR) / d; b.y *= (ROPE - FR) / d; b.vx *= -.3; b.vy *= -.3; } if (d < .16) { b.x *= .16 / d; b.y *= .16 / d; b.vx = b.vy = 0; } }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], c = B[j], dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy, rr = a.r + c.r; if (d2 >= rr * rr || !d2) continue; const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny, push = (rr - d) / 2; a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push; if (rel > 0) { const J = 1.5 * rel / 2; a.vx -= J * nx; a.vy -= J * ny; c.vx += J * nx; c.vy += J * ny; } }
    if (step % EVERY === 0) snap(); if (!moving) break; }
  snap(); return { frames, rest: B.map(b => [r3(b.x), r3(b.y)]) };
}
export class Game {
  constructor({ n = 2, rnd = Math.random, rules = 'classic' } = {}) {
    n = n === 4 ? 4 : 2; const quick = rules === 'quick';
    Object.assign(this, { n, rnd, rules, balls: quick ? 6 : 12, wkts: quick ? 2 : 3, round: 1, over: false, winner: -1, winners: [], gained: 0, prize: 0, phase: 'field', last: null,
      inns: 0, score: [0, 0], out: [0, 0], faced: [0, 0], log: [[], []], target: 0 });
    this.batFirst = Math.floor(rnd() * 2); this.field = FIELD.map(p => p.slice()); this.k = [0, 0]; this.turn = this.fielder();
  }
  get bat() { return this.inns === 0 ? this.batFirst : 1 - this.batFirst; }
  member(t) { const list = [...Array(this.n).keys()].filter(q => teamOf(q) === t); return list[this.k[t] % list.length]; }
  fielder() { return this.member(1 - this.bat); }
  batter() { return this.member(this.bat); }
  act(p, a) {
    if (this.over || p !== this.turn || !a) return false;
    if (this.phase === 'field') {
      if (a.t === 'ready') { this.phase = 'bat'; this.turn = this.batter(); this.k[1 - this.bat]++; this.last = { p, t: 'ready' }; return { t: 'ready' }; }
      if (a.t !== 'move' || ![a.i, a.a, a.p].every(Number.isFinite)) return false; const i = a.i | 0; if (i < 1 || i >= FIELD.length) return false; // the keeper stays
      const sim = moveSim(this.field, i, a.a, a.p); this.field = sim.rest; this.phase = 'bat'; this.turn = this.batter(); this.k[1 - this.bat]++;
      const res = { t: 'move', i, frames: sim.frames }; this.last = { p, ...res, frames: undefined }; return res;
    }
    if (a.t !== 'hit' || ![a.a, a.p].every(Number.isFinite)) return false;
    const sim = hitSim(this.field, a.a, a.p), t = this.bat, res = { t: 'hit', frames: sim.frames, out: sim.out, six: sim.six, four: sim.four, runs: sim.runs, catcher: sim.catcher, fielded: sim.fielded, ball: sim.ball };
    this.field = sim.rest.map(([x, y], k) => k === 0 ? [0, .2] : [x, y]); // the keeper walks back behind the stumps
    this.faced[t]++; this.score[t] += sim.runs; if (sim.out) this.out[t]++; this.log[t].push(sim.out ? 'W' : sim.runs); this.k[t]++;
    if (this.inns === 1 && this.score[t] > this.score[1 - t]) { this.finish(t); res.end = true; }
    else if (this.faced[t] >= this.balls || this.out[t] >= this.wkts) {
      if (this.inns === 0) { this.inns = 1; this.target = this.score[t] + 1; this.field = FIELD.map(q => q.slice()); res.innsEnd = true; }
      else { const a0 = this.score[0], a1 = this.score[1]; this.finish(a0 === a1 ? -1 : a0 > a1 ? 0 : 1); res.end = true; }
    }
    if (!this.over) { this.phase = 'field'; this.turn = this.fielder(); if (this.faced[0] + this.faced[1] > 0 && (this.faced[0] + this.faced[1]) % 6 === 0) this.round++; }
    this.last = { p, ...res, frames: undefined }; return res;
  }
  finish(t) { this.phase = 'over'; this.over = true; this.winners = t < 0 ? [...Array(this.n).keys()] : [...Array(this.n).keys()].filter(q => teamOf(q) === t); this.winner = this.winners[0]; this.turn = this.winner; this.tie = t < 0; this.gained = 30 + Math.round((t < 0 ? this.score[0] : this.score[t]) / 2); this.prize = this.gained; }
  snapshot() { const { rnd, ...s } = this; return JSON.parse(JSON.stringify(s)); }
  static fromSnapshot(s, rnd = Math.random) { const g = Object.create(Game.prototype); Object.assign(g, JSON.parse(JSON.stringify(s)), { rnd }); return g; }
}
export const viewFor = g => g.snapshot();
export const adopt = s => Game.fromSnapshot(s);
export function legal(g, p) { if (g.over || p !== g.turn) return []; if (g.phase === 'field') return [{ t: 'ready' }, { t: 'move', i: 3, a: 1, p: .4 }, { t: 'move', i: 5, a: -2, p: .3 }]; const out = []; for (let k = 0; k < 8; k++) out.push({ t: 'hit', a: k * Math.PI / 4 + .2, p: .5 + (k % 3) * .2 }); return out; }
// the bot: as batter it tries many shots and keeps the best (with a little error); as fielder it moves the fielder
// nearest to the batter's best gap into that line, or keeps the field
const ANG = 40;
function bestHits(field, rnd, n = 6) { const list = []; for (let k = 0; k < ANG; k++) { const a = k / ANG * Math.PI * 2; for (const p of [.35, .55, .75, .92]) { const s = hitSim(field, a, p, false); list.push({ a, p, v: s.out ? -14 : s.runs + (s.runs === 0 ? -.3 : 0) + rnd() * .3 }); } } return list.sort((x, y) => y.v - x.v).slice(0, n); }
export function think(g, rnd = Math.random) {
  if (g.over) return null;
  if (g.phase === 'bat') { const top = bestHits(g.field, rnd, 5), pick = top[Math.floor(rnd() * Math.min(3, top.length))]; return { t: 'hit', a: r3(pick.a + (rnd() - .5) * .2), p: r3(Math.max(.2, Math.min(1, pick.p + (rnd() - .5) * .08))) }; }
  if (rnd() < .25) return { t: 'ready' };
  const gap = bestHits(g.field, rnd, 1)[0]; if (!gap || gap.v < 2) return { t: 'ready' };
  const tx = Math.cos(gap.a) * .62, ty = Math.sin(gap.a) * .62; let best = 1, bd = Infinity; for (let i = 1; i < g.field.length; i++) { const d = Math.hypot(g.field[i][0] - tx, g.field[i][1] - ty); if (d < bd) { bd = d; best = i; } }
  const [fx, fy] = g.field[best], a = Math.atan2(ty - fy, tx - fx); let bp = .4, be = Infinity; for (const p of [.15, .25, .35, .45, .55, .7, .85, 1]) { const s = moveSim(g.field, best, a, p, false).rest[best], e = Math.hypot(s[0] - tx, s[1] - ty); if (e < be) { be = e; bp = p; } }
  return { t: 'move', i: best, a: r3(a), p: bp };
}
export function applyMove(g, p, a) { if (!a || !['ready', 'move', 'hit'].includes(a.t)) return false; return g.act(p, a); }
export function sanitize(m) { const t = m?.t; if (t === 'ready') return { t }; if (t === 'move') { const i = m.i | 0, a = +m.a, p = +m.p; return Number.isFinite(a) && Number.isFinite(p) && i >= 1 && i < FIELD.length ? { t, i, a: Math.max(-7, Math.min(7, a)), p: Math.max(0, Math.min(1, p)) } : null; } if (t === 'hit') { const a = +m.a, p = +m.p; return Number.isFinite(a) && Number.isFinite(p) ? { t, a: Math.max(-7, Math.min(7, a)), p: Math.max(0, Math.min(1, p)) } : null; } return null; }
export function waitFor(g, a, res) { if (a.t === 'deal') return 1500; if (a.t === 'ready') return 400; return 500 + (res?.frames?.length || 0) * 20 + (res?.out || res?.runs >= 4 ? 1300 : 300) + (res?.innsEnd ? 1500 : 0); }
export const GAME = { id: 'cricket', min: 2, max: 4, modes: [2, 4], mode: 2 };
export const VARIANTS = ['classic', 'quick'];
export const create = ({ n, rnd, rules }) => new Game({ n, rnd, rules });
