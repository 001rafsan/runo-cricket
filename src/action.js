// The door to the stadium match: the menu only carries this small file; the stadium itself arrives when it is needed.
import { cover } from './cover.js';
export const modes = [2, 3, 4]; // the menu's three choices are levels: easy, middle, hard
let mod = null; const load = () => (mod ??= import('./match.js').catch(e => { mod = null; throw e; }));
// The big files come down quietly while the loader is still counting; they wait in the browser's cache until preload unpacks them.
const files = Object.values(import.meta.glob('./real/*', { query: '?url', import: 'default', eager: true }));
export const early = () => { for (const u of files) fetch(u, { priority: 'low' }).then(r => r.blob()).catch(() => {}); };
export const preload = () => load().then(m => m.warm()).catch(() => {});
export function start(o) {
  let live = true, game = null; const c = cover('RUNO CRICKET', 'স্টেডিয়ামের আলো জ্বলছে…');
  load().then(m => m.match(o, { progress: v => c.set(v), alive: () => live, ready: () => c.done() })).then(g => { if (live) game = g; else g?.stop(); }).catch(e => { console.error(e); if (live) { c.say('স্টেডিয়াম খোলা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করো।'); setTimeout(() => { if (live) o.back(); }, 2600); } });
  return { stop() { live = false; c.kill(); game?.stop(); game = null; } };
}
