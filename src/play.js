// What RUNO Cricket shows: both scores, the chase, balls and wickets left, whose turn (field or bat) and what to do
import { teamOf } from './engine.js';
import { TEAM } from './board.js';
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]), TN = ['লাল', 'নীল'];
const ovs = (b) => `${bn(Math.floor(b / 6))}.${bn(b % 6)}`;
export default {
  tapRolls: false,
  badge: (G, p) => bn(G.score[teamOf(p)]),
  made: (G, p) => G.bat === teamOf(p),
  color: (G, p) => TEAM[teamOf(p)],
  status(G, p, me, on) { if (on && !G.over) return G.phase === 'bat' ? 'ব্যাট করছে' : 'ফিল্ড সাজাচ্ছে'; return `${TN[teamOf(p)]} · ${bn(G.score[teamOf(p)])}/${bn(G.out[teamOf(p)])}`; },
  score(G, name, me) {
    const t = teamOf(me), b = G.bat; let h = `<b>${TN[b]} ব্যাটিং: ${bn(G.score[b])}/${bn(G.out[b])}</b> (${ovs(G.faced[b])} ওভার) · তুমি ${TN[t]} দল`;
    h += G.inns === 1 ? `<br>জিততে দরকার ${bn(Math.max(0, G.target - G.score[b]))} রান, ${bn(G.balls - G.faced[b])} বলে` : `<br>${bn(G.balls - G.faced[b])} বল আর ${bn(G.wkts - G.out[b])} উইকেট বাকি`;
    const last = G.log[b].slice(-6).map(x => x === 'W' ? 'W' : bn(x)).join(' '); if (last) h += ` · শেষ বল: ${last}`;
    if (!G.over && G.turn === me) h += G.phase === 'bat' ? '<br>বলের কাছে চেপে পেছনে টানো, ছেড়ে দিলেই শট। জোরে মারলে বল উড়বে: ফিল্ডারে লাগলে ক্যাচ!' : '<br>একজন ফিল্ডারকে টেনে ফাঁকা জায়গায় পাঠাও, বা "ফিল্ড ঠিক আছে"';
    return h;
  },
  buttons(G, me) { if (G.over || G.turn !== me || G.phase !== 'field') return []; return [{ label: 'ফিল্ড ঠিক আছে', a: { t: 'ready' }, cls: 'green' }]; },
  key(G, me, k) { return (k === 'enter' || k === ' ') && G.turn === me && G.phase === 'field' && !G.over ? { t: 'ready' } : null; },
  botWait: () => 700,
  why: () => 'এখন তোমার পালা নয়',
  async show(ctx, p, a, res) {
    const { sfx } = ctx; if (!res) return;
    if (res.t === 'move') { sfx.tick(); return; } if (res.t !== 'hit') return;
    if (res.out) { sfx.boom(); ctx.burst('ক্যাচ আউট!', '#ff5a6e'); ctx.say(p, 'ধরা পড়ে গেলাম!', 'cry'); }
    else if (res.six) { sfx.special(); ctx.burst('ছক্কা!', TEAM[teamOf(p)]); ctx.say(p, 'ছয় রান!', 'joy'); ctx.act(p, 'joy', 1.2); }
    else if (res.four) { sfx.special(); ctx.burst('চার!', TEAM[teamOf(p)]); ctx.say(p, 'চার রান!', 'joy'); }
    else { sfx.tick(); ctx.say(p, res.runs ? `${bn(res.runs)} রান` : 'ডট বল', res.runs >= 2 ? 'joy' : ''); }
    if (res.innsEnd) { await ctx.sleep(500); ctx.toast(`ইনিংস শেষ! লক্ষ্য ${bn(ctx.G?.target ?? 0)} রান`); }
    await ctx.sleep(150);
  },
  end(G) { const rows = [...Array(G.n).keys()].sort((a, b) => (G.winners.includes(b) ? 1 : 0) - (G.winners.includes(a) ? 1 : 0)).map(p => [p, G.tie ? 'টাই' : G.winners.includes(p) ? 'জয়ী' : 'হার', `${TN[teamOf(p)]} দল · ${bn(G.score[teamOf(p)])}/${bn(G.out[teamOf(p)])}`]); return { rows, goal: 'বেশি রান করো, ক্যাচ দিও না' }; },
};
