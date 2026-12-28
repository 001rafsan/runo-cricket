// What the player chose and won; kept on this device only.
const KEY = 'runo-cricket-24', touch = matchMedia('(pointer: coarse)').matches || /android|iphone|ipad/i.test(navigator.userAgent);
const DEF = { mine: 'padma', theirs: 'meghna', overs: 2, day: 'day', surf: 'true', level: 1, first: 'bat', gfx: 'auto', sound: 80, music: 40, autoRun: true, ring: true, seen: false, best: { hs: 0, won: 0, played: 0, six: 0, chase: 0 }, cup: null, save: null };
let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* a private window */ }
export const pref = { ...DEF, ...s, best: { ...DEF.best, ...(s.best || {}) } }, isTouch = touch;
export const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch { /* full or private */ } };
