// Opens the ground. The stadium is built behind the menu while the player still looks at it, and two sides play on by
// themselves; one click, and the player's own match begins. A film of the ground stands in until it is ready.
import { WORLDS } from './meta.js';
const KEY = { 2: 'day', 3: 'dusk', 4: 'night' }, menu = import.meta.glob('./menu/*', { query: '?url', import: 'default', eager: true }), pic = f => menu['./menu/' + f];
export const modes = WORLDS.map(w => w.n); // the menu's three choices are levels: easy, middle, hard
export const show = { home: 'মাঠ', label: 'স্তর:', level: 'ম্যাচ', list: Object.fromEntries(WORLDS.map(({ n, ride: name }) => [n, { name, img: pic(KEY[n] + '.webp'), film: pic(KEY[n] + '.mp4') }])), cars: [] };
let code = null; const load = () => code ??= import('./match.js').catch(e => { code = null; throw e; });
export const early = () => { load().then(m => m.warm()).catch(() => {}); };
const small = matchMedia('(hover: none), (pointer: coarse)').matches && (navigator.deviceMemory || 4) < 6 || navigator.deviceMemory < 4;
let slot = null, inside = false, window_ = null; const wake = () => { if (inside || !window_?.on || document.body.classList.contains('login-on')) return; if (slot?.game?.attract(true, slot.o)) window_.awake(true); }, rest = () => { if (!inside) slot?.game?.attract(false); };
function drop() { const s = slot; slot = null; if (s) { s.live = false; s.game?.stop(); s.game = null; } }
function build(o) { // one ground for all three levels: the hour, the other side and their skill change on it
  if (o.show && !window_) { window_ = o.show; window_.hook = v => v ? wake() : rest(); } if (slot) { slot.o = o; return slot; } const s = slot = { o, live: true, on: null, v: 0, game: null };
  s.job = load().then(m => s.live ? m.game(o, { park: true, alive: () => s.live, progress: v => { s.v = v * .8; s.on?.(s.v); } }) : null).then(g => { if (!s.live) { g?.stop(); return null; } s.game = g; setTimeout(wake, 30); return g; }); s.job.catch(() => { if (slot === s) slot = null; }); return s;
}
if (import.meta.env.DEV) globalThis.slot_ = () => slot;
export const preload = (m, o) => { if (inside) return; if (small || !o) load().then(q => q.warm()).catch(() => {}); else if (build(o).game) wake(); };
export function open(o) { const s = build(o); inside = true; if (s.game) { s.in = true; s.game.enter(o); } }
export function start(o) {
  let live = true; const s = build(o), S = o.show; inside = true; const go = g => { if (!live || !g) return; if (!s.in) { s.in = true; g.enter(o); } g.begin(); S?.leave(); };
  if (s.game) go(s.game); else { s.on = v => { if (live) S?.wait(v); }; S?.wait(Math.max(.02, s.v)); s.job.then(go).catch(e => { console.error(e); if (live) { o.note?.('স্টেডিয়াম খোলা গেল না। পাতাটা আবার খুলে দেখো।'); setTimeout(() => { if (live) o.back(); }, 1800); } }); }
  return { stop() { live = inside = false; s.on = null; s.in = false; if (s.game && !small) s.game.leave(); else { drop(); if (!small) setTimeout(() => { if (!inside && !slot) build(o); }, 900); } } };
}
