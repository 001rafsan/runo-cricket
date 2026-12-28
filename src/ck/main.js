// The match from the menu to the last ball.
import * as THREE from 'three';
import '@fontsource-variable/onest'; import '@fontsource/hind-siliguri/bengali-700.css'; import '@fontsource/hind-siliguri/bengali-600.css'; import '@fontsource/hind-siliguri/latin-700.css'; import './style.css';
import { U } from './light.js'; import { openPeople, buildPeople } from './people.js'; import { openGround, buildWorld, sky } from './world.js'; import { createPost } from './post.js'; import { buildStage } from './stage.js'; import { CLOCK } from './actor.js'; import { cameras } from './cams.js'; import { openUI } from './ui.js'; import { openInput } from './input.js'; import { sound } from './audio.js'; import { pref, keep, isTouch } from './prefs.js'; import { say } from './words.js';
import { Match, HOW } from './rules.js'; import { Play, plan, think, BALLS } from './sim.js'; import { TEAMS, team } from './teams.js'; import { SHOTS } from './bat.js'; import { SETS, legal } from './field.js'; import { STUMP, CREASE } from './ball.js'; import * as M from './moves.js';
{ const q = new URLSearchParams(location.search).get('room'), old = /\/(room|join|play)\/?$/.exec(location.pathname); if (q) location.replace(import.meta.env.BASE_URL + 'classic.html?room=' + encodeURIComponent(q)); else if (old && old[1] !== 'play') location.replace(import.meta.env.BASE_URL + 'classic.html#/' + old[1]); } // rooms belong to the older game
const { min, max, abs, hypot, floor, random, PI, exp } = Math, clamp = (v, a, b) => max(a, min(b, v)), Q = new URLSearchParams(location.search), DT = 1 / 120;
const lean = pref.gfx === 'low' || (pref.gfx === 'auto' && isTouch), canvas = document.getElementById('c'), root = document.getElementById('ui');
const G = { mode: 'menu', on: null, m: null, P: null, me: 0, power: 1, speed: 1, hold: false, aim: null, kind: '', turned: false, token: 0, live: false, joy: 0, nets: null };
const act = { change: k => change(k), play: k => begin(k), set: () => sound.volume(pref.sound / 100, pref.music / 100), field: k => { if (G.P) { G.P.set = k; G.fieldK = k; if (G.mode === 'aim') { G.P.setup(true); S.setup(G.P); aimMark(); } } }, tap: () => sound.play('tap', .4) }, ui = openUI(root, act);
let r, D, W, S, world, post, cam, C, sc;

// ---- waiting inside the match goes by the game's clock, and a press can end it early
class Quit extends Error {} const waits = []; const wait = (t, skip = true) => new Promise((ok, no) => waits.push({ t, ok, no, skip, k: G.token })), until = f => new Promise((ok, no) => waits.push({ f, ok, no, k: G.token })), hurry = () => { for (const w of waits) if (w.skip) w.t = 0; };
const runWaits = dt => { for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; if (w.k !== G.token) { waits.splice(i, 1); w.no(new Quit()); continue; } if (w.f ? w.f() : (w.t -= dt) <= 0) { waits.splice(i, 1); w.ok(); } } };

async function boot() {
  sound.prepare(); act.set(); const parts = [0, 0, 0], tell = i => f => { parts[i] = f; ui.ready(min(.97, (parts[0] * .45 + parts[1] * .45 + parts[2] * .1))); };
  r = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.toneMapping = THREE.NoToneMapping; r.autoClear = true; r.shadowMap.enabled = false;
  const fonts = Promise.all([document.fonts.load('900 40px "Onest Variable"', 'RUNO7'), document.fonts.load('700 40px "Hind Siliguri"', 'ক'), document.fonts.load('700 40px "Hind Siliguri"', 'A')]).catch(() => {});
  const [d, g] = await Promise.all([openPeople(lean, tell(0)), openGround(lean, pref.day, tell(1)), fonts]); D = d; sc = new THREE.Scene(); sc.matrixWorldAutoUpdate = true; cam = new THREE.PerspectiveCamera(30, 1, .25, 1500); post = createPost(r, { lean }); W = buildPeople(r, D); world = buildWorld(r, g, sc); S = buildStage(r, D, world, sc, W); C = cameras(cam);
  world.fill(lean ? .62 : 1); size(); addEventListener('resize', size); setDay(pref.day, false); scene(); C.shot(C.orbit(38, 7, 5, .03, .5), { cutTo: true });
  r.debug.checkShaderErrors = !!Q.has('dbg'); if (r.compileAsync) await r.compileAsync(sc, cam).catch(() => {}); tell(2)(1); requestAnimationFrame(loop); await new Promise(ok => setTimeout(ok, 60)); ui.ready(1); ui.menu(); sound.band(true); if (Q.has('go')) { history.replaceState(null, '', location.pathname); void begin('match'); } if (import.meta.env.DEV || Q.has('dbg')) window.ck = { G, S, C, world, post, ui, input, r, cam, pref, begin, CLOCK, U, M };
}
let scale = 1; function size() { const w = innerWidth, h = innerHeight, dpr = min(devicePixelRatio || 1, lean ? 1.5 : 2), cap = lean ? 1500 : 2300, k = min(dpr, cap / w) * scale; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; r.setSize(Math.round(w * k), Math.round(h * k), false); post.resize(Math.round(w * k), Math.round(h * k), 4); }
function setDay(day, turned) { G.turned = turned; const d = world.light(day, turned); post.u.gain.value = d.gain; post.u.sat2.value = day === 'dusk' ? 1.16 : 1.24; }
// the two captains wait in front of the pavilion
function scene() { const a = team(pref.mine), b = team(pref.theirs); world.fans(a, b); world.pitch(pref.surf); const m = new Match({ teams: [a, b], first: pref.first === 'bat' ? 0 : 1, overs: 5 }); m.bowler(m.bowlers()[0].i); const P = new Play({ match: m, seed: 3 }); P.on = () => {}; P.setup(true); S.free(); S.dress(P); S.setup(P); S.recording = false; S.held = S.cast.map.b; S.at = [0, 1, 0]; G.show = P; board(m); }
async function change(k) { if (k === 'day') { const want = pref.day, im = await sky(want, lean); if (pref.day !== want) return; world.sky(im); setDay(want, G.turned); } else if (k === 'surf') world.pitch(pref.surf); else if (k === 'team' || k === 'first') scene(); }

function board(m, line = '') { const s = m.now, t = s.team, o = s.against.team; world.screenDraw(g => { const f = g.createLinearGradient(0, 0, 1024, 512); f.addColorStop(0, '#07162c'); f.addColorStop(1, '#0d2c4d'); g.fillStyle = f; g.fillRect(0, 0, 1024, 512); g.fillStyle = t.a; g.fillRect(0, 0, 26, 512); g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '700 62px "Hind Siliguri"'; g.fillText(t.n, 60, 62); g.font = '900 190px "Onest Variable"'; g.fillText(`${s.runs}-${s.wk}`, 54, 214); g.textAlign = 'right'; g.font = '800 84px "Onest Variable"'; g.fillStyle = '#ffd23c'; g.fillText(m.over(), 980, 190); g.fillStyle = '#cfe0f2'; g.font = '700 40px "Hind Siliguri"'; g.fillText('ওভার', 980, 262); g.textAlign = 'left'; g.font = '700 46px "Hind Siliguri"'; s.on.forEach((i, k) => { const q = s.bat[i]; if (!q) return; g.fillStyle = i === m.striker ? '#ffd23c' : '#fff'; g.fillText(`${q.m.n}  ${q.r} (${q.b})`, 60, 352 + k * 62); }); g.fillStyle = '#9fd0ff'; g.textAlign = 'right'; g.fillText(line || (m.target ? `লক্ষ্য ${m.target}` : `বনাম ${o.s}`), 980, 476); }); }

// ---- one match after another
async function begin(kind, saved) {
  G.token++; for (const w of waits.splice(0)) w.no(new Quit()); sound.start(); sound.band(false); sound.play('tap', .5); if (isTouch) { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); }
  const tk = G.token; try { ui.menu(false); ui.wipe(); await match(kind); } catch (e) { if (!(e instanceof Quit)) { console.error(e); } if (tk !== G.token) return; } home(); }
function home() { G.token++; G.live = false; G.hold = false; G.mode = 'menu'; G.speed = 1; S.end(); S.recording = false; G.P = G.m = G.nets = null; world.turf.uAim.value.w = world.turf.uMark.value.w = 0; ui.speed(''); ui.meter(null); ui.hud(false); scene(); C.shot(C.orbit(38, 7, 5, .03, .5), { cutTo: true }); ui.menu(); sound.band(true); }

async function match(kind) {
  let a = team(pref.mine), b = team(pref.theirs), overs = pref.overs, first = pref.first === 'bat' ? 0 : 1, m, level = pref.level, cup = null; G.nets = null; G.me = 0;
  if (kind === 'cup') { cup = pref.cup ??= newCup(); b = team(cup.foes[cup.round]); overs = max(2, min(5, pref.overs)); level = min(2, pref.level + (cup.round === 2 ? 1 : 0)); first = random() < .5 ? 0 : 1; keep(); await ui.panel('নদী কাপ', cupHTML(cup, a, b, first), [['ok', 'মাঠে নামো']]); }
  if (kind === 'chase') { overs = 2; const need = 18 + floor(random() * 12) + pref.level * 5; m = new Match({ teams: [a, b], first: 0, overs, wickets: 5, target: need + 1 }); await ui.panel('রান তাড়া', `<p>শেষ <b>২ ওভারে</b> চাই <b>${need + 1}</b> রান, হাতে ৫ উইকেট। মাঠ কাঁপছে।</p>`, [['ok', 'নামছি']]); }
  if (kind === 'nets') { G.nets = { balls: 0, runs: 0, last: [] }; first = 0; overs = 50; }
  if (kind === 'resume' && pref.save) { try { a = team(pref.save.a); b = team(pref.save.b); m = Match.load(pref.save.m, [a, b]); } catch { pref.save = null; keep(); } }
  m ??= new Match({ teams: [a, b], first, overs, wickets: overs <= 2 ? 5 : 10 }); G.m = m; G.level = level; world.fans(a, b); world.pitch(pref.surf); const P = G.P = new Play({ match: m, seed: floor(random() * 1e9), surf: pref.surf, autoRun: true, on: heard }); P.reviews = [1, 1]; S.free(); S.end(); G.fieldK = null;
  let end = false; if (kind !== 'nets') await intro(m, a, b, kind); while (!m.done) {
    let over = m.now.balls % 6 !== 0 && m.now.cur && m.now.bowler >= 0; end = false; while (!end) { if (!over) await newOver(); over = false; for (let o = false; !o && !end;) { const q = await oneBall(); o = q.over; end = q.end; if (G.nets && G.nets.balls % 12 === 0) o = true; } if (!G.nets && kind !== 'chase' && !cup) { pref.save = { a: a.id, b: b.id, m: m.save() }; keep(); } }
    if (m.done) break; if (m.tie) { await ui.card(m, 'সমান সমান! সুপার ওভার', { btns: [['ok', 'সুপার ওভার খেলো']] }); m.superOver(); } else { C.shot(C.orbit(42, 9, 5, .05, 2), { cutTo: true }); G.joy = .5; await ui.card(m, m.super ? 'সুপার ওভার' : 'ইনিংস শেষ', { head: `<p>${m.now.against.team.n}: জিততে চাই <b>${m.now.runs + 1}</b> রান, ${m.cap * 6} বলে।</p>`, btns: [['ok', m.now.idx === G.me ? 'বল করতে নামো' : 'ব্যাট করতে নামো']] }); m.chase(); } ui.wipe(); }
  await over_(m, kind, cup, a, b);
}
const newCup = () => { const L = TEAMS.map(t => t.id).filter(i => i !== pref.mine).sort(() => random() - .5); return { round: 0, foes: L.slice(0, 3) }; }, RN = ['কোয়ার্টার ফাইনাল', 'সেমি ফাইনাল', 'ফাইনাল'], cupHTML = (c, a, b, f) => `<p><b>${RN[c.round]}</b></p><p>${a.n} বনাম ${b.n}</p><p class="dim">টসে ${f === 0 ? 'তোমরা আগে ব্যাট করছ।' : 'তোমরা আগে বল করছ।'} হারলে বিদায়।</p>`;
async function intro(m, a, b, kind) { m.bowlers().length && m.now.bowler < 0 && m.bowler(m.bowlers()[0].i); G.P.setup(true); S.dress(G.P); S.setup(G.P); S.recording = false; S.hide = true; const c = S.cast.map; let t0 = CLOCK.t; ui.hud(false); C.shot(t => ({ p: [22 - t * 1.6, 3.2 + t * .5, 20 - t * 3], l: [0, 4 + t * .3, -40], fov: 48, k: 20 }), { cutTo: true }); G.joy = .8; sound.play('roar', .5, { wet: .4 }); ui.say(`${a.n} <small>বনাম</small> ${b.n}`, '', 2600); await wait(2.2); C.shot(C.face(c.s, { d: 3.6, a: -.5, fov: 24, turn: .12 }), { cutTo: true }); ui.say(`${m.now.team.n}: ওপেনার ${m.now.bat[m.striker].m.n}`, '', 2000); await wait(2); S.hide = false; }
async function over_(m, kind, cup, a, b) {
  const won = m.done.win === G.me, w = m.teams[m.done.win], by = m.done.by, txt = `${w.n} ${by.wk != null ? by.wk + ' উইকেটে' : by.runs + ' রানে'} জিতেছে`, best = m.best(), B = pref.best; pref.save = null; if (kind !== 'resume' || true) { B.played++; if (won) B.won++; } m.inn.forEach(s => { if (s.idx === G.me) { s.bat.forEach(q => { B.hs = max(B.hs, q.r); B.six += q.s; }); } }); let more = ''; if (cup) { if (won) { cup.round++; if (cup.round > 2) { more = '<p><b>নদী কাপ তোমার!</b></p>'; pref.cup = null; } else more = `<p>পরের খেলা: ${RN[cup.round]}</p>`; } else { more = '<p>কাপ থেকে বিদায়। আবার শুরু করা যাবে।</p>'; pref.cup = null; } } keep();
  ui.hud(false); const c = S.cast.map; S.party('wicket'); G.joy = 1; sound.play('roar', 1, { wet: .5 }); sound.band(true); S.paper([c.b.x, 6, c.b.z], [w.a, w.b, '#ffffff', '#ffd23c']); C.shot(C.face(m.done.win === m.batting ? c.s : c.b, { d: 5.5, h: 1.8, fov: 34, turn: .16 }), { cutTo: true }); if (m.done.win === m.batting) { S.raise(c.s); } ui.say(txt + `<small>${won ? 'অভিনন্দন!' : 'পরের বার হবে'}</small>`, 'big', 3600); setTimeout(() => S.paper([c.b.x, 7, c.b.z], [w.a, w.b, '#ffffff']), 900); await wait(3.6); await ui.card(m, txt, { head: more + (best ? `<p>ম্যাচ সেরা: <b>${best.m.n}</b>${best.b ? `, ${best.r} (${best.b})` : ''}${best.w ? `, ${best.w} উইকেট` : ''}</p>` : ''), btns: [['ok', 'মেনু']] }); sound.band(false);
}

// ---- an over
const mineBat = () => G.m.batting === G.me;
async function newOver() {
  const m = G.m, P = G.P, list = m.bowlers(); let i = list.slice().sort((x, y) => (y.m.sk.bowl + random() * .12) - (x.m.sk.bowl + random() * .12))[0].i; const first = m.now.balls === 0;
  if (!mineBat() && !G.nets) { const def = i, cards = list.map(q => { const w = m.now.bowl[q.i], k = q.m.bowl.k; return `<button data-b="b${q.i}" class="${q.i === def ? 'on' : ''}"><b>${q.m.n}</b><small>${k === 'fast' ? `পেসার, ${Math.round(q.m.bowl.v * 3.6)} কিমি` : k === 'off' ? 'অফ স্পিনার' : 'লেগ স্পিনার'}${w ? `<br>${floor(w.b / 6)}.${w.b % 6} ওভার, ${w.w}-${w.r}` : ''}</small></button>`; }).join(''); const k = await ui.panel(first ? 'কে শুরু করবে?' : `ওভার ${floor(m.now.balls / 6) + 1}: কে বল করবে?`, `<div class="teams">${cards}</div>`, [['b' + def, 'সেরাটা বেছে দাও']], null, 'wide'); if (k?.[0] === 'b') i = +k.slice(1); }
  m.bowler(i); P.round = false; G.kind = Object.keys(BALLS[m.now.against.team.men[i].bowl.k])[0]; if (!first) setDay(pref.day, !G.turned); else world.light(pref.day, G.turned); ui.wipe();
}
const DEFAULT = () => { const m = G.m, l = m.left; return m.power ? 'power' : l <= 24 && m.cap > 2 ? 'spread' : random() < .5 ? 'even' : 'spread'; };

async function oneBall() {
  const m = G.m, P = G.P, me = mineBat(); P.set = me || !G.fieldK || !legal(G.fieldK, m.power) ? (me || !G.fieldK ? (me ? DEFAULT() : (G.fieldK = m.power ? 'power' : 'even')) : (G.fieldK = 'power')) : G.fieldK; if (!legal(P.set, m.power)) P.set = 'power'; P.autoRun = pref.autoRun || !me; P.setup(true); S.dress(P); S.setup(P); S.recording = true; S.held = S.cast.map.b; S.air = false; G.th = null; G.live = true; G.hold = false; G.cam = 'set'; ui.bar(m, G.nets || {}); if (G.nets) ui.bar(m, { nets: 1, ...G.nets }); board(m); G.joy = max(.02, G.joy * .5);
  C.shot(me ? C.bat(P.pos.s[0]) : C.bowl(P.pos.s[0]), { cutTo: true }); ui.hud(true, me ? 'bat' : 'aim'); ui.power(G.power); G.mode = me ? 'bat' : 'aim'; world.turf.uAim.value.w = 0; ui.speed('');
  if (me) { if (!pref.seen && !G.nets) { pref.seen = true; keep(); ui.say(isTouch ? 'গোল মিললে বোতাম চাপো' : 'গোল মিললে Space চাপো, দিক WASD', '', 3600); } await wait(G.nets ? .5 : .95, false); let pl = plan(P, [.55, 1, 1.35][G.level]); if (G.level === 0 && random() < .5) pl.type = Object.keys(BALLS[P.kind])[0]; if (random() < .12) P.round = !P.round; P.bowlIt(pl); sound.loop('clap', .12); }
  else { G.go = false; ui.kinds(P.kind, G.kind = BALLS[P.kind][G.kind] ? G.kind : Object.keys(BALLS[P.kind])[0]); ui.field(P.set, m.power); ui.side(P.round ? 'রাউন্ড দ্য উইকেট' : 'ওভার দ্য উইকেট'); ui.bgo('বল<br>করো'); G.len = G.len ?? (P.spin ? 4.2 : 6.2); if (P.spin && G.len > 6.5) G.len = 4.4; G.x = G.x ?? .16; aimMark(); await until(() => G.go); G.mode = 'meter'; ui.hud(true, 'meter'); ui.bgo('থামাও'); G.locked = false; G.pl = { type: G.kind, x: G.x, len: G.len, pow: .72, acc: .55 }; P.bowlIt(G.pl); G.pl = P.plan; }
  await until(() => P.phase === 'dead'); return after();
}
function aimMark() { const P = G.P, u = world.turf.uAim.value; u.set(-P.h * G.x, -STUMP + G.len, .34, 1); }

// ---- what is heard and seen while the ball is alive
function heard(e) {
  S.on(e); const P = G.P, m = G.m, me = mineBat(); switch (e.k) {
    case 'run': G.cam = 'run'; break;
    case 'release': ui.speed(`${Math.round(e.kmh)} কিমি · ${BALLS[P.kind][e.type]?.n || ''}`); world.turf.uAim.value.w = 0; ui.meter(null); sound.loop('clap', 0); if (!me) { G.th = think(P, [.6, 1, 1.35][G.level]); ui.hud(true, 'none'); G.mode = 'field'; ui.bgo(''); } else if (pref.ring) world.turf.uMark.value.set(e.mark.x, e.mark.z, 1, .95); if (e.nb) { sound.play('horn', .3); } break;
    case 'bounce': sound.play('thud', e.first ? .5 : clamp(e.v / 14, .05, .35)); break;
    case 'swing': if (me) world.turf.uMark.value.w = .35; break;
    case 'hit': { world.turf.uMark.value.w = 0; const v = hypot(...e.v), big = e.q > .72 && e.power > 0; sound.play(e.edge ? 'edge' : e.power === 0 || v < 14 ? 'push' : 'bat', e.edge ? .7 : clamp(v / 32, .35, 1), { wet: big ? .35 : .1 }); if (me) ui.timing(e.tau, e.tm); if (big) { C.shake(.6); G.slow = { t: .16, k: .35 }; } ui.hud(true, me ? 'run' : 'none'); G.mode = 'field'; const vel = [...e.v]; if (v > 9) { G.camAt = CLOCK.t + (big ? .30 : .36); G.camV = vel; } if (e.v[1] > 9 && v > 26) sound.play('ooh', .35); break; }
    case 'miss': if (me) ui.timing(e.tau, e.tm); world.turf.uMark.value.w = 0; sound.play('ooh', .4); break;
    case 'keep': sound.play('glove', .6); break; case 'field': sound.play('glove', .35); break;
    case 'catch': sound.play('glove', .8); break; case 'drop': sound.play('ooh', .8); ui.say(say.drop(), '', 1500); G.joy = .3; break;
    case 'throw': if (e.tightCam !== false && P.thr.tight) { C.shot(C.end(P.thr.end), { cutTo: true }); G.camAt = null; } break; case 'collect': sound.play('glove', .4); break;
    case 'stumps': sound.play('stumps', .9, { wet: .3 }); C.shake(.4); break;
    case 'six': case 'four': sound.play('roar', e.k === 'six' ? 1 : .75, { wet: .5 }); G.joy = e.k === 'six' ? 1 : .7; world.led.uParty.value = 1; world.led.uPartyCol.value.set(e.k === 'six' ? '#ffcf1b' : '#2ba8ff'); break;
    case 'pad': sound.play('push', .5, { rate: .7 }); if (e.ask) { S.appeal(); sound.play('ooh', .8); C.shot(C.face(S.cast.map.b, { d: 4.5, a: 0, fov: 30, turn: .05 }), { ease: 3 }); } break;
    case 'verdict': verdict(e); break;
    case 'out': sound.play(me ? 'ooh' : 'roar', .9, { wet: .4 }); G.joy = .9; S.recordEnd = CLOCK.t; break;
    case 'runs': break; case 'wide': break;
  }
}
async function verdict(d) {
  ui.hud(true, 'none'); const P = G.P, me = mineBat(), hurt = me ? d.out : !d.out; S.signal(d.out ? 'out' : 'no'); C.shot(C.face(S.ump[0], { d: 4, a: .25, fov: 30, h: 1.6 }), { cutTo: true }); if (d.out) ui.say('আউট!', '', 1500); else ui.say('নট আউট', '', 1500);
  const mine = hurt && P.reviews[0] > 0, theirs = !hurt && P.reviews[1] > 0 && P.dec.out !== P.dec.truth && random() < .6; if (!mine && !theirs) return; G.hold = true; const real = P.dec, tk = G.token; let ask = theirs; try { if (mine) { G.rev = null; const k = await Promise.race([ui.panel('', `<p>আম্পায়ার বলেছেন <b>${d.out ? 'আউট' : 'নট আউট'}</b>। রিভিউ নেবে? <small>(বাকি ${P.reviews[0]})</small></p>`, [['y', 'রিভিউ নাও'], ['n', 'থাক']]), new Promise(ok => setTimeout(() => ok('n'), 7000))]); ui.close?.('n'); ask = k === 'y'; } if (tk !== G.token) return; if (ask) await track(P, real, mine ? 0 : 1); } catch (e) { if (!(e instanceof Quit)) throw e; } G.hold = false;
}
// the path of the ball is drawn again, on through the pad
async function track(P, d, who) { const c = S.cast.map; ui.say(who ? 'প্রতিপক্ষ রিভিউ নিয়েছে' : 'রিভিউ: তৃতীয় আম্পায়ার দেখছেন', '', 1800); const L = [...d.way.map(q => [q.x, q.y, q.z, q.t]), ...d.track.map(q => [q.x, q.y, q.z, d.way[d.way.length - 1].t + q.t])]; S.track = true; for (const a of S.all) a.p.show(false); ui.hud(true, 'none'); S.way(L, d.way.length); C.shot(t => { const q = min(1, t / 2.6), e = q * q * (3 - 2 * q); return { p: [1.5 - e * 1.1, 2.3 - e * .95, 1.2 - e * 6.2], l: [0, .5 - e * .05, -STUMP + .8 - e * .8], fov: 36 - e * 8, k: 30 }; }, { cutTo: true }); S.held = null; S.air = true; const T0 = L[0][3], T1 = L[L.length - 1][3]; let t = T0; G.track = dt => { t = min(T1, t + dt * .33); let i = 0; while (i < L.length - 2 && L[i + 1][3] < t) i++; const a = L[i], b = L[i + 1], f = clamp((t - a[3]) / max(1e-4, b[3] - a[3]), 0, 1); S.at = [0, 1, 2].map(e => a[e] + (b[e] - a[e]) * f); S.wayTo((i + f) / (L.length - 1)); }; await wait((T1 - T0) / .33 + .3, false); ui.review(d); await wait(2.4); const turned = P.review(who); G.track = null; S.track = false; S.way(null); for (const a of S.all) a.p.show(true); S.at = [...P.b.p]; ui.say(P.dec.out ? 'আউট!' : 'নট আউট', P.dec.out ? 'big out' : 'big', 1500); sound.play(P.dec.out === !mineBat() ? 'roar' : 'ooh', .8); if (turned) S.signal(P.dec.out ? 'out' : 'no'); C.shot(C.face(S.ump[0], { d: 4, a: .25, fov: 30, h: 1.6 }), { cutTo: true }); await wait(1.5); }

// ---- when the ball is dead: count it, show it, tell it
async function after() {
  const m = G.m, P = G.P, me = mineBat(), res = { ...P.res }, c = S.cast.map; G.live = false; ui.hud(true, 'none'); world.turf.uMark.value.w = 0; G.camAt = null; if (G.nets) { res.out = null; res.kind = res.kind === 'wd' ? 'wd' : ''; }
  const st = m.striker, was = m.now.bat[st].r, wasOut = P.res.out, q = m.ball(res), now = m.now.bat[st].r; if (G.nets) { const N = G.nets; N.balls++; N.runs += res.bat; N.last = [...N.last, wasOut ? 'W' : String(res.bat)].slice(-8); m.now.wk = 0; m.now.balls = min(m.now.balls, 30); q.end = false; ui.bar(m, { nets: 1, ...N }); } else ui.bar(m); board(m);
  const out = wasOut, k = out ? out.how : ''; let long = out ? 1.6 : res.six ? 1.4 : res.four ? 1.1 : .55, rep = false;
  if (out) { const by = out.by && c[out.by]; ui.say(`আউট!<small>${m.now.bat[q.fell?.i ?? st]?.m.n || ''} · ${HOW[k]}${q.fell ? ` · ${q.fell.r} (${q.fell.b})` : ''}</small>`, 'big out', 2100); if (k !== 'lbw') S.signal(k === 'stumped' || k === 'runout' ? 'out' : 'out', k === 'stumped' || (k === 'runout') ? 1 : 0); S.party('wicket', k === 'caught' || k === 'behind' ? by : null); C.shot(C.face(k === 'caught' || k === 'behind' ? by || c.b : c.b, { d: 4.6, h: 1.6, a: .3, fov: 32, turn: .18 }), { ease: 3 }); rep = k !== 'lbw'; setTimeout(() => ui.say(say[k]?.() || '', '', 2200), 2200); }
  else if (res.six) { ui.say(`ছক্কা!<small>${say.six()}</small>`, 'big', 1900); S.signal('six'); rep = random() < .75; } else if (res.four) { ui.say(`চার!<small>${say.four()}</small>`, 'big', 1700); S.signal('four'); rep = random() < .35; }
  else if (res.kind === 'wd') { ui.say(say.wd()); S.signal('wd'); sound.play('whistle', .15); } else if (res.kind === 'nb') { ui.say(say.nb()); S.signal('nb'); } else if (res.kind === 'lb') { res.ran ? (ui.say(say.lb()), S.signal('lb')) : ui.say('প্যাডে লেগেছে।'); } else if (res.kind === 'b' && res.ran) { ui.say(say.b()); S.signal('b'); } else { const n = res.bat; ui.say(n === 1 ? say.one() : n === 2 ? say.two() : n === 3 ? say.three() : P.tmg === 'miss' || (!P.hit && P.sw && !P.sw.leave) ? say.miss() : P.sw?.leave || !P.sw ? say.leave() : say.dot(), '', 1300); if (n > 0) sound.play('ooh', .12, { rate: 1.3 }); }
  if (!G.nets) for (const [lim, w] of [[50, 'fifty'], [100, 'hundred']]) if (was < lim && now >= lim) { await wait(1); S.raise(c.s); G.joy = 1; sound.play('roar', .9, { wet: .5 }); C.shot(C.face(c.s, { d: 3.8, a: -.35, fov: 28, turn: .12 }), { cutTo: true }); ui.say(say[w](m.now.bat[st].m.n), '', 3000); await wait(3); rep = false; }
  await wait(long); if (rep && !G.nets) await replay(out, res); world.led.uParty.value = 0; ui.speed(''); return q;
}
async function replay(out, res) {
  const hit = P_first(), end = CLOCK.t, T0 = G.P.first ? CLOCK.t - (G.P.t - G.P.first.t) - 1.0 : CLOCK.t - (G.P.t - G.P.tr) - .3; const stop = min(end - .2, T0 + (out ? (out.how === 'bowled' ? 1.9 : out.how === 'behind' ? 2 : 6) : 2.6)), R = S.again(T0, stop); if (!R) return; ui.wipe(); ui.hud(false); ui.say('রিপ্লে', '', 1500); const h = G.P.h, far = out && ['caught', 'runout'].includes(out.how), who = out?.by && S.cast.map[out.by];
  const side = out?.how === 'runout' ? 1 : 0, e = P_end(); C.shot(t => { if (far && who && R.t > T0 + 1.7) return { p: out.how === 'runout' ? [6.4, 1.5, e * (STUMP - 1.2)] : [who.rx * .82 + 3, 2.2, who.rz * .82 + 2], l: out.how === 'runout' ? [0, .7, e * (STUMP - .7)] : [who.rx, 1.3, who.rz], fov: 32, k: 30, kl: 30, lens: null }; return out?.how === 'bowled' || out?.how === 'stumped' ? { p: [-2.2 * h, 1.0, -STUMP - 3.6], l: [0, .75, -STUMP + 1.2], fov: 38, k: 20, lens: [4.4, .9] } : { p: [-4.6 * h + t * .3, 1.35, -5.4], l: [.25 * h, 1.05, -9.1], fov: 34, k: 20, lens: [6, .9] }; }, { cutTo: true });
  G.replay = { R, stop, f: far }; await until(() => !G.replay || R.t >= stop); G.replay = null; S.end(); ui.wipe(); ui.hud(true, 'none');
}
const P_first = () => G.P.first, P_end = () => { for (const e of [-1, 1]) if (S.broke[e]) return e; return -1; };

// ---- presses
const input = openInput(root); input.any = () => sound.start(); const FOOT = { front: 'f', back: 'b', special: 's', leave: 'l' };
input.stick(root.querySelector('#pad'), root.querySelector('#pad u'));
input.on = (k, mod, v) => {
  if (k === 'pause') { if (G.mode !== 'menu' && !ui.close) pause(); return; } if (ui.close || G.mode === 'menu') return; const P = G.P; if (G.replay && ['front', 'go', 'back'].includes(k)) { G.replay = null; return; } if (!P) return;
  if (k === 'push' || k === 'stroke' || k === 'loft') { G.power = { push: 0, stroke: 1, loft: 2 }[k]; ui.power(G.power); return; }
  if (G.mode === 'bat' && FOOT[k]) { if (P.phase === 'fly') { const foot = FOOT[k], cmd = { foot: foot === 'f' && !aimOf() && abs(P.info.len) > 7.8 ? 'a' : foot, aim: aimOf(), power: mod ?? G.power, slack: .012, ease: [1.7, 1.25, 1][G.level] }; P.swing(cmd); } return; }
  if (G.mode === 'aim') { if (k === 'front' || k === 'go') G.go = true; if (k === 'kind') { G.kind = v; ui.kinds(P.kind, v); sound.play('tick', .3); } if (k === 'side') { P.round = !P.round; P.setup(true); S.setup(P); S.held = S.cast.map.b; ui.side(P.round ? 'রাউন্ড দ্য উইকেট' : 'ওভার দ্য উইকেট'); aimMark(); } return; }
  if (G.mode === 'meter') { if (['front', 'go', 'back', 'special'].includes(k) && !G.locked && P.phase === 'run' && P.TR - P.t < 1.25) { G.locked = true; const w = G.meter; P.plan.pow = w; P.plan.acc = clamp(1 - abs(w - .92) * 2.6, .25, .99); sound.play('tick', .5); } return; }
  if (P.phase === 'field') { if (mineBat()) { if (k === 'run') P.call(true); else if (k === 'stop') P.call(false); } return; } if (['front', 'go', 'back'].includes(k)) hurry();
};
canvas.addEventListener('pointerdown', () => { sound.start(); if (G.mode !== 'menu') hurry(); if (G.replay) G.replay = null; }); 
// the direction pulled on the stick, as an angle round the batter: 0 straight back past the bowler, + the off side
function aimOf() { if (hypot(input.x, input.y) < .3) return null; return Math.atan2(-G.P.h * input.x, -input.y) * 180 / PI; }
async function pause() { if (G.paused) return; G.paused = true; sound.hush(true); const k = await ui.panel('থামানো আছে', '<p class="dim">ম্যাচ প্রতি ওভার শেষে নিজে থেকেই জমা থাকে।</p>', [['go', 'খেলো'], ['card', 'স্কোরকার্ড'], ['set', 'সেটিংস'], ['quit', 'মেনু']]); if (k === 'card') await ui.card(G.m, 'স্কোরকার্ড'); if (k === 'set') await ui.settings(); G.paused = false; sound.hush(false); if (k === 'quit') home(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { sound.hush(true); if (G.mode !== 'menu' && !ui.close) pause(); } else if (!G.paused) sound.hush(false); });

// ---- every picture
let last = 0, acc = 0, slowN = 0, ft = 16; const F0 = [0, -4, 16];
function loop(t) { requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (raw <= 0) return; ft += (raw * 1000 - ft) * .05; frame(min(.05, raw)); if (pref.gfx === 'auto' && !document.hidden) { slowN = ft > 24 ? slowN + raw : max(0, slowN - raw * .5); if (slowN > 3 && scale > .55) { scale *= .84; slowN = 0; size(); if (lean && scale < .75) world.fill(.4); } } }
function frame(dt) {
  input.poll(); U.uTime.value += dt; const P = G.P || G.show; if (G.paused) dt = 0; let k = G.speed; if (G.slow) { k = G.slow.k; G.slow.t -= dt; if (G.slow.t <= 0) G.slow = null; } const gd = dt * k;
  if (P && !G.hold && !G.replay && dt) { acc += gd; let n = 0; while (acc >= DT && n++ < 12) { acc -= DT; G.P && me_th(P); P.step(DT); CLOCK.t = P.clock; S.play === P && S.tick(); } }
  if (dt) runWaits(dt); if (S.cast) S.men(gd); if (G.track) G.track(dt); if (G.replay) { const q = G.replay, R = q.R; R.t += dt * (abs(R.t - (R.a + 1.0)) < .35 ? .22 : .7); }
  if (P && !S.track && !G.replay) { const b = P.b; if (P.held && !S.held && P.held !== P.B) S.held = S.cast?.map[P.held.id] || null; S.at = S.held ? S.at : P.phase === 'fly' || P.phase === 'field' || P.phase === 'dead' ? [b.p[0] + (b.v[0] || 0) * acc, b.p[1], b.p[2] + (b.v[2] || 0) * acc] : S.at; if (S.held) S.at = S.held.hand?.(S.held.id === 'b' && S.held.p.left ? 'L' : 'R') || S.at; }
  if (G.P && dt) live(P, dt);
  const w = C.step(dt || 0, innerWidth / innerHeight), at = C.l, R = w.fov * hypot(at[0] - C.p[0], at[2] - C.p[2]) * .011; F0[0] = clamp(at[0], -70, 70); F0[1] = clamp(at[2], -70, 70); F0[2] = clamp(R * 1.3, 5, 30); if (G.P && G.camS !== 1 && ['bat', 'aim', 'meter'].includes(G.mode)) { F0[0] = 0; F0[1] = -1; F0[2] = 15; }
  const L = post.u.lens.value, le = C.lens; L.set(le ? le[0] : 10, le && !lean ? le[1] : 0, .011); world.eye(cam); S.draw(gd, cam, F0);
  const J = world.men, j = G.P ? G.joy : .06; J.uJoy.value += (j - J.uJoy.value) * min(1, dt * 3); J.uClap.value += ((G.P ? .05 + G.joy * .8 : .05) - J.uClap.value) * min(1, dt * 2); if (G.P) G.joy = max(.02, G.joy - dt * .14); J.uSide2.value.set(1, .8); sound.loop('murmur', G.P ? .16 + J.uJoy.value * .3 : .08); world.led.uShow.value = floor(U.uTime.value / 9) % 10; r.info.autoReset = true; post.draw(sc, cam, dt || .016);
}
// the computer's stroke at its own moment
const me_th = P => { if (G.th && !G.hold && P.phase === 'fly' && !P.sw && P.t >= G.th.at) P.swing(G.th.cmd); };
let mapT = 0; function live(P, dt) {
  const u = world.turf; if (G.mode === 'aim') { const kx = dt * .75, kz = dt * 5; G.x = clamp(G.x - P.h * input.x * kx, -.55, 1.05); G.len = clamp(G.len - input.y * kz, .25, P.spin ? 8 : 11.5); aimMark(); S.at && S.held; }
  if (G.mode === 'meter' && P.phase === 'run') { const left = P.TR - P.t; if (left < 1.25) { if (!G.locked) G.meter = clamp((1.25 - left) / 1.18, 0, 1) ** 1.1 * 1.12; ui.meter(G.meter); if (!G.locked && left < .02) { P.plan.pow = .72; P.plan.acc = .5; } } }
  if (G.mode === 'bat' && P.phase === 'fly' && !P.sw && pref.ring && u.uMark.value.w > .5) { const aim = aimOf(), at = P.ideal({ foot: 'f', aim, power: G.power }); if (at != null) { const d = at - P.t; u.uMark.value.z = d > 0 ? .17 + min(1.1, d * 2.3) : .17; if (d < -.09) u.uMark.value.w = max(.2, u.uMark.value.w - dt * 6); } }
  if (G.camAt && CLOCK.t >= G.camAt && P.phase === 'field') { G.camAt = null; C.shot(C.chase(() => S.at || P.b.p, G.camV), { cutTo: false }); G.camS = 1; } if (P.phase === 'set') G.camS = 0;
  if ((mapT -= dt) <= 0) { mapT = .06; const a = G.mode === 'bat' ? (hypot(input.x, input.y) > .3 ? [input.x, -input.y] : null) : null; ui.map(P, a); }
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
boot().catch(e => { console.error(e); document.querySelector('#load span').textContent = 'মাঠ খুলছে না। ইন্টারনেট দেখে পাতা আবার খোলো।'; });
// ---- the page as an app: works without a net after the first visit; a newer push is taken from the menu
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').then(() => navigator.serviceWorker.ready).then(w => { const tell = () => S ? w.active?.postMessage({ cache: performance.getEntriesByType('resource').map(e => e.name) }) : setTimeout(tell, 2000); tell(); }).catch(() => {});
if (import.meta.env.PROD) { const look = async () => { if (G.mode !== 'menu' || document.hidden || ui.close || !S || G.m) return; try { const v = await (await fetch(import.meta.env.BASE_URL + 'version.json', { cache: 'no-store' })).json(); if (v.b && v.b !== __BUILD__ && G.mode === 'menu' && !G.m && !ui.close) { if (sessionStorage.getItem('runo-seen') === v.b) return; sessionStorage.setItem('runo-seen', v.b); location.reload(); } } catch { /* offline */ } }; setTimeout(look, 4000); setInterval(look, 60_000); }
