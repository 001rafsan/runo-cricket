// What RUNO Cricket shows: the score, overs, target and this over's balls, and the delivery or shot buttons
import { BALLS, SHOTS } from './engine.js';
import { TEAM } from './board.js';
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]), TN = ['লাল দল', 'নীল দল'];
const ov = x => x === 'W' ? 'W' : x === 'wd' ? 'wd' : bn(x);
export default {
  tapRolls: false,
  badge: (G, p) => `${bn(G.runs[p % 2])}/${bn(G.wkts[p % 2])}`,
  made: (G, p) => G.bat() === p % 2 && !G.over,
  color: (G, p) => TEAM[p % 2],
  status(G, p, me, on) { if (G.over) return TN[p % 2]; if (on) return G.phase === 'bowl' ? 'বল বাছছে' : 'ব্যাট হাতে'; return G.bat() === p % 2 ? 'ব্যাটিং' : 'ফিল্ডিং'; },
  score(G, name, me) {
    const t = me % 2, b = G.bat();
    let h = `<b>${TN[0]} ${bn(G.runs[0])}/${bn(G.wkts[0])} · ${TN[1]} ${bn(G.runs[1])}/${bn(G.wkts[1])}</b><br>${TN[b]} ব্যাট করছে · ওভার ${bn(G.overText())}/${bn(G.overs)} · উইকেট বাকি ${bn(G.maxW - G.wkts[b])}`;
    if (G.inns === 1) { const left = G.overs * 6 - G.balls[b]; h += `<br>লক্ষ্য ${bn(G.target)}: ${bn(Math.max(0, G.target - G.runs[b]))} রান দরকার ${bn(left)} বলে`; }
    if (G.thisOver.length) h += `<br>এই ওভার: ${G.thisOver.map(ov).join(' ')}`;
    h += `<br>তুমি: ${TN[t]} (${b === t ? 'ব্যাটিং' : 'ফিল্ডিং'})`;
    if (!G.over && G.turn === me) h += G.phase === 'bowl' ? ' · গোপনে বল বাছো' : ' · বল আসছে: কোন শট?';
    return h;
  },
  buttons(G, me) {
    if (G.over || G.turn !== me) return [];
    if (G.phase === 'bowl') { const tip = { yorker: 'পায়ের কাছে', bouncer: 'মাথার উঁচুতে', good: 'নিরাপদ', slower: 'ধোঁকা' }; return Object.entries(BALLS).map(([k, n], i) => ({ html: `${n}<small>${tip[k]}</small>`, a: { t: 'bowl', k }, cls: ['red', 'blue', 'green', 'alt'][i] })); }
    const tip = { defend: 'উইকেট বাঁচাও', drive: 'মাটিতে রান', pull: 'বাউন্সারে ভালো', loft: 'ছক্কার চেষ্টা' };
    return Object.entries(SHOTS).map(([k, n], i) => ({ html: `${n}<small>${tip[k]}</small>`, a: { t: 'bat', k }, cls: ['alt', 'green', 'blue', 'red'][i] }));
  },
  botWait: () => 650,
  why: () => 'এখন তোমার পালা নয়',
  async show(ctx, p, a, res) {
    const { sfx } = ctx; if (!res) return;
    if (res.t === 'bowl') { sfx.whoosh(); return; }
    const ball = BALLS[res.ball];
    if (res.wide) { sfx.tick(); ctx.say(res.by, `${ball}: ওয়াইড!`, 'cry'); }
    else if (res.out) { sfx.no(); ctx.burst('আউট!', '#ff5a6e'); ctx.say(p, `${ball}-এ আউট হয়ে গেলাম`, 'cry'); ctx.act(res.by, 'joy', 1.5); }
    else if (res.runs === 6) { sfx.win(); ctx.burst('ছক্কা!', '#ffe14a'); ctx.act(p, 'joy', 2); }
    else if (res.runs === 4) { sfx.hit(4); ctx.burst('চার!', '#fff'); }
    else if (res.runs > 0) { sfx.hit(res.runs); ctx.say(p, `${bn(res.runs)} রান`, 'joy'); }
    else ctx.say(res.by, `${ball}: ডট বল`, '');
    if (res.overEnd) { await ctx.sleep(400); ctx.toast('ওভার শেষ: নতুন বোলার'); }
    if (res.innsEnd) { await ctx.sleep(500); ctx.toast(`ইনিংস শেষ! লক্ষ্য ${bn(ctx.G.target)} রান`); }
    await ctx.sleep(120);
  },
  end(G) { const tie = G.runs[0] === G.runs[1], rows = [...Array(G.n).keys()].sort((a, b) => G.runs[b % 2] - G.runs[a % 2]).map(p => [p, `${bn(G.runs[p % 2])}/${bn(G.wkts[p % 2])}`, `${TN[p % 2]} · চার ${bn(G.fours[p % 2])} · ছক্কা ${bn(G.sixes[p % 2])} · ${bn(G.overText(p % 2))} ওভার`]); return { title: tie ? 'টাই!' : null, rows, goal: tie ? 'দুই দলের রান সমান' : 'বেশি রান যার, জয় তার' }; },
};
