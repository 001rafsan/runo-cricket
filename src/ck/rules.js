// The laws of the match: overs, runs, extras, wickets, innings. Pure numbers, so that every rule can be tested without a picture.
export const HOW = { bowled: 'বোল্ড', caught: 'ক্যাচ', behind: 'কট বিহাইন্ড', lbw: 'এলবিডব্লিউ', runout: 'রান আউট', stumped: 'স্টাম্পড', retired: 'আউট' };
const side = t => ({ team: t, runs: 0, wk: 0, balls: 0, ex: { wd: 0, nb: 0, b: 0, lb: 0 }, bat: t.men.map(m => ({ m, r: 0, b: 0, f: 0, s: 0, how: null, in: false })), bowl: t.men.map(() => null), log: [], fall: [], part: { r: 0, b: 0 }, wheel: [], perOver: [], order: 0, on: [0, 1], strike: 0, last: -1, bowler: -1 });

export class Match {
  // first = the side that bats first; overs = overs a side; wickets = wickets that end an innings
  constructor({ teams, first = 0, overs = 5, wickets = 10, target = 0 }) { this.teams = teams; this.first = first; this.overs = overs; this.wickets = wickets; this.quota = Math.max(1, Math.ceil(overs / 5)); this.inn = []; this.done = null; this.super = 0; this.free = false; this.open(first); this.fixed = target; }
  open(bat) { const s = side(this.teams[bat]); s.idx = bat; s.against = side(this.teams[1 - bat]); s.against.idx = 1 - bat; s.bat[0].in = s.bat[1].in = true; s.next = 2; this.inn.push(s); this.free = false; return s; }
  get now() { return this.inn[this.inn.length - 1]; }
  get n() { return this.inn.length; }
  get target() { return this.fixed || (this.n % 2 === 0 ? this.inn[this.n - 2].runs + 1 : 0); }
  get batting() { return this.now.idx; }
  get striker() { return this.now.on[this.now.strike]; }
  get other() { return this.now.on[1 - this.now.strike]; }
  get left() { return this.cap * 6 - this.now.balls; }
  get cap() { return this.super ? 1 : this.overs; }
  get need() { return this.target ? Math.max(0, this.target - this.now.runs) : 0; }
  get power() { return this.now.balls < Math.max(1, Math.round(this.cap * .3)) * 6; }
  over(s = this.now) { return `${Math.floor(s.balls / 6)}.${s.balls % 6}`; }
  rate(s = this.now) { return s.balls ? s.runs / s.balls * 6 : 0; }
  // who may bowl the next over
  bowlers() { const s = this.now, c = s.bowl; return s.against.team.men.map((m, i) => ({ m, i, o: c[i]?.b || 0 })).filter(q => q.m.bowl && q.i !== s.last && q.o < this.quota * 6); }
  bowler(i) { const s = this.now; s.bowler = i; s.bowl[i] ??= { m: s.against.team.men[i], b: 0, r: 0, w: 0, dots: 0, wd: 0, nb: 0 }; s.cur = { by: i, r: 0, w: 0, balls: [] }; }
  // One ball's result: { bat: runs off the bat, ran: byes or leg-byes run, kind: '' | 'wd' | 'nb' | 'b' | 'lb', four, six, out: { how, who: 'striker' | 'other', by }, cross, az, dist }
  ball(e) {
    const s = this.now, i = this.striker, B = s.bat[i], W = s.bowl[s.bowler], k = e.kind || '', bat = e.bat || 0, ran = e.ran || 0, legal = k !== 'wd' && k !== 'nb', free = this.free; let add = bat + ran, out = e.out; if (free && out && out.how !== 'runout') out = null; if (k === 'nb' && out && !['runout'].includes(out.how)) out = null; if (k === 'wd' && out && !['runout', 'stumped'].includes(out.how)) out = null;
    if (!legal) add++; s.runs += add; s.part.r += add; if (k === 'wd') { s.ex.wd += 1 + ran; W.wd++; } else if (k === 'nb') { s.ex.nb += 1; s.ex.b += ran; W.nb++; } else if (k) s.ex[k] += ran;
    if (k !== 'wd') { B.b++; B.r += bat; if (e.four) B.f++; if (e.six) B.s++; } W.r += bat + (legal ? 0 : 1) + (k === 'wd' ? ran : 0); if (legal) { s.balls++; W.b++; s.part.b++; if (!add) W.dots++; }
    if (bat || out) s.wheel.push({ i, az: e.az || 0, d: e.dist || 0, r: bat, out: !!out }); if (this.free = k === 'nb' || (free && k === 'wd')) { /* the next ball is a free hit */ }
    const mark = out ? 'W' : k === 'wd' ? (ran ? `${ran + 1}wd` : 'wd') : k === 'nb' ? (bat + ran ? `${bat + ran}nb` : 'nb') : k ? `${ran}${k}` : `${bat}`; s.cur.balls.push(mark); s.cur.r += add; let swap = (bat + ran) % 2 === 1 && !e.four && !e.six; if (e.short) swap = !swap;
    let fell = null; if (swap) s.strike = 1 - s.strike;
    if (out) { const w = out.how === 'runout' && out.who === 'other' ? s.on.find(q => q !== i) : i, slot = s.on.indexOf(w), Q = s.bat[w]; Q.how = { ...out, bowler: s.bowler }; s.wk++; s.cur.w++; if (out.how !== 'runout') W.w++; s.fall.push({ r: s.runs, w: s.wk, b: s.balls, i: w }); fell = { i: w, r: Q.r, b: Q.b, part: { ...s.part } }; s.part = { r: 0, b: 0 }; if (s.next < s.bat.length && s.wk < this.wk) { s.on[slot] = s.next; s.bat[s.next].in = true; if (out.how === 'caught' || out.how === 'behind') s.strike = slot; s.next++; } else s.on[slot] = -1; }
    s.log.push({ o: s.balls, m: mark, r: add, by: s.bowler, i, out: out ? out.how : null, tm: e.tm, shot: e.shot, kmh: e.kmh, len: e.len, line: e.line });
    let over = false, end = false; if (legal && s.balls % 6 === 0) { over = true; s.perOver.push({ r: s.cur.r, w: s.cur.w }); s.last = s.bowler; s.strike = 1 - s.strike; if (!s.cur.r) W.m = (W.m || 0) + 1; }
    if (s.wk >= this.wk || s.balls >= this.cap * 6 || (this.target && s.runs >= this.target)) { end = true; if (!over && s.cur) s.perOver.push({ r: s.cur.r, w: s.cur.w }); if (this.target) this.finish(); }
    return { add, legal, mark, over, end, fell, out: out ? out.how : null, free: this.free };
  }
  get wk() { return this.super ? 2 : this.wickets; }
  // what follows an innings: 'next' (the chase), 'super' (scores level) or 'over'
  finish() { const s = this.now, a = this.fixed ? this.fixed - 1 : this.inn[this.n - 2].runs; if (s.runs === a && !this.fixed) { this.tie = true; this.done = null; return; } const chase = s.runs > a, w = chase ? s.idx : 1 - s.idx; this.done = { win: w, by: chase ? { wk: this.wk - s.wk, balls: this.cap * 6 - s.balls } : { runs: a - s.runs } }; }
  chase() { return this.open(1 - this.now.idx); }
  superOver() { this.tie = false; this.super++; return this.open(this.now.idx); }
  // the best of the match, by a plain sum
  best() { const pt = new Map(), add = (m, t, v) => { const k = m.n + t; const o = pt.get(k) || { m, t, v: 0, r: 0, b: 0, w: 0, c: 0 }; pt.set(k, o); o.v += v; return o; }; for (const s of this.inn) { s.bat.forEach(q => { if (q.b) { const o = add(q.m, s.idx, q.r * 1.1 + q.f + q.s * 2 + (q.b > 5 ? (q.r / q.b - 1.2) * 8 : 0)); o.r += q.r; o.b += q.b; } }); s.bowl.forEach(q => { if (q?.b) { const o = add(q.m, 1 - s.idx, q.w * 20 + q.dots * 1.5 + (q.b >= 6 ? (9 - q.r / q.b * 6) * 2.5 : 0)); o.w += q.w; o.c += q.r; } }); } return [...pt.values()].map(o => ({ ...o, v: o.v + (this.done?.win === o.t ? 12 : 0) })).sort((a, b) => b.v - a.v)[0]; }
  save() { return JSON.stringify({ first: this.first, overs: this.overs, wickets: this.wickets, fixed: this.fixed, inn: this.inn, super: this.super, free: this.free, tie: this.tie }); }
  static load(txt, teams) { const o = JSON.parse(txt), m = new Match({ teams, first: o.first, overs: o.overs, wickets: o.wickets, target: o.fixed }); m.inn = o.inn; m.super = o.super; m.free = o.free; m.tie = o.tie; for (const s of m.inn) { s.team = teams[s.idx]; s.against.team = teams[1 - s.idx]; s.bat.forEach((q, i) => q.m = s.team.men[i]); s.bowl.forEach((q, i) => { if (q) q.m = s.against.team.men[i]; }); } return m; }
}
