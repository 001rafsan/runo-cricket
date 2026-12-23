// RUNO Cricket: bowler against batter with secret choices and one die, on a cricket ground. Pure rules: no screen, no network.
// The bowler picks a yorker, bouncer, good length or slower ball in secret; the batter answers with a defence, drive, pull
// or lofted shot. One die decides: dot, runs, four, six, a wide, or out. Each side bats once for a few overs or until its
// wickets are gone; the second side chases the target. 2 players, or 4 in two teams (0 and 2 against 1 and 3).
export function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const BALLS = { yorker: 'ইয়র্কার', bouncer: 'বাউন্সার', good: 'গুড লেংথ', slower: 'স্লোয়ার' };
export const SHOTS = { defend: 'ডিফেন্স', drive: 'ড্রাইভ', pull: 'পুল', loft: 'লফটেড শট' };
// outcome by die (index 1..6): a number of runs, W out, X wide (one run, ball bowled again)
const T = {
  defend: { yorker: [0, 0, 0, 0, 1, 1], bouncer: [0, 0, 0, 1, 1, 'X'], good: [0, 0, 0, 1, 1, 2], slower: [0, 0, 1, 1, 1, 2] },
  drive: { yorker: ['W', 0, 1, 1, 2, 4], bouncer: ['W', 'W', 0, 1, 2, 'X'], good: [0, 1, 1, 2, 4, 4], slower: ['W', 0, 1, 2, 4, 4] },
  pull: { yorker: ['W', 'W', 0, 1, 1, 2], bouncer: ['W', 1, 2, 4, 4, 6], good: ['W', 0, 1, 2, 4, 6], slower: ['W', 0, 1, 1, 4, 4] },
  loft: { yorker: ['W', 'W', 'W', 1, 4, 6], bouncer: ['W', 'W', 1, 4, 6, 6], good: ['W', 0, 2, 4, 6, 6], slower: ['W', 'W', 0, 1, 4, 6] },
};
export const RULES = { classic: { overs: 4, wkts: 4 }, quick: { overs: 2, wkts: 2 } };

export class Game {
  constructor({ n = 2, rnd = Math.random, rules = 'classic' } = {}) {
    n = n === 4 ? 4 : 2; const R = RULES[rules] || RULES.classic;
    Object.assign(this, { n, rnd, rules, overs: R.overs, maxW: R.wkts, inns: 0, round: 1, over: false, winner: -1, winners: [], gained: 0, prize: 0, phase: 'bowl',
      runs: [0, 0], wkts: [0, 0], balls: [0, 0], fours: [0, 0], sixes: [0, 0], target: 0, pending: null, next: [[0, 0], [0, 0]], die: 0, last: null, strike: 0, thisOver: [] });
    this.batFirst = Math.floor(rnd() * 2); this.turn = this.bowler();
  }
  bat() { return this.inns === 0 ? this.batFirst : 1 - this.batFirst; }
  members(t) { return [...Array(this.n).keys()].filter(p => p % 2 === t); }
  pick(t, role) { const m = this.members(t); return m[this.next[t][role] % m.length]; }
  bowler() { return this.pick(1 - this.bat(), 1); }
  batter() { return this.pick(this.bat(), 0); }
  overText(t = this.bat()) { const b = this.balls[t]; return `${Math.floor(b / 6)}.${b % 6}`; }
  moves() { if (this.over) return []; return this.phase === 'bowl' ? Object.keys(BALLS).map(k => ({ t: 'bowl', k })) : Object.keys(SHOTS).map(k => ({ t: 'bat', k })); }
  act(p, a) {
    if (this.over || p !== this.turn || !a) return false;
    if (a.t === 'bowl' && this.phase === 'bowl' && BALLS[a.k]) { this.pending = { k: a.k, p }; this.phase = 'bat'; this.turn = this.batter(); this.last = { p, t: 'bowl' }; return { t: 'bowl', k: a.k }; }
    if (a.t !== 'bat' || this.phase !== 'bat' || !SHOTS[a.k]) return false;
    const ball = this.pending.k, d = 1 + Math.floor(this.rnd() * 6), r = T[a.k][ball][d - 1], t = this.bat(); this.die = d;
    const res = { t: 'bat', k: a.k, ball, by: this.pending.p, die: d, r, team: t }; this.pending = null;
    if (r === 'X') { this.runs[t]++; res.wide = true; this.thisOver.push('wd'); }
    else { this.balls[t]++;
      if (r === 'W') { this.wkts[t]++; res.out = true; this.next[t][0]++; this.thisOver.push('W'); }
      else { this.runs[t] += r; res.runs = r; if (r === 4) this.fours[t]++; if (r === 6) this.sixes[t]++; if (r % 2) this.strike = 1 - this.strike; this.thisOver.push(r); } }
    this.last = { p, ...res };
    if (this.inns === 1 && this.runs[t] >= this.target) { this.finish(); res.end = true; return res; }
    const allOut = this.wkts[t] >= this.maxW, done = this.balls[t] >= this.overs * 6;
    if (!res.wide && this.balls[t] % 6 === 0 && !allOut && !done) { res.overEnd = true; this.next[1 - t][1]++; this.strike = 1 - this.strike; this.thisOver = []; this.round++; }
    if (allOut || done) {
      if (this.inns === 0) { this.inns = 1; this.target = this.runs[t] + 1; res.innsEnd = true; this.strike = 0; this.thisOver = []; this.round++; }
      else { this.finish(); res.end = true; return res; }
    }
    this.phase = 'bowl'; this.turn = this.bowler(); return res;
  }
  finish() { this.phase = 'over'; this.over = true; const [a, b] = this.runs; this.winners = a === b ? [...Array(this.n).keys()] : this.members(a > b ? 0 : 1); this.winner = this.winners[0]; this.turn = this.winner; this.gained = 30 + Math.max(a, b) * 2; this.prize = this.gained; }
  snapshot() { const { rnd, ...s } = this; return JSON.parse(JSON.stringify(s)); }
  static fromSnapshot(s, rnd = Math.random) { const g = Object.create(Game.prototype); Object.assign(g, JSON.parse(JSON.stringify(s)), { rnd }); return g; }
}
// the delivery stays secret from the batting side until the shot
export function viewFor(g, me) { const s = g.snapshot(); if (s.pending && me % 2 !== s.pending.p % 2) s.pending = { k: null, p: s.pending.p }; return s; }
export const publicMove = (g, a) => a && a.t === 'bowl' ? { t: 'bowl' } : a;
export const publicResult = (g, x, me, p) => x && x.t === 'bowl' && me % 2 !== p % 2 ? { ...x, k: null } : x;
export const adopt = s => Game.fromSnapshot(s);
export function legal(g, p) { return g.over || p !== g.turn ? [] : g.moves(); }
// bots: bowlers mix their deliveries; batters attack when the chase needs it and defend when wickets are short
export function think(g, rnd = Math.random) {
  if (g.over) return null; const r = rnd();
  if (g.phase === 'bowl') return { t: 'bowl', k: r < .3 ? 'yorker' : r < .55 ? 'good' : r < .78 ? 'slower' : 'bouncer' };
  const t = g.bat(), left = g.overs * 6 - g.balls[t], wl = g.maxW - g.wkts[t];
  let att = .5; if (g.inns === 1) { const need = g.target - g.runs[t], rate = need / Math.max(1, left); att = rate > 2 ? .85 : rate > 1.4 ? .65 : rate < .8 ? .3 : .5; } else att = left <= 6 ? .75 : .5;
  if (wl === 1) att -= .2;
  if (r > att) return { t: 'bat', k: rnd() < .55 ? 'defend' : 'drive' };
  return { t: 'bat', k: rnd() < .4 ? 'pull' : rnd() < .5 ? 'loft' : 'drive' };
}
export function applyMove(g, p, a) { if (!a || (a.t !== 'bowl' && a.t !== 'bat')) return false; return g.act(p, a); }
export function sanitize(m) { const t = String(m?.t || ''), k = String(m?.k || ''); if (t === 'bowl' && BALLS[k]) return { t, k }; if (t === 'bat' && SHOTS[k]) return { t, k }; return null; }
export function waitFor(g, a, res) { if (a.t === 'deal') return 1500; if (a.t === 'bowl') return 500; return 1700 + (res?.runs >= 4 ? 600 : 0) + (res?.innsEnd ? 1500 : 0); }
export const GAME = { id: 'cricket', min: 2, max: 4, modes: [2, 4], mode: 2 };
export const VARIANTS = ['classic', 'quick'];
export const create = ({ n, rnd, rules }) => new Game({ n, rnd, rules });
