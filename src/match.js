// RUNO Cricket, the stadium match: eleven against eleven under lights. This file runs the ball-by-ball game: who stands
// where, the run-up, the shot, the fielding, running, cameras, replays and the score. The numbers behind it (flight,
// timing, fielding, the computer's play) are in crk3d.js, the ground in stadium.js, the people in human.js.
import * as THREE from 'three';
import { createAct, dir as stick, bn } from './act.js';
import { film, tex, asset, together, paint, smooth } from './real.js';
import { loadHuman, Human, ROLE, BATTING, CLIP, running, paintKit, roughMap } from './human.js';
import { stadium } from './stadium.js';
import * as K from './crk3d.js';
import { hud } from './crkhud.js';
import { groundSound } from './crksound.js';
import { teams, SAY, TIME, timing, pick } from './crkteam.js';
import { CAST, CHARS, faceUrl } from './characters.js';
import { hero } from './hero.js';

const { PI, sin, cos, abs, max, min, hypot, atan2, random, floor, sign } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => max(a, min(b, v)), mixn = (a, b, k) => a + (b - a) * k, D2R = PI / 180;
const TEST = import.meta.env.DEV && (() => { try { return localStorage.getItem('runo-auto'); } catch { return null; } })();
const SKIP = import.meta.env.DEV && new URLSearchParams(location.search).get('start'); // tests jump straight to 'bat' or 'bowl'
let FAST = import.meta.env.DEV && +new URLSearchParams(location.search).get('fast') || 1;
const picture = url => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; });

let files = null;
const load = on => files ??= together({
  human: loadHuman(asset('human.dat')), sky: tex('sky.jpg'), skyDay: tex('sky_day.webp'), skyNight: tex('sky_night.webp'), grass: tex('grass.jpg', { srgb: false, repeat: 1 }), grassN: tex('grass_n.jpg', { srgb: false, repeat: 1 }), pitch: tex('pitch.jpg'), pitchN: tex('pitch_n.jpg', { srgb: false, repeat: [2, 14] }), crowd: tex('crowd.webp', { srgb: false }),
  ...Object.fromEntries(CHARS.map(c => ['face_' + c, picture(faceUrl(c))])),
}, v => { for (const f of hear) f(v); }).catch(e => { files = null; throw e; });
const hear = new Set(), MUTE = groundSound(null); export const warm = () => load();

// where each stroke's bat meets the ball, from the batter's own spot (x is the off side), and how high
const MEET = { drive: [-.296, .57], cover: [-.41, .57], loft: [-.20, .70], pull: [-.536, .63], cut: [-1.0, .21], glance: [-.128, .43], sweep: [-.668, .73], block: [-.25, .36], duck: [0, 0] };
const LEVEL = { 2: { n: 'সহজ', win: 1.4, catchP: .84, bot: 0, ring: 1 }, 3: { n: 'মাঝারি', win: 1.12, catchP: .9, bot: 1, ring: 1 }, 4: { n: 'কঠিন', win: .95, catchP: .94, bot: 2, ring: 0 } };

// One ground is built and kept: behind the menu the two sides play on by themselves; one click and the player's match begins.
// Returns { attract, enter, begin, leave, stale, stop } like the other RUNO worlds (stage.js).
export async function game(o, { progress = () => {}, alive = () => true, park = false } = {}) {
  hear.add(progress); const T = await load(); hear.delete(progress); if (!alive()) return null; const breath = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  const face = c => T['face_' + c]; let quick, OV, WK, LV, foe, TM, demo = false, AUTO = TEST; const sf = () => demo ? null : o.sfx;
  const read = () => { quick = o.rules === 'quick'; OV = quick ? 2 : 5; WK = quick ? 3 : 5; LV = LEVEL[o.mode] || LEVEL[2]; foe = o.bots[(o.mode - 2) % o.bots.length] || o.bots[0]; TM = teams({ char: o.char, charName: CAST[o.char].name, name: o.name, foeName: o.botName?.(foe) || CAST[foe].name }, foe); }; read();
  const A = createAct({ back: () => o.back(), sfx: { win: () => sf()?.win?.(), lose: () => sf()?.lose?.() }, map: true, bg: '#171a30', fog: null, hold: true }), FX = film(A, { exposure: 1.0, bloom: [.30, .5, .96] }), { scene, camera, input } = A, { lite, touch } = FX; camera.near = .3; camera.far = 900;
  const st = stadium(A, T, { lite, home: TM[0], away: TM[1] }), H = hud(A), rough = roughMap(), el = A.el; let dead = false, snd = MUTE; el.style.opacity = 0; el.style.transition = 'opacity .4s'; el.classList.add('under'); if (park) A.park(true); await breath(); FX.savers.push(() => { st.fill.castShadow = false; scene.traverse(q => { if (q.material) q.material.needsUpdate = true; }); });

  // ---------------------------------------------------------------- people
  const all = [];
  function person(parts, kit, { lod = 0, mirror = false, tall = 1 } = {}) {
    const h = new Human(T.human, { parts, map: kit, rough, lod, mirror, scale: tall }); scene.add(h.g); let goal = null, turn = null;
    const m = { h, x: 0, z: 0, yaw: 0,
      put(x, z, yaw = m.yaw) { m.x = x; m.z = z; m.yaw = yaw; goal = turn = null; h.rw = 0; m.set(); return m; }, set() { h.g.position.set(m.x, 0, m.z); h.g.rotation.y = m.yaw; },
      play(fn, fade = .16, q) { goal = null; h.rw = 0; h.play(fn, fade, q); return m; }, face(x, z, k = 0) { const w = atan2(x - m.x, z - m.z); if (k) turn = { w, k }; else { m.yaw = w; m.set(); } return m; },
      // go to a place, at a speed (v) or in a given time (dur); then() on arrival
      go(x, z, { v = 6, dur = 0, bat = false, then = null, fade = .18, ease = 0, back = false } = {}) { const d = hypot(x - m.x, z - m.z); if (d < .06) { goal = null; then?.(); return m; } dur ||= d / v; h.rw = 0; goal = { x0: m.x, z0: m.z, x, z, t: 0, dur, then, ease }; turn = { w: atan2(x - m.x, z - m.z) + (back ? PI : 0), k: 11 }; h.play(running(max(.6, d / dur) * (back ? -1 : 1), { bat, ph: random() }), fade); return m; },
      halt() { goal = null; return m; }, get moving() { return !!goal; },
      absorb(dz) { for (const p of h.f.p) p.z -= dz; m.x += sin(m.yaw) * dz; m.z += cos(m.yaw) * dz; m.set(); return m; }, // a clip that travelled: move the person to where it ended
      step(dt) { if (turn) { const d = atan2(sin(turn.w - m.yaw), cos(turn.w - m.yaw)); m.yaw += d * min(1, dt * turn.k); if (abs(d) < .01) turn = null; }
        if (goal) { goal.t += dt; const u = min(1, goal.t / goal.dur), e = goal.ease ? mixn(u, u * u * (3 - 2 * u), goal.ease) : u; m.x = mixn(goal.x0, goal.x, e); m.z = mixn(goal.z0, goal.z, e); if (u >= 1) { const f = goal.then; goal = null; f ? f() : m.play(CLIP.idle, .25); } } m.set(); h.tick(dt); },
      kill() { all.splice(all.indexOf(m), 1); h.g.removeFromParent(); h.mat.dispose(); h.mesh.skeleton.dispose(); } };
    all.push(m); return m;
  }
  const PX = lite ? 512 : 1024, kitOf = (t, p) => p.kit_ ??= paintKit({ size: PX, ...t.kit, skin: p.skin, number: p.num, name: p.n, badge: face(t.char), hat: t.kit.dark, stubble: p.beard ? .6 : .3 });
  const umpKit = paintKit({ size: 512, shirt: '#7f9cc4', legs: '#1b2030', dark: '#20242f', trim: '#c4142f', plain: true, brand: '', hat: '#f1efe6', skin: '#a56b46' }), ump = person(ROLE.umpire, umpKit), leg = person(ROLE.umpire, umpKit, { lod: 1 }); ump.play(CLIP.umpire); leg.play(CLIP.umpire);
  // the RUNO characters, as the two sides' mascots by the rope
  let pets = []; const mascots = () => { for (const p of pets) p.g.removeFromParent(); pets = [[o.char, -13], [foe, 13]].map(([id, x]) => { const g = hero(id, { scale: 1.75 }); g.position.set(x, 0, -61.4); g.lookAt(0, 0, 0); scene.add(g); return { g, k: id }; }); }; mascots();
  let crew = [], bats = [], I = null, B = null, F = [];

  // ---------------------------------------------------------------- the ball, its trail, dust, marks and aids
  const ballTex = paint(128, 64, (g, w, h) => { g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8d2c4'; g.fillRect(0, h * .44, w, h * .12); g.fillStyle = '#2f7a4a'; for (let i = 0; i < 32; i++) { g.fillRect(i * 4, h * .45, 2, 3); g.fillRect(i * 4, h * .53, 2, 3); } });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.048, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex, roughness: .35, emissive: '#ffffff', emissiveMap: ballTex, emissiveIntensity: .35 })); ball.castShadow = true; scene.add(ball);
  const TN = 16, tg = new THREE.BufferGeometry(), tpos = new Float32Array(TN * 6), trail = []; tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); { const c = new Float32Array(TN * 8), ix = []; for (let i = 0; i < TN; i++) { const a = (1 - i / (TN - 1)) ** 1.6 * .5; c.set([1, 1, 1, a, 1, 1, 1, a], i * 8); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } tg.setAttribute('color', new THREE.BufferAttribute(c, 4)); tg.setIndex(ix); }
  const tail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); tail.frustumCulled = false; scene.add(tail);
  const puffT = paint(64, 64, g => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(222,196,146,.9)'); r.addColorStop(1, 'rgba(222,196,146,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), puffs = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false, opacity: 0 })); s.t = 9; scene.add(s); return s; });
  const puff = (x, y, z, n = 4, v = 1) => { for (const s of puffs) if (s.t > .6 && n-- > 0) { s.t = 0; s.position.set(x, y, z); s.v = [(random() - .5) * 1.4 * v, random() * .9 * v, (random() - .3) * 1.4 * v]; } };
  const flat = (w, h, draw, px = 256) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: paint(px, Math.round(px * h / w), draw), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false, toneMapped: false })); m.renderOrder = 3; m.visible = false; scene.add(m); return m; };
  const mark = flat(.86, 1.5, (g, w, h) => { g.strokeStyle = '#ffd84a'; g.lineWidth = 16; g.beginPath(); g.ellipse(w / 2, h / 2, w * .42, h * .42, 0, 0, 7); g.stroke(); g.fillStyle = '#ffd84a55'; g.fill(); g.strokeStyle = '#17161a'; g.lineWidth = 6; g.beginPath(); g.ellipse(w / 2, h / 2, w * .47, h * .47, 0, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(w / 2, h / 2, 22, 38, 0, 0, 7); g.fill(); });
  const arrow = flat(1.5, 7.5, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffd84a00'); q.addColorStop(.35, '#ffd84acc'); q.addColorStop(1, '#ffd84a'); g.fillStyle = q; g.beginPath(); g.moveTo(w * .36, 0); g.lineTo(w * .64, 0); g.lineTo(w * .64, h * .78); g.lineTo(w * .96, h * .78); g.lineTo(w / 2, h); g.lineTo(w * .04, h * .78); g.lineTo(w * .36, h * .78); g.fill(); }, 128); arrow.geometry.translate(0, 0, 4.9);
  const ring = (r, c, w) => { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 9; m.visible = false; scene.add(m); return m; }, r0 = ring(.34, '#ffffff', .035), r1 = ring(.34, '#ffd84a', .04);
  const spots = new THREE.InstancedMesh(new THREE.CircleGeometry(.055, 10).rotateX(-PI / 2).scale(1, 1, 1.9), new THREE.MeshBasicMaterial({ color: '#5c4524', transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 40); spots.renderOrder = 2; spots.count = 0; scene.add(spots); let spotN = 0; const m4 = new THREE.Matrix4();

  // ---------------------------------------------------------------- time: waits that run on the game's clock
  let waits = [], now = 0; const until = f => new Promise(r => waits.push({ f, r })), sleep = s => { const e = now + s; return until(() => now >= e); };
  const tapped = () => { const p = input.pressed; return p[' '] || p.enter || p.tap || p.mouse || p.g || p.escape_; }, rest = s => { const e = now + s, b = now + .6; return until(() => now >= e || now > b && tapped()); }; // can be skipped
  // ---------------------------------------------------------------- cameras
  const tmp2 = V();
  const C = { p: V(0, 8, 42), l: V(0, 1, -9), f: 19, tp: V(), tl: V(), tf: 19, k: 5, fn: null, t: 0, cut: true, shake: 0, alt: 0, sx: 0, sy: 0 };
  const view = (fn, cut = true) => { if (demo) return; C.fn = fn; C.t = 0; C.cut = cut; };
  const TV = () => { if (C.alt && I?.user) { C.tp.set(-.55 * (B?.m || 1), 2.75, -15.2); C.tl.set(.05, .7, 6); C.tf = 40; } else { C.tp.set(0, 7.0, 36); C.tl.set(0, .75, -6.9); C.tf = 17; } C.k = 4; };
  const BOWLV = () => { C.tp.set(.3, 6.2, 29); C.tl.set(0, .45, -6.3); C.tf = 19.5; C.k = 4; };
  const orbit = (x, y, z, r, h, a, w = .1, f = 26) => t => { const b = a + t * w; C.tp.set(x + sin(b) * r, h, z + cos(b) * r); C.tl.set(x, y, z); C.tf = f; C.k = 6; };
  const portrait = (m, { side = 1, r = 3.6, h = 1.55, y = 1.38, f = 27, w = .07, from = .5 } = {}) => t => { const b = m.yaw + side * (from + t * w), q = m.h.at('chest', C.tl); C.tp.set(q.x + sin(b) * r, h, q.z + cos(b) * r); C.tl.y = y; C.tf = f; C.k = 9; };
  const stands = (a, y = 9) => t => { const b = a + t * .05; C.tp.set(sin(b) * 40, 6, cos(b) * 40); C.tl.set(sin(b + .1) * 76, y + t * .8, cos(b + .1) * 76); C.tf = 24; C.k = 6; };
  function follow(vx, vz, high) { // like television: pan and zoom from one end; balls hit back over the bowler are seen from the other end
    const n = hypot(vx, vz) || 1, ux = vx / n, uz = vz / n, rev = uz > .28, px = -ux * (rev ? 9 : 5), w = high ? 14 : 11;
    return t => { const b = ball.position; if (rev) C.tp.set(px + b.x * .12, 6.4 + b.y * .1, -28); else C.tp.set(px * min(1, t) + b.x * .22, 7.4 + b.y * .06, 34 - min(10, t * 4)); const d = max(9, hypot(b.x - C.tp.x, b.y - C.tp.y, b.z - C.tp.z)); C.tl.set(b.x + ux * 1.5, max(.6, b.y * .82), b.z + uz * 1.5); const h = B?.hit, q = h?.pl?.p; if (q && h.pl.t > .9) { const k = smooth(-1.25, -.35, B.T - h.t0 - h.pl.t) * (B.path.pts ? 1 : 0); C.tl.lerp(tmp2.set(q.x * B.m, max(1, q.y * .8), q.z), k * .8); } C.tf = clamp(2 * atan2(w * .5 + 1.2, d) / D2R, 9, 34); C.k = rev ? 9 : 5 + t * 2; };
  }
  function film_(dt) {
    C.t += dt; C.fn?.(C.t, dt); const k = C.cut ? 1 : 1 - Math.exp(-C.k * dt); C.cut = false; C.p.lerp(C.tp, k); C.l.lerp(C.tl, k); C.f += (C.tf - C.f) * k; C.shake *= Math.exp(-dt * 6);
    camera.position.copy(C.p); if (C.shake > .002) camera.position.add(V((random() - .5) * C.shake, (random() - .5) * C.shake, 0)); camera.lookAt(C.l); const tallS = camera.aspect < .8; camera.fov = tallS ? min(75, C.f * 1.22) : C.f; const w = innerWidth, h = innerHeight; if (C.sx || C.sy) camera.setViewOffset(w, h, C.sx * w, C.sy * h, w, h); else if (tallS) camera.setViewOffset(w, h, 0, h * .085, w, h); else if (camera.view) camera.clearViewOffset(); camera.updateProjectionMatrix();
    camera.updateMatrixWorld(); const px = innerHeight / (2 * Math.tan(camera.fov * D2R / 2)); for (const m of all) m.h.detail(m.h.g.position.distanceTo(C.p) > 1.8 * px / 230 ? 1 : 0);
  }

  // ---------------------------------------------------------------- the recorder for replays
  const REC = { cap: lite ? 420 : 720, n: 0, t: new Float32Array(lite ? 420 : 720), buf: null, w: 0, on: false, list: [] }; let rep = null; const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
  function recStart() { REC.list = [...all]; REC.w = 5 + 60 + REC.list.length * (3 + 126); const need = REC.w * REC.cap; if (!REC.buf || REC.buf.length < need) REC.buf = new Float32Array(need); REC.n = 0; REC.on = true; }
  function recTick(t) { if (!REC.on || REC.n >= REC.cap) return; let k = REC.n * REC.w; const b = REC.buf; REC.t[REC.n++] = t; b[k++] = ball.position.x; b[k++] = ball.position.y; b[k++] = ball.position.z; b[k++] = B.glow || 0; b[k++] = 0; for (const m of st.pieces) { b[k++] = m.position.x; b[k++] = m.position.y; b[k++] = m.position.z; b[k++] = m.rotation.x; b[k++] = m.rotation.y; b[k++] = m.rotation.z; }
    for (const m of REC.list) { b[k++] = m.x; b[k++] = m.z; b[k++] = m.yaw; for (const n of m.h.bones) { const p = n.position, q = n.quaternion; b[k++] = p.x; b[k++] = p.y; b[k++] = p.z; b[k++] = q.x; b[k++] = q.y; b[k++] = q.z; b[k++] = q.w; } } }
  function recShow(t) {
    let i = 0; while (i < REC.n - 2 && REC.t[i + 1] < t) i++; const a = REC.t[i], u = clamp((t - a) / max(1e-4, REC.t[i + 1] - a), 0, 1), b = REC.buf, k = i * REC.w, j = k + REC.w, L = x => b[k + x] + (b[j + x] - b[k + x]) * u; ball.position.set(L(0), L(1), L(2)); st.glow(b[k + 3]);
    let x = 5; for (const m of st.pieces) { m.position.set(L(x), L(x + 1), L(x + 2)); m.rotation.set(L(x + 3), L(x + 4), L(x + 5)); x += 6; }
    for (const m of REC.list) { const dy = b[j + x + 2] - b[k + x + 2]; m.h.g.position.set(L(x), 0, L(x + 1)); m.h.g.rotation.y = b[k + x + 2] + atan2(sin(dy), cos(dy)) * u; x += 3; for (const n of m.h.bones) { n.position.set(L(x), L(x + 1), L(x + 2)); Q1.fromArray(b, k + x + 3); Q2.fromArray(b, j + x + 3); n.quaternion.slerpQuaternions(Q1, Q2, u); x += 7; } }
  }
  async function replay(from, to, rate, cam) { // rate: a number or f(time)
    if (REC.n < 20 || dead || demo) return; REC.on = false; from = max(from, REC.t[0]); to = min(to, REC.t[REC.n - 1]); H.replay(true); H.vis(false); view(cam); trail.length = 0; rep = { t: from, to, rate }; const b = now + .3; await until(() => rep.t >= to || now > b && tapped()); rep = null; for (const m of REC.list) if (all.includes(m)) { m.set(); m.h.tick(0); } H.replay(false); H.vis(true); trail.length = 0;
  }

  // ---------------------------------------------------------------- where the ball is
  const pathAt = out => { const p = B.path; if (p.hand) return p.hand.h.palm(p.s || 'R', out); if (p.pts) { const q = K.at(p.pts, B.T - p.t0); return out.set(q.x * B.m, q.y, q.z); } if (p.a) { const k = clamp((B.T - p.t0) / p.dur, 0, 1); out.lerpVectors(p.a, p.b, k); out.y += p.h * 4 * k * (1 - k); return out; } return out.copy(p.still); };
  const on = (t, f) => { const e = B.ev; let i = e.length; while (i && e[i - 1].t > t) i--; e.splice(i, 0, { t, f }); };
  const xzAt = (pts, z) => { for (let i = 1; i < pts.length; i++) if (pts[i].z <= z) { const a = pts[i - 1], b = pts[i], k = (a.z - z) / (a.z - b.z || 1); return { t: mixn(a.t, b.t, k), x: mixn(a.x, b.x, k), y: mixn(a.y, b.y, k), z }; } return { ...pts[pts.length - 1] }; };

  // ---------------------------------------------------------------- setting a ball up
  const SC = () => I.sc, striker = () => bats[SC().st], other = () => bats[1 - SC().st], who = (k = SC().st) => TM[I.bt].men[SC().pair[k]], bowlerP = () => TM[I.bl].men[I.bowler];
  function newField(kind = I.kind) { I.kind = kind; I.F = K.field(kind); }
  function setUp() { // everyone to their places for the next ball
    const s = who(), m = s.left ? -1 : 1, spin = bowlerP().type === 'spin'; B = { m, T: -99, ev: [], path: { hand: crew[0] }, spin, slow: 1, free: I.free, no: false, slide: null, hit: null, shot: null, over: false, log: {} }; F = I.F.map(f => ({ ...f })); F[1].z = spin ? -11.9 : -17.6; st.reset(); B.glow = 0; ball.visible = true;
    F.forEach((f, i) => { if (!i) return; crew[i].put(f.x * m, f.z).face(m * K.BAT.x, K.BAT.z).play(i === 1 ? CLIP.crouch : abs(f.z + 15) < 1.6 ? CLIP.ready : pick([CLIP.idle, CLIP.hips, CLIP.idle]), 0, { t: random() * 9 }); });
    const v = spin ? 3.5 : 6.5, ru = spin ? 1.2 : 1.75; B.ru = ru; B.rz = 8.75 + off.z; B.rx = -.35 + off.x; crew[0].put(B.rx, B.rz + v * (ru - .32), PI).play(CLIP.idle, 0); B.v = v;
    striker().put(K.BAT.x * m, K.BAT.z, 0).play(CLIP.stance, 0, { t: random() * 3 }); other().put(1.42, 9.35, PI).play(CLIP.lean, 0, { t: random() * 4 }); ump.put(.72, 12.9, PI).play(CLIP.umpire, 0); leg.put(m * 19.5, -9.6, -m * PI / 2).play(CLIP.umpire, 0); st.focus(0, -4); trail.length = 0; r0.visible = r1.visible = false;
  }
  let off = V(); // where the bowling hand is at the moment of release, from the start of the leap
  function measure(m) { m.put(0, 0, PI).play(CLIP.bowl, 0, { t: CLIP.bowl.release }); m.h.tick(0); const p = m.h.palm('R'); off = V(-p.x, 0, -p.z); }

  // the ball b is on its way: run-up, leap, release at T = 0
  function bowl(b) {
    B.b = b; const d = B.del = K.delivery({ ...b, rx: -.35 * B.m }), me = crew[0]; B.no = !!b.no; B.T = -(B.ru + K_LEAP); B.ts = xzAt(d.pts, K.STUMPS).t; recStart(); REC.on = false; ball.visible = true;
    me.go(B.rx, B.rz, { dur: B.ru, ease: 0, fade: .3 }); on(-K_LEAP, () => { me.put(B.rx, B.rz, PI).play(CLIP.bowl, .09); }); on(CLIP.bowl.end - K_LEAP, () => { me.absorb(CLIP.bowl.travel).play(CLIP.ready, .3); });
    for (let i = 2; i < 11; i++) if (abs(F[i].z + 15) > 1.6) { const c = crew[i], f = F[i], w = c.yaw, k = f.deep ? 2.4 : 1.5; on(-B.ru - .3 + random() * .3, () => { c.go(c.x + sin(w) * k, c.z + cos(w) * k, { dur: B.ru + .5, fade: .3, then: () => c.play(CLIP.ready, .25) }); }); }
    on(-.75, () => { ump.play(CLIP.stoop, .4); leg.play(CLIP.stoop, .4); other().go(1.42, 7.7, { dur: 1.3, bat: true, then: () => other().play(CLIP.lean, .3) }); }); on(-.42, () => { striker().play(CLIP.backlift, .12); REC.on = true; });
    on(0, () => { B.path = { pts: d.pts, t0: 0 }; sf()?.card?.(); st.cheer(.22, 1.2); B.log.kmh = Math.round(b.v * 5.4); if (I.user && LV.ring) { mark.position.set(b.bx * B.m, .012, b.bz); mark.visible = true; } });
    if (d.bounce) on(d.bounce.t, () => { snd.thud(.25); puff(d.bounce.x * B.m, .05, d.bounce.z, 4); m4.makeTranslation(d.bounce.x * B.m, .009, d.bounce.z); spots.setMatrixAt(spotN++ % 40, m4); spots.count = min(40, spotN); spots.instanceMatrix.needsUpdate = true; });
    // nothing hit it: stumps, pads or the keeper
    on(B.ts, () => { if (!B.hit && !B.over) passed(); });
    const kz = crew[1].z + .45, kp = xzAt(d.pts, kz); B.kp = kp; on(kp.t - .34, () => { if (!B.hit && !B.over && !B.gone) { crew[1].play(kp.y > 1 ? CLIP.catchHigh : CLIP.catchLow, .2); crew[1].h.reach(V(kp.x * B.m, max(.12, kp.y), kz), 1); slideTo(crew[1], kp.x * B.m, .3); } }); on(kp.t, () => { if (!B.hit && !B.gone) { B.path = { hand: crew[1] }; snd.catch(); } });
  }
  const K_LEAP = CLIP.bowl.release; const slides = new Map(); function slideTo(m, x, dur) { slides.set(m, { x0: m.x, x, t: 0, dur }); }

  // ---------------------------------------------------------------- the stroke
  function swing(kind, dir, e = B.T + K.SWING - B.del.tc) {
    if (B.shot || B.over) return; const d = B.del, me = striker(), wide = d.wide && abs(d.cx) > 1.3, s = K.shot({ e, kind, dir, del: d, win: LV.win * (kind === 'def' ? 1.35 : 1) * (I.user ? 1 : 1 / LV.win) }); if (wide) s.g = 'miss'; B.shot = { ...s, e, t: B.T };
    const M = MEET[s.clip], at = xzAt(d.pts, K.BAT.z + M[1]), rx = clamp(at.x - M[0], K.BAT.x - .75, K.BAT.x + .85); let rem = K.SWING, sp = 1, t0 = 0;
    if (s.g !== 'miss') { rem = max(.034, at.t - B.T); sp = clamp(K.SWING / rem, .7, 1.7); t0 = K.SWING - rem * sp; B.hitAt = min(B.T + rem, B.ts - .002); on(B.hitAt, () => { me.h.speed = 1; contact(B.shot); }); }
    me.play(BATTING[s.clip], .05, { t: t0, speed: sp }); slideTo(me, rx * B.m, max(.05, rem)); mark.visible = r0.visible = r1.visible = arrow.visible = false; sf()?.card?.();
    if (I.user) { const c = s.g === 'ok' ? TIME.ok[1] : TIME[s.g][1]; H.call(kind === 'def' ? 'ডিফেন্স' : s.name, timing(s.g, e), c, 1500); }
  }
  function contact(s) {
    const p = pathAt(V()), m = B.m, d = B.del, q = s.g === 'perfect' ? 1 : s.g === 'good' ? .8 : .55; if (B.over) return;
    if (s.on) { snd.nick(); B.path = { a: p.clone(), b: V(0, .32, K.STUMPS), t0: B.T, dur: .13, h: 0 }; B.gone = true; on(B.T + .13, () => wicket('bowled')); B.hit = { on: true }; return; }
    s.kind === 'def' ? snd.thud(.4) : s.g === 'edge' ? snd.nick() : snd.crack(q); if (s.g === 'perfect' && s.kind !== 'def') { C.shake = s.kind === 'loft' ? .16 : .08; B.slow = .55; on(B.T + .05, () => { B.slow = 1; }); }
    const L = { ...s.launch, x: p.x * m, y: clamp(p.y, .18, 1.8), z: p.z }, fl = K.flight(L), now_ = crew.map((c, i) => ({ ...F[i], x: (i ? c.x : -.5) * m, z: i ? c.z : 7 })), pl = K.plan(fl, now_, { catchP: I.user ? LV.catchP : .9 }), t0 = B.T;
    if (pl.caught && (B.free || B.no)) { pl.caught = false; pl.saved = true; pl.at = pl.t; pl.t += .3; pl.end = 1; pl.throwT = .4 + hypot(pl.p.x, pl.p.z - K.STUMPS) / 27; pl.back = pl.t + pl.throwT; pl.runs = 0; }
    B.hit = { s, fl, pl, t0, runs: pl.bound || pl.caught ? 0 : pl.runs, back: pl.back, extra: false }; B.path = { pts: fl.pts, t0 }; { const f = follow(L.vx * m, L.vz, s.kind === 'loft'), rev = L.vz / hypot(L.vx, L.vz) > .28; if (s.kind === 'def' || hypot(L.vx, L.vz) < 6) { /* stays with the pitch */ } else if (rev) on(t0 + .24, () => view(f, true)); else view(f, false); }
    st.cheer(pl.bound === 6 ? .8 : s.kind === 'loft' ? .6 : pl.bound ? .5 : .28, 2.5); if (s.kind === 'loft') snd.roar(.5);
    for (const q of fl.pts) if (!q.air && q.y < .05) { on(t0 + q.t, () => { if (B.path.pts === fl.pts) { snd.thud(.12); puff(q.x * m, .05, q.z, 2, .6); } }); break; }
    field(pl, t0, fl); if (!pl.bound && !pl.caught) { if (!I.user && !AUTO_RISK) botRuns(pl); if (I.user && !pl.saved && pl.runs < 3 && pl.t > .7) { const q = K.risk(pl.runs + 1, pl.back); on(t0 + .25, () => H.runBtn(true, () => more(), q)); on(t0 + pl.t, () => H.runBtn(false)); } if (B.hit.runs) legs(0); else on(t0 + .7, () => { if (!B.hit.running) striker().play(CLIP.idle, .5); }); }
    if (pl.caught) { on(t0 + min(1.1, pl.t * .5), () => { if (!B.over) { striker().go(-1.2, -5.5, { v: 4.2, bat: true }); other().go(1.42, 4.5, { v: 4, bat: true }); } }); on(t0 + pl.t, () => wicket(pl.who === 1 ? 'behind' : 'caught')); }
    else if (pl.bound) on(t0 + pl.t, () => finish({ runs: pl.bound, bound: pl.bound })); else endSoon();
  }
  const AUTO_RISK = false; const doneAt = () => B.hit.t0 + max(B.hit.back, B.hit.runs ? K.need(B.hit.runs) : 0) + .3; function endSoon() { on(doneAt(), () => { if (B.over) return; if (B.T < doneAt() - .02) return endSoon(); finish({ runs: B.hit.runs, bound: 0 }); }); }

  // the fielding side at work. pl is in the batter's own space: x * m is the world
  function field(pl, t0, fl) {
    const m = B.m, keep = crew[1], bwl = crew[0]; if (pl.who !== 1 && !(demo && C.keep)) on(t0 + .25, () => { keep.go(-.35, -10.95, { v: B.spin ? 3 : 5, then: () => keep.face(0, 0).play(CLIP.ready, .2) }); }); if (pl.who !== 0) on(t0 + max(.35, CLIP.bowl.end - K_LEAP + .05 - B.T), () => { bwl.go(-.5, 10.8, { v: 4.6, then: () => bwl.face(ball.position.x, ball.position.z).play(CLIP.ready, .2) }); });
    const goal = pl.p ? pl.p : fl.pts.find(p => p.over) || fl.pts[fl.pts.length - 1], gx = goal.x * m, gz = goal.z, near = crew.map((c, i) => ({ c, i, d: hypot(c.x - gx, c.z - gz) })).filter(q => q.i > 1 && q.i !== pl.who).sort((a, b) => a.d - b.d);
    if (pl.who == null) { near.slice(0, 2).forEach(({ c, d }, k) => { const f = max(.2, 1 - (k ? 9 : 2.5) / d), n = 60.2 / max(60.2, hypot(gx, gz)); on(t0 + .35 + k * .1, () => c.go(mixn(c.x, gx * n, f), mixn(c.z, gz * n, f), { v: 7.2, then: () => c.play(k ? CLIP.hips : CLIP.sad, .4) })); }); return; }
    near.slice(0, 2).forEach(({ c, d }) => { if (d > 6) on(t0 + .5, () => c.go(mixn(c.x, gx, .4), mixn(c.z, gz, .4), { v: 5, then: () => c.play(CLIP.ready, .3) })); });
    const c = crew[pl.who], f = F[pl.who], q = V(gx, goal.y, gz), ta = t0 + (pl.at ?? pl.t), low = goal.y < 1.15, react = min(f.react * .8, (ta - t0) * .45); let ux = gx - c.x, uz = gz - c.z; if (pl.who === 0) { ux = gx + .5; uz = gz - 7; } const d = hypot(ux, uz) || 1; ux /= d; uz /= d;
    const lead = pl.dive ? .33 : .16, gap = pl.dive ? 1.75 : pl.caught ? .28 : .42, tx = gx - ux * min(gap, d), tz = gz - uz * min(gap, d), start = max(t0 + react, pl.who === 0 ? CLIP.bowl.end - K_LEAP + .02 : 0), dur = ta - lead - start;
    const take = () => { c.face(...(pl.dive ? [c.x + ux, c.z + uz] : low && !pl.caught ? [c.x + ux * .6 + (ball.position.x - c.x) * .4, c.z + uz * .6 + (ball.position.z - c.z) * .4] : [ball.position.x - (fl.pts[1].x - fl.pts[0].x) * m * 40, ball.position.z - (fl.pts[1].z - fl.pts[0].z) * 40])); c.play(pl.dive ? CLIP.dive : low ? (pl.caught ? CLIP.catchLow : CLIP.pick) : CLIP.catchHigh, .12); c.h.reach(q, 1); };
    if (hypot(tx - c.x, tz - c.z) > .3 && dur > .12) { on(start, () => c.go(tx, tz, { dur, then: null })); } on(ta - lead, take);
    on(ta, () => { if (B.over) return; if (pl.dropped) { snd.groan(.5); B.path = { a: q.clone(), b: V(gx + ux * .9, .05, gz + uz * .9), t0: B.T, dur: .5, h: .5 }; H.say(pick(SAY.drop)); H.call('ক্যাচ মিস!', '', '', 1600); on(B.T + .45, () => c.play(CLIP.pick, .2)); on(ta + .75, () => { B.path = { hand: c }; }); } else { B.path = { hand: c }; pl.caught || pl.saved ? snd.catch() : snd.thud(.15); if (pl.dive) puff(q.x, .1, q.z, 5, 1.2); } });
    if (pl.caught) return;
    on(t0 + pl.t, () => { // pick and throw; the arrival time may have moved if the batters stole a run
      const h = B.hit, e = pl.end, back = t0 + h.back, dst = V(e < 0 ? -.05 : .05, h.ro ? .45 : .95, e * 10.06 + (h.ro ? 0 : e * .55)), dist = hypot(c.x - dst.x, c.z - dst.z), fly = max(.12, dist / 27), rec = e < 0 ? keep : bwl; if (pl.dive) c.absorb(1.35);
      if (rec === c || dist < 2.5) { c.face(dst.x, dst.z, 9); if (h.ro) on(back - .3, () => c.go(dst.x - ux * .4, dst.z, { dur: .3 })); if (h.ro) on(back, () => { B.path = { still: dst.clone() }; }); return; }
      const rel = max(B.T + .2, back - max(fly, min(1.6, fly * 1.25))); c.face(dst.x, dst.z, 12); on(rel - .2, () => { c.face(dst.x, dst.z).play(CLIP.throw, .1); }); on(rel, () => { const du = max(.1, back - B.T); B.path = { a: c.h.palm('R'), b: dst, t0: B.T, dur: du, h: min(6, 9.8 * du * du / 8) }; }); on(back - .3, () => { if (!h.ro) { rec.halt().face(c.x, c.z).play(CLIP.catchHigh, .2); rec.h.reach(dst, 1); } }); on(back, () => { if (!B.over && !h.ro) { B.path = { hand: rec }; snd.catch(); } });
    });
  }
  // running between the wickets, one leg at a time
  function legs(i) {
    const h = B.hit, s = striker(), n = other(), t0 = h.t0, a = t0 + (i ? K.FIRST + (i - 1) * K.RUN + .1 : .2); h.running = true; const b = () => t0 + (h.ro && i === h.runs - 1 ? h.back + .28 : K.need(i + 1)), z = i % 2 ? -1 : 1;
    on(max(a, B.T), () => { const go = (p, x, zz) => p.go(x, zz * 9.0, { dur: max(.6, b() - B.T), bat: true, ease: .35, fade: .2 }); go(s, -1.35 * B.m * 1, z); go(n, 1.42 * B.m, -z); h.leg = i; on(b(), () => { if (B.over && !h.ro) return; if (i + 1 < h.runs) legs(i + 1); else for (const [p, zz] of [[s, z], [n, -z]]) p.go(p.x, zz * 11.4, { dur: .75, bat: true, fade: .1, then: () => p.play(CLIP.lean, .35) }); }); });
  }
  function more(sure) { // steal one more run than is safe
    const h = B.hit; if (!h || h.on || h.extra || h.pl.bound || h.pl.caught || h.pl.saved || h.runs >= 3 || B.over || B.T > h.t0 + h.pl.t) return false; const n = h.runs + 1, out = sure ?? random() < K.risk(n, h.back); h.extra = true; h.runs = n; if (out) { h.back = max(h.back, K.need(n) - .16); h.ro = true; on(h.t0 + h.back, () => runOut()); } else h.back = max(h.back, K.need(n) + .05);
    if (!h.running) legs(0); if (I.user) { H.runBtn(false); H.call('আরেক রান!', '', '', 900); } return true;
  }
  function botRuns(pl) { const r = K.risk(B.hit.runs + 1, B.hit.back); if (B.hit.runs < 3 && random() < (r < .3 ? .4 : r < .6 ? .10 : .015) * (.6 + I.aggr)) more(); }
  function runOut() { if (B.over) return; const h = B.hit, e = h.pl.end; B.glow = st.knock(e, e * -2.5, (random() - .5) * 3); snd.rattle(); B.path = { a: V(.05, .45, e * 10.06), b: V(1.2, .05, e * 10.06 - e * 2), t0: B.T, dur: .5, h: .2 }; wicket('runout'); }

  // the ball beat the bat
  function passed() {
    const d = B.del, r = K.beaten(d, { free: B.free || B.no, pad: !B.shot || B.shot.g === 'miss' }), m = B.m, clean = (B.free || B.no) && d.stumps;
    if (r === 'bowled' || clean) { B.glow = st.knock(-1, -d.v * .5, d.sx * 6 * m, Math.round(clamp(d.sx * m / .095, -1, 1)) + 1); B.gone = true; snd.rattle(); B.slow = .5; on(B.T + .25, () => { B.slow = 1; }); B.path = { a: V(d.sx * m, d.sy, K.STUMPS), b: V(d.sx * m + (random() - .5) * 2, .05, -15.5), t0: B.T, dur: .7, h: .25 }; if (r === 'bowled') return wicket('bowled'); return on(B.T + .9, () => finish({ runs: 0, bound: 0 })); }
    if (r === 'lbw') { B.gone = true; snd.thud(.6); B.path = { a: V(d.cx * m, max(.2, d.cy), -8.8), b: V(d.cx * m - .8, .05, -7.6), t0: B.T, dur: .5, h: .25 }; for (const i of [0, 1, 2, 3]) crew[i].play(CLIP.appeal, .2); B.over = true; st.cheer(.7, 3); snd.roar(.45); H.say('জোরালো আবেদন! আম্পায়ার ভাবছেন…', 2200); on(B.T + .55, () => view(portrait(ump, { r: 4.4, h: 1.7, y: 1.55, f: 24, w: .02, from: .22 }))); on(B.T + 1.5, () => ump.play(CLIP.out, .1)); on(B.T + 2.2, () => { B.over = false; wicket('lbw', true); }); return; }
    if (r === 'wide') { on(B.T + .35, () => { ump.play(CLIP.wide, .15); finish({ runs: 0, wide: true }); }); return; }
    if (abs(d.sx) < .5 && B.shot) { snd.groan(.35); st.cheer(.4, 1); } on(B.kp.t + .25, () => finish({ runs: 0, bound: 0, beat: !!B.shot }));
  }
  let over_ = null; const finish = r => { if (B.over) return; B.over = true; over_?.(r); }; const wicket = (how, slow) => { if (B.over) return; B.over = true; B.outAt = B.T; over_?.({ runs: how === 'runout' ? B.hit.runs - 1 : 0, bound: 0, out: how, slow }); };

  // ---------------------------------------------------------------- the picture, every frame
  const tmp = V(), aim = { x: 0, z: 1, t: 0 }; let drag = false, moved = -9;
  const canvas = el.querySelector('canvas.view'), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundAt = (x, y, out) => { ray.setFromCamera(ndc.set(x, y), camera); const r = ray.ray; if (r.direction.y > -.004) return out.copy(r.origin).addScaledVector(r.direction, 200).setY(0); return out.copy(r.origin).addScaledVector(r.direction, -r.origin.y / r.direction.y); };
  const down = e => { drag = true; if (I?.marking) groundAt(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1, tmp) && I.marking(tmp.x, tmp.z); }, mv = e => { if (e.pointerType === 'mouse') moved = now; if (I?.marking && (drag || e.pointerType === 'mouse')) { groundAt(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1, tmp); I.marking(tmp.x, tmp.z); } }, upp = () => { drag = false; }; canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', mv); addEventListener('pointerup', upp);
  function wish(dt) { // which way the batter wants to hit: keys and joystick as seen on the screen, or the mouse on the grass
    const q = stick(input), n = hypot(q.x, q.y), s = C.alt ? -1 : 1; if (n > .25) { aim.x = q.x / n * s; aim.z = -q.y / n * s; aim.t = .5; } else if (now - moved < 5 && !touch) { groundAt(input.mouse.x, input.mouse.y, tmp); const dx = tmp.x - striker().x, dz = tmp.z - K.BAT.z, d = hypot(dx, dz); if (d > 1.2) { aim.x = dx / d; aim.z = dz / d; } } else if ((aim.t -= dt) < 0) { aim.x = 0; aim.z = 1; } return aim;
  }
  const inStand = p => { const r = hypot(p.x, p.z); return r > 68.6 && p.y < (r < 82 ? 2.7 + (r - 68.6) * .58 : 15.2 + (r - 82.2) * .8); }; // a six ends among the people
  function step(dt) {
    const g = dt * (B?.slow || 1); for (const [m, s] of slides) { s.t += g; const u = min(1, s.t / s.dur); if (!m.moving) m.x = mixn(s.x0, s.x, u); if (u >= 1) slides.delete(m); }
    if (B && B.T > -90) { B.T += g; while (B.ev.length && B.ev[0].t <= B.T) B.ev.shift().f(); }
    if (I?.user && B?.del && !B.shot && !B.over && B.T > -.1 && B.T < B.ts) { const p = input.pressed, w = wish(dt), kind = p[' '] || p.j || p.g || p.mouse ? 'ground' : p.l || p.k || p.shift || p.lf || p.mouse2 ? 'loft' : p.x || p.d_ || p.df ? 'def' : null; if (AUTO || import.meta.env.DEV && globalThis.crkPlan) autoBat(); else if (kind && B.T > .06) swing(kind, [w.x * B.m, w.z]); }
    if (!I?.user && B?.bot && !B.shot && !B.over && B.T >= B.bot.t) { const q = B.bot; B.bot = null; if (!q.leave) swing(q.kind, q.dir, q.e); }
    if (B?.hit && I.user && (input.pressed.r || input.pressed.run)) more();
    for (const m of all) m.step(g); if (B) { pathAt(ball.position); if (B.lost || B.hit?.pl?.bound && inStand(ball.position)) { B.lost ||= ball.position.clone(); ball.position.copy(B.lost); ball.visible = false; } recTick(B.T); }
    if (I?.user && B && !B.shot && !B.over && B.phase !== 'off') { const w = wish(0); arrow.visible = true; arrow.position.set(striker().x, .03, K.BAT.z + .3); arrow.rotation.y = atan2(w.x, w.z); arrow.material.opacity = .8; } else arrow.visible = false;
    if (I?.user && B?.del && !B.shot && !B.over && LV.ring && B.T > .02 && B.T < B.del.tc) { const d = B.del, k = max(0, d.tc - K.SWING - B.T); r0.position.set(d.cx * B.m, clamp(d.cy, .3, 1.6), K.CONTACT + .4); r1.position.copy(r0.position); r0.quaternion.copy(camera.quaternion); r1.quaternion.copy(camera.quaternion); r1.scale.setScalar(1 + k * 3.6); r1.material.opacity = clamp(1.15 - k * 1.1, .25, 1); r0.visible = r1.visible = true; r1.material.color.set(k < .05 ? '#3fe07a' : '#ffd84a'); } else r0.visible = r1.visible = false;
  }
  function autoBat() { if (!B.auto) { const q = globalThis.crkPlan || K.botBat(B.del, F, { level: 1, aggr: .5 }); B.auto = { ...q, t: B.del.tc - K.SWING + q.e }; } if (B.T >= B.auto.t && !B.auto.leave) swing(B.auto.kind, B.auto.dir); }
  function drawTail() { // a soft streak behind a fast ball
    const b = ball.position; trail.unshift(b.clone()); if (trail.length > TN) trail.length = TN; const fast = trail[1] ? trail[0].distanceTo(trail[1]) : 0; tail.visible = trail.length > 3 && fast > .06 && fast < 5 && camera.position.distanceTo(b) > (rep ? 12 : 7); if (!tail.visible) return; for (let i = 0; i < TN; i++) { const p = trail[min(i, trail.length - 1)], q = trail[min(i + 1, trail.length - 1)], r = trail[max(0, min(i, trail.length - 1) - 1)]; tmp.subVectors(r, q).cross(V().subVectors(camera.position, p)).normalize().multiplyScalar(.036 * (1 - i / TN)); tpos.set([p.x + tmp.x, p.y + tmp.y, p.z + tmp.z, p.x - tmp.x, p.y - tmp.y, p.z - tmp.z], i * 6); } tg.attributes.position.needsUpdate = true;
  }
  const mg = A.map.getContext('2d'); let mt = 0; function radar() {
    const w = 300, s = 142 / K.R, X = x => w / 2 + x * s, Z = z => w / 2 + z * s; mg.clearRect(0, 0, w, w); mg.fillStyle = '#1f6a2fdd'; mg.strokeStyle = '#ffffffcc'; mg.lineWidth = 5; mg.beginPath(); mg.arc(w / 2, w / 2, 146, 0, 7); mg.fill(); mg.stroke(); mg.strokeStyle = '#ffffff40'; mg.lineWidth = 2; mg.beginPath(); mg.ellipse(w / 2, w / 2, 27 * s, 38 * s, 0, 0, 7); mg.stroke(); mg.fillStyle = '#d8bd88'; mg.fillRect(X(-2), Z(-11), 4 * s, 22 * s);
    if (I?.user && B && !B.shot) { const w2 = aim; mg.fillStyle = '#ffd84a55'; mg.beginPath(); mg.moveTo(X(striker()?.x || 0), Z(-9)); const a = atan2(w2.x, w2.z); mg.lineTo(X(sin(a - .16) * 62), Z(-9 + cos(a - .16) * 62)); mg.lineTo(X(sin(a + .16) * 62), Z(-9 + cos(a + .16) * 62)); mg.fill(); }
    if (I) crew.forEach((c, i) => { if (!c) return; mg.fillStyle = i === 1 ? '#ffffff' : TM[I.bl].kit.shirt; mg.strokeStyle = '#fff'; mg.lineWidth = 2.5; mg.beginPath(); mg.arc(X(c.x), Z(c.z), 7, 0, 7); mg.fill(); mg.stroke(); }); for (const b of bats) { mg.fillStyle = '#17161a'; mg.beginPath(); mg.arc(X(b.x), Z(b.z), 5, 0, 7); mg.fill(); } if (B) { mg.fillStyle = '#fff'; mg.beginPath(); mg.arc(X(ball.position.x), Z(ball.position.z), 5, 0, 7); mg.fill(); }
  }
  A.loop((dt, t) => { for (let i = 1; i < FAST; i++) tick(dt, t); tick(dt, t); });
  function tick(dt, t) {
    now += dt; if (rep) { rep.t += dt * (typeof rep.rate === 'function' ? rep.rate(rep.t) : rep.rate); recShow(rep.t); } else step(dt); const go = []; waits = waits.filter(w => { if (!w.f()) return true; go.push(w.r); return false; }); for (const r of go) r();
    st.tick(rep ? 0 : dt * (B?.slow || 1), t); snd.tick(dt, st.excitement); for (const p of pets) p.g.pose(st.excitement > .45 ? 'win' : 'idle', t, 1); for (const s of puffs) { s.t += dt; const k = s.t / .55; s.material.opacity = k < 1 ? .5 * (1 - k) : 0; if (k < 1) { s.position.x += s.v[0] * dt; s.position.y += s.v[1] * dt; s.position.z += s.v[2] * dt; s.scale.setScalar(.14 + k * .65); } }
    film_(dt); const b = ball.position; drawTail(); ball.rotation.x -= dt * 24; const d = camera.position.distanceTo(b); ball.scale.setScalar(clamp(d / 34, .8, 2.4)); if (B && (B.hit || rep)) st.focus(clamp(b.x, -58, 58), clamp(b.z, -58, 58)); else if (C.fn && B?.look) st.focus(B.look.x, B.look.z); if ((mt += dt) > .05) { mt = 0; radar(); }
    if (input.pressed.c) turnCam();
  }

  // ---------------------------------------------------------------- the television side: score strip, big screens
  const ovs = n => `${floor(n / 6)}.${n % 6}`;
  function bug() {
    if (!I) return; const s = I.sc, t = TM[I.bt], b = bowlerP(), left = OV * 6 - s.balls, goal = I.goal ? `${bn(max(0, I.goal - s.runs))} রান চাই, ${bn(left)} বলে` : s.balls >= 6 ? `রান রেট ${bn((s.runs / s.balls * 6).toFixed(1))}` : ''; H.bug({ color: t.shirt, team: t.name, badge: face(t.char), runs: s.runs, wk: s.wk, ov: ovs(s.balls), overs: OV, free: I.free, bat: [0, 1].map(k => { const p = who(k); return { n: p.n, r: p.r, b: p.b, on: k === s.st }; }), bowler: b?.n || '', bw: b?.w || 0, br: b?.given || 0, over: I.over, goal });
    st.show((g, w, h) => { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 54px "Anek Bangla",sans-serif'; g.fillText(t.name, w / 2, 70); g.font = '400 210px "Lilita One","Anek Bangla",sans-serif'; g.fillText(`${bn(s.runs)}/${bn(s.wk)}`, w / 2, 230); g.font = '600 50px "Anek Bangla",sans-serif'; g.fillStyle = '#ffd84a'; g.fillText(I.goal ? `লক্ষ্য ${bn(I.goal)}` : `${bn(ovs(s.balls))} ওভার`, w / 2, 372); g.fillStyle = '#cfe0ff'; g.fillText(`${who(0).n} ${bn(who(0).r)}   ${who(1).n} ${bn(who(1).r)}`, w / 2, 450); });
  }
  const bigScreen = (a, b, c) => st.show((g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 250px "Lilita One","Anek Bangla",sans-serif'; g.fillText(a, w / 2, h * .42); g.font = '700 70px "Anek Bangla",sans-serif'; g.fillText(b, w / 2, h * .8); });
  // a Bengali voice reads the commentary if this device has one of its own (nothing is sent anywhere)
  let vo = null, talk = false; const findVoice = () => { vo = (globalThis.speechSynthesis?.getVoices?.() || []).find(v => v.localService && /^bn/i.test(v.lang)) || null; }; findVoice(); globalThis.speechSynthesis?.addEventListener?.('voiceschanged', findVoice);
  function say(k, ms = 2600) { const t = SAY[k] ? pick(SAY[k]) : k; H.say(t, ms); if (talk && vo) { const u = new SpeechSynthesisUtterance(t); u.voice = vo; u.rate = 1.08; u.volume = .9; speechSynthesis.cancel(); speechSynthesis.speak(u); } }
  function turnCam() { if (!I?.user) return; C.alt = C.alt ? 0 : 1; if (C.fn === TV) view(TV); }
  function side() { const l = []; if (I?.user) l.push(['ক্যামেরা', turnCam]); if (vo) l.push([talk ? 'ধারাভাষ্য: চালু' : 'ধারাভাষ্য: বন্ধ', () => { talk = !talk; side(); }]); H.side(l); }

  // ---------------------------------------------------------------- one ball from start to finish
  async function ballNow() {
    const first = I.seen < 2; I.seen++; setUp(); if (demo) scene_(); bug(); H.runBtn(false); view(I.user ? TV : BOWLV, true); let b; const lastB = I.last;
    if (I.user) {
      if (I.free) { H.call('ফ্রি হিট!', '', '', 1800); say('free'); } if (first) H.tip(touch ? 'বাঁয়ে <b>জয়স্টিক</b>: কোন দিকে মারবে · বৃত্তটা <b>ছোট হয়ে মিললে</b> ডানের বোতাম চাপো' : '<b>← → ↑ ↓</b> বা মাউস: দিক · <b>স্পেস</b>: মাটিতে · <b>L</b>: উঁচুতে · <b>X</b>: ঠেকাও · বৃত্ত মিললে চাপো', 9000);
      b = import.meta.env.DEV && globalThis.crkBall || K.botBowl({ pace: bowlerP().type === 'pace', level: LV.bot, aggr: .5 }); if (I.free) b.no = false; await sleep(first ? 1.6 : .5);
    } else {
      b = await aimBall(first); if (dead) return;
      const d = K.delivery({ ...b, rx: -.35 * B.m }), q = K.botBat(d, F, { level: LV.bot, aggr: I.aggr = want(), last: lastB, k: b.k, release: b.rel ?? 1 }); B.bot = { ...q, t: max(.05, d.tc - K.SWING + q.e) };
    }
    if (I.user) bowl(b); I.last = { k: b.k, len: B.del.len }; const r = await new Promise(f => { over_ = f; }); over_ = null; if (dead) return; await after(r);
  }
  const want = () => { const s = I.sc, left = OV * 6 - s.balls, w = WK - s.wk; if (I.goal) { const rr = (I.goal - s.runs) / max(1, left) * 6; return clamp((rr - 6) / 8 + (w > 2 ? .1 : -.05), .12, .95); } return clamp(.38 + (1 - left / (OV * 6)) * .4 + (w > 2 ? .1 : -.12), .15, .9); };

  // the user bowls: choose where it lands and what it does, then time the release
  async function aimBall(first) {
    const p = bowlerP(), kinds = p.type === 'pace' ? K.PACE : K.SPIN.slice(0, 3), keys_ = { '1': 0, '2': 1, '3': 2, '4': 3 }; let k = I.kind_ && kinds.includes(I.kind_) ? I.kind_ : kinds[0], wx = -.12 * B.m, wz = -5.2, go = false; el.classList.add('k-bowl');
    const chips = () => H.pick([...kinds.map((x, i) => ({ id: x, label: K.BOWLS[x].n, key: i + 1, cls: x === k ? 'on' : '' })), { id: 'field', label: 'ফিল্ড: ' + K.FIELDS[I.kind].n, key: 'F', cls: 'fd' }, { id: 'go', label: 'বল করো', key: '␣', cls: 'go' }], id => { if (id === 'go') go = true; else if (id === 'field') nextField(); else { k = I.kind_ = id; sf()?.tick?.(); chips(); } }), nextField = () => { const l = Object.keys(K.FIELDS); newField(l[(l.indexOf(I.kind) + 1) % 3]); F = I.F.map(f => ({ ...f })); F[1].z = B.spin ? -11.9 : -17.6; F.forEach((f, i) => { if (i > 1) crew[i].go(f.x * B.m, f.z, { v: 9, then: () => crew[i].face(B.m * .4, -9).play(CLIP.idle, .3) }); }); chips(); };
    chips(); if (first) H.tip(touch ? 'পিচে <b>আঙুল টেনে</b> ঠিক করো বল কোথায় পড়বে, তারপর <b>বল করো</b>' : 'মাউস বা <b>← → ↑ ↓</b>: বল কোথায় পড়বে · <b>১-৪</b>: ধরন · <b>স্পেস</b>: বল করো', 9000); I.marking = (x, z) => { wx = clamp(x, -1.7, 1.7); wz = clamp(z, -9.3, .4); }; mark.visible = !demo; const t0 = now;
    await until(() => { const q = stick(input), P = input.pressed; wx = clamp(wx + q.x * .022, -1.7, 1.7); wz = clamp(wz - q.y * .085, -9.3, .4); mark.position.set(wx, .012, wz); mark.material.opacity = .75 + .25 * sin(now * 6); for (const x in keys_) if (P[x] && kinds[keys_[x]]) { k = I.kind_ = kinds[keys_[x]]; sf()?.tick?.(); chips(); } if (P.f) nextField(); return go || P[' '] || P.enter || AUTO && now > t0 + .4; });
    H.pick(null); I.marking = null; if (dead) return {}; if (AUTO) { const a = K.botBowl({ pace: p.type === 'pace', level: 1 }); wx = a.bx * B.m; wz = a.bz; k = a.k; }
    const w = K.BOWLS[k], base = { k, bx: wx * B.m, bz: wz, v: w.v * (1.0 + random() * .04), swing: w.swing || 0, turn: w.turn || 0, spin: !!w.spin }; bowl({ ...base }); let e = AUTO ? 0 : null; const T0 = -.2, vAt = t => .84 * (1 + (t - T0) / (B.ru + K_LEAP + T0)); H.tip('<b>সবুজে</b> থামাও: ' + (touch ? 'স্ক্রিনে চাপ দাও' : 'স্পেস চাপো'), 2600);
    await until(() => { H.meter(vAt(B.T), ''); if (e == null && B.T > -B.ru * .8 && tapped()) e = B.T - T0; return e != null || B.T > -.03; }); const a = e == null ? 9 : abs(e), g = a < .06 ? 0 : a < .14 ? 1 : 2; H.meter(vAt(e == null ? B.T : e + T0), ['একদম ঠিক!', 'ভালো', e == null ? 'দেরি হয়ে গেছে' : e < 0 ? 'আগে ছেড়েছ' : 'দেরিতে ছেড়েছ'][g]); setTimeout(() => H.meter(null), 650); H.tipOff(); if (!g) sf()?.special?.();
    const s = [.05, .16, .40][g], n = () => (random() + random() + random() - 1.5) * 1.3; const b = { ...base, bx: base.bx + n() * s, bz: clamp(base.bz + n() * s * 4.2, -9.6, 1), swing: base.swing * [1.25, 1, .5][g], turn: base.turn * [1.3, 1, .5][g], v: base.v * [1.03, 1, .96][g], no: e != null && e > .14 && !I.free, rel: g }; const keep = B.ev, T = B.T; // the real ball replaces the planned one before it leaves the hand
    B.ev = keep.filter(q => q.t < 0 || q.t === CLIP.bowl.end - K_LEAP); const ev = B.ev; B.ev = []; bowl(b); B.ev = [...ev, ...B.ev.filter(q => q.t >= 0 && q.t !== CLIP.bowl.end - K_LEAP)].sort((x, y) => x.t - y.t); B.T = T; REC.on = T > -.42; crew[0].put(B.rx, crew[0].z, PI); if (T < -K_LEAP) crew[0].go(B.rx, B.rz, { dur: -K_LEAP - T, fade: .05 }); else crew[0].put(B.rx, B.rz, PI).play(CLIP.bowl, 0, { t: T + K_LEAP }); mark.visible = false; el.classList.remove('k-bowl'); return b;
  }

  // ---------------------------------------------------------------- after the ball: score, signals, replays, celebrations
  function book(r) {
    const s = I.sc, p = who(), b = bowlerP(), legal = !r.wide && !B.no, x = (r.wide ? 1 : 0) + (B.no ? 1 : 0); s.runs += r.runs + x; s.ext += x; b.given += r.runs + x; p.r += r.runs; if (!r.wide) p.b++; if (r.bound === 4) p.f4++; if (r.bound === 6) p.f6++; if (legal) { s.balls++; b.balls++; } p.tr = p.r; b.tg = b.given;
    const t = r.out ? 'W' : r.wide ? 'Wd' : B.no ? 'Nb' + (r.runs ? bn(r.runs) : '') : bn(r.runs); I.over.push({ t, c: r.out ? 'w' : r.wide || B.no ? 'x' : r.runs === 4 ? 'b4' : r.runs === 6 ? 'b6' : '' }); if (r.runs % 2) s.st ^= 1; if (r.out) { s.wk++; if (r.out !== 'runout') b.tw = ++b.w; } if (legal) I.free = false; if (B.no) I.free = true;
  }
  async function after(r) {
    const s = I.sc, p = who(), bp = bowlerP(), hit = B.hit, at0 = hit?.t0 ?? B.del.tc, m = B.m, S0 = s.st, me = striker(); H.runBtn(false); mark.visible = arrow.visible = false; let outK = S0; if (r.out === 'runout') { const n = hit.runs, end = n % 2 ? 1 : -1; outK = hit.pl.end === end ? S0 : 1 - S0; } const outP = TM[I.bt].men[s.pair[outK]]; const wasNo = B.no; book(r); if (wasNo) { on(B.T + .2, () => ump.play(CLIP.noball, .15)); }
    if (r.out) {
      outP.how = r.out; st.board('out'); st.cheer(I.user ? .75 : .98, 4); snd.roar(I.user ? .7 : 1.1); H.banner('আউট!', '#e5233a', { bowled: 'বোল্ড', lbw: 'এলবিডব্লিউ', caught: 'ক্যাচ', behind: 'ক্যাচ', runout: 'রান আউট' }[r.out]); say(r.out, 3200); bigScreen('OUT', outP.n, '#7a0d1c'); bug(); const hero_ = r.out === 'caught' ? crew[hit.pl.who] : r.out === 'runout' ? crew[hit.pl.who] : crew[0];
      await sleep(r.out === 'bowled' ? 1.25 : 1.05); for (let i = 0; i < 11; i++) { const c = crew[i], d = hypot(c.x - hero_.x, c.z - hero_.z), a = i * 2.4; if (c === hero_) { on(B.T + .05, () => c.play(pick([CLIP.fist, CLIP.joy]), .2)); on(B.T + 1.7, () => c.play(CLIP.joy, .3)); } else if (d < 34) c.go(hero_.x + sin(a) * (1.1 + (i % 3) * .5), hero_.z + cos(a) * (1.1 + (i % 3) * .5), { v: 6 + random(), then: () => c.face(hero_.x, hero_.z).play(pick([CLIP.joy, CLIP.clap, CLIP.joy]), .2) }); else c.play(CLIP.joy, .3); }
      bats[outK].halt().play(CLIP.sad, .5); view(portrait(hero_, { r: 5.2, h: 1.5, f: 30, w: .12, from: -.3 })); await rest(1.9);
      const T1 = B.outAt; if (r.out === 'bowled') { await replay(-.12, T1 + .75, t => t > T1 - .22 ? .16 : .5, () => { C.tp.set(.55 * m, .62, -13.6); C.tl.set(0, .72, -6); C.tf = 40; C.k = 9; }); if (REC.n > 20) await replay(T1 - .5, T1 + .6, .2, () => { C.tp.set(5.4 * m, 1.05, -8.0); C.tl.set(0, .66, -9.7); C.tf = 27; C.k = 9; }); }
      else if (r.out === 'lbw') await replay(-.05, B.del.tc + .4, t => t > B.del.tc - .25 ? .18 : .5, () => { C.tp.set(.12, 1.5, 14.5); C.tl.set(0, .45, -9.5); C.tf = 11; C.k = 9; });
      else if (r.out === 'caught' || r.out === 'behind') { const q = hit.pl.p, cx = q.x * m, cz = q.z, a = atan2(-cx, -9 - cz); await replay(at0 - .35, at0 + .35, .22, () => { C.tp.set(-4.4 * m, 1.25, -4.6); C.tl.set(.1, .95, -9); C.tf = 30; C.k = 9; }); await replay(T1 - .85, T1 + .75, t => t > T1 - .3 ? .28 : .6, () => { C.tp.set(cx + sin(a + .5) * 5.5, 1.5, cz + cos(a + .5) * 5.5); C.tl.set(cx, 1.1 + (ball.position.y - 1.1) * .5, cz); C.tf = 40; C.k = 9; }); }
      else { const e = hit.pl.end; await replay(T1 - .9, T1 + .5, t => t > T1 - .35 ? .16 : .5, () => { C.tp.set(6.4, 1.2, e * 9.3); C.tl.set(-.2, .7, e * 9.2); C.tf = 34; C.k = 9; }); }
      const W = bats[outK]; W.play(CLIP.sad, 0); W.go(W.x + 3, W.z + 6, { v: 1.5, bat: true, fade: .3 }); view(portrait(W, { r: 4.2, f: 28, side: -1, from: .35 })); H.call(`${outP.n}  ${bn(outP.r)} (${bn(outP.b)})`, 'আউট', '#e5233a', 2400); await rest(1.7); st.board('idle'); if (s.wk < WK && s.balls < OV * 6) await nextBat(outK, r);
    } else if (r.bound) {
      const six = r.bound === 6; st.board(six ? 'six' : 'four'); st.cheer(1, six ? 4.5 : 3.2); if (six) st.wave(); snd.roar(six ? 1.25 : 1); snd.call(six); H.banner(six ? 'ছক্কা!' : 'চার!', six ? '#8a3df0' : '#18a957', bn(r.bound)); bigScreen(six ? 'SIX' : 'FOUR', p.n, six ? '#4b1a9c' : '#0d6b35'); say(six ? 'six' : 'four', 3000); bug(); await sleep(1.15); on(B.T, () => { ump.play(six ? CLIP.six : CLIP.four, .2); me.play(CLIP.raise, .3); });
      const w = random(); if (w < .34) { view(stands(random() * 6, six ? 14 : 8)); await rest(1.5); } else if (w < .67) { view(portrait(me, { r: 4, f: 26, from: .3 })); await rest(1.6); } else { view(portrait(ump, { r: 5, h: 1.8, y: 1.45, f: 26, w: .03, from: -.25 })); await rest(1.4); }
      if (hit?.s && (six ? random() < .65 : random() < .35)) { const L = hit.s.launch, a = atan2(L.vx * m, L.vz); await replay(at0 - .4, at0 + (six ? 1.1 : .8), t => t < at0 + .12 ? .2 : .55, t => { const b = ball.position, k = clamp((rep ? rep.t - at0 : 0) * 1.6, 0, 1); C.tp.set(mixn(3.6 * m, -sin(a) * 9, k), 1.2 + k * 3, mixn(-4.2, -9 - cos(a) * 9, k)); C.tl.set(mixn(0, b.x, max(k, .15)), mixn(1.0, b.y, max(k, .15)), mixn(-9, b.z, max(k, .15))); C.tf = 32; C.k = 5; }); } st.board('idle');
    } else {
      if (r.wide) { H.call('ওয়াইড', '+১', '#d99a00', 1600); say('wide'); } else if (wasNo) { H.call('নো বল', '+১', '#d99a00', 1800); say('noball'); } else if (r.runs) { H.call(`${bn(r.runs)} রান`, '', '', 1300); say(r.runs); if (r.runs > 1) st.cheer(.5, 1.6); } else { if (hit?.pl && !I.user && random() < .5) st.cheer(.4, 1); say(r.beat ? 'beat' : hit?.s?.kind === 'def' ? 'def' : 'dot', 1800); } bug(); await rest(r.runs ? .9 : wasNo || r.wide ? 1.5 : .75);
    }
    bug();
  }
  async function nextBat(k, r) { const s = I.sc, n = s.next++; s.pair[k] = n; const p = TM[I.bt].men[n]; bats[k].kill(); bats[k] = batter(p); if (r.out === 'runout') s.st = B.hit.pl.end < 0 ? k : 1 - k; bats[k].put(9, 4, atan2(-9, -13)).go(3.4, -4.4, { v: 1.6, bat: true }); view(portrait(bats[k], { r: 4.2, h: 1.3, f: 27, from: -.35 })); H.call(p.n, 'নতুন ব্যাটার', '#1559c9', 2200); H.say(`ক্রিজে আসছে ${p.n}${p.left ? ', বাঁহাতি' : ''}।`, 2200); await rest(2.1); }
  const batter = p => person(ROLE.batter, kitOf(TM[I.bt], p), { mirror: p.left, tall: p.tall, lod: lite ? 1 : 0 });
  function setBowler(i) {
    const t = TM[I.bl], p = t.men[i]; I.bowler = i; crew[0]?.kill(); crew[0] = person(p.beard ? ROLE.bowler2 : ROLE.bowler, kitOf(t, p), { tall: p.tall, lod: lite ? 1 : 0 }); measure(crew[0]);
    const rest_ = t.men.filter(q => q.i !== i && q.i !== 5); for (let k = 2; k < 11; k++) crew[k].h.mat.map = kitOf(t, rest_[k - 2]);
  }
  async function newOver() {
    const s = I.sc, t = TM[I.bl], n = s.balls / 6; I.over = []; const quota = OV === 5 ? 2 : 1, can = t.men.filter(p => p.type && p.balls < quota * 6 && p.i !== I.bowler); let p;
    if (n > 0) { s.st ^= 1; }
    if (I.user || AUTO) p = pick(n ? can : can.filter(q => q.type === 'pace')); else { const v = await H.ask(n ? `${bn(n + 1)} নম্বর ওভার কে করবে?` : 'প্রথম ওভার কে করবে?', n ? `${TM[I.bt].name} ${bn(s.runs)}/${bn(s.wk)}${I.goal ? ` · আর ${bn(I.goal - s.runs)} রান চাই` : ''}` : 'পেসে গতি আর সুইং, স্পিনে বাঁক।', can.slice(0, 4).map(q => [q.n, q.i, q.balls ? `${q.kind} · ${bn(q.w)}-${bn(q.given)}` : q.kind])); p = t.men[v]; }
    if (dead) return; setBowler(p.i); I.last = null; if (I.user || AUTO) newField(s.balls === 0 && !quick ? 'attack' : pick(I.goal && I.goal - s.runs > 40 ? ['attack', 'normal'] : ['normal', 'normal', 'defend'])); else newField(I.kind || 'normal');
    setUp(); bug(); view(portrait(crew[0], { r: 3.7, h: 1.6, y: 1.42, f: 26, from: .35, w: -.09 })); crew[0].play(CLIP.hips, 0); H.call(p.n, p.kind, '#1559c9', 2200); if (!demo) await rest(n ? 1.7 : 2.0);
  }
  async function innings(k) {
    const bt = order[k], bl = 1 - bt; I = { k, bt, bl, sc: score[k], user: bt === 0 && !demo, over: [], seen: 0, kind: 'normal', free: false, goal: k ? score[0].runs + 1 : 0, aggr: .4, bowler: -1 }; for (const m of [...crew, ...bats]) m?.kill(); crew = []; bats = []; const t = TM[bl]; crew[0] = null; crew[1] = person(ROLE.keeper, kitOf(t, t.men[5]), { lod: lite ? 1 : 0 }); for (let i = 2; i < 11; i++) crew[i] = person(ROLE.fielder, kitOf(t, t.men[i % 5]), { lod: 1, mirror: i % 2 === 0, tall: t.men[i].tall }); bats = I.sc.pair.map(n => batter(TM[bt].men[n]));
    if (demo) { for (const p of t.men) p.balls = 0; } A.setButtons(I.user ? [{ id: 'g', label: 'মাটিতে', cls: 'green' }, { id: 'lf', label: 'উঁচুতে', cls: 'red' }, { id: 'df', label: 'ঠেকাও', cls: 'blue' }] : []); el.classList.toggle('k-field', !I.user); side(); for (const p of t.men) { p.balls = p.given = p.w = 0; } for (const p of TM[bt].men) { p.r = p.b = p.f4 = p.f6 = 0; p.how = ''; }
    const s = I.sc; while (s.balls < OV * 6 && s.wk < WK && !(I.goal && s.runs >= I.goal) && !dead) { if (s.balls % 6 === 0 && I.done !== s.balls) { I.done = s.balls; await newOver(); } if (dead) return; await ballNow(); }
  }
  let order = [0, 1], score = [];
  async function play() {
    score = [0, 1].map(() => ({ runs: 0, wk: 0, balls: 0, ext: 0, pair: [0, 1], st: 0, next: 2 })); I = null; B = null; st.reset(); st.board('idle'); ball.visible = false; H.vis(false); view(t => { const a = [.5, .5, .5, 1.9, 2.6][o.mode] + t * .16; C.tp.set(sin(a) * 52, 14 + 11 * Math.exp(-t * .12), cos(a) * 52); C.tl.set(0, 3, 0); C.tf = 52; C.k = 5; }); snd.roar(.7); st.cheer(.75, 5); ump.put(.8, 3, PI).play(CLIP.umpire, 0); leg.put(-.6, 3.4, PI).play(CLIP.umpire, 0);
    st.show((g, w, h) => { [[TM[0], 256], [TM[1], 768]].forEach(([t, x]) => { const f = face(t.char); if (f) { const k = min(330 / f.width, 330 / f.height); g.drawImage(f, x - f.width * k / 2, 60, f.width * k, f.height * k); } g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 50px "Anek Bangla",sans-serif'; g.fillText(t.name, x, 450, 470); }); g.fillStyle = '#ffd84a'; g.font = '400 90px "Lilita One",sans-serif'; g.fillText('VS', w / 2, 260); });
    if (SKIP) order = SKIP === 'bat' ? [0, 1] : [1, 0]; else {
    H.banner(`${TM[0].name}`, TM[0].shirt, 'বনাম'); await rest(1.9); H.banner(TM[1].name, TM[1].shirt); await rest(1.9); if (dead) return; const c = await H.ask('টস', `${bn(OV)} ওভার, ${bn(WK)} উইকেট · স্তর: ${LV.n}`, [['হেড', 'h'], ['টেল', 't']], AUTO ? 'h' : null); if (dead) return; const f = random() < .5 ? 'h' : 't', won = f === c; sf()?.special?.();
    if (won) { const v = await H.ask(`${f === 'h' ? 'হেড' : 'টেল'} পড়েছে, টস জিতেছ!`, 'আগে কী করবে?', [['ব্যাটিং', 1, 'আগে রান তোলো'], ['বোলিং', 0, 'আগে আটকাও']], AUTO ? +(AUTO !== 'bowl') : null); order = v ? [0, 1] : [1, 0]; } else { const v = AUTO === 'bowl' ? 1 : random() < .5; order = v ? [1, 0] : [0, 1]; await H.ask(`${f === 'h' ? 'হেড' : 'টেল'} পড়েছে, টস হেরেছ`, `${TM[1].name} আগে ${v ? 'ব্যাটিং' : 'বোলিং'} নিয়েছে।`, [['খেলা শুরু', 1]], AUTO ? 1 : null); }
    }
    if (dead) return; H.vis(true); await innings(0); if (dead) return; st.cheer(.7, 4); view(orbit(0, 2, 0, 44, 17, .8, .1, 46)); const g = score[0].runs + 1, us = order[1] === 0; H.vis(false); await H.ask(`লক্ষ্য ${bn(g)} রান`, us ? `${bn(OV)} ওভারে ${bn(g)} রান করলেই জয় তোমার। হাতে ${bn(WK)} উইকেট।` : `${TM[1].name}-কে ${bn(g - 1)} রানের মধ্যে আটকে রাখো।`, [[us ? 'ব্যাট হাতে নামি' : 'বল হাতে নামি', 1]], AUTO ? 1 : null); if (dead) return; H.vis(true); await innings(1); if (dead) return; await end();
  }
  async function end() {
    const a = score[order.indexOf(0)], b = score[order.indexOf(1)], tie = a.runs === b.runs, win = a.runs > b.runs, late = order[1] === 0 ? win : !win, t = TM[win || tie ? 0 : 1]; H.vis(false); const s2 = score[1], by = tie ? 'সমান রান' : late ? `${bn(WK - s2.wk)} উইকেটে, ${bn(OV * 6 - s2.balls)} বল হাতে রেখে` : `${bn(abs(a.runs - b.runs))} রানে`; const side_ = (win === (order[I.k] === 0)) ? bats : crew; st.cheer(1, 9); st.wave(); snd.roar(1.3); snd.call(true); st.board('six'); H.banner(tie ? 'টাই!' : win ? 'জিতে গেছ!' : 'হেরে গেছ', win ? '#18a957' : tie ? '#d99a00' : '#6b7280'); B = null; ball.visible = false; side_.forEach((c, i) => { c.put(sin(i * .57) * 2.6, 1 + cos(i * .57) * 2.6, 0).face(0, 8).play(i % 3 ? CLIP.joy : CLIP.clap, .1, { t: i * .3 }); }); view(orbit(0, 1.5, 1, 9.5, 2.6, -.4, .12, 38)); await rest(3.4); if (dead) return;
    const men = [...TM[0].men, ...TM[1].men], best = men.reduce((x, y) => (y.tr || 0) * 1 + (y.tw || 0) * 22 > (x.tr || 0) + (x.tw || 0) * 22 ? y : x), top = [...TM[0].men].sort((x, y) => (y.tr || 0) - (x.tr || 0))[0], wk = [...TM[0].men].sort((x, y) => (y.tw || 0) - (x.tw || 0) || (x.tg || 0) - (y.tg || 0))[0];
    A.result({ title: tie ? 'টাই! সমান সমান' : win ? `জিতে গেছ! ${by}` : `হেরে গেছ, ${by}`, win: win || tie, rows: [[TM[0].name, `${bn(a.runs)}/${bn(a.wk)} (${bn(ovs(a.balls))})`], [TM[1].name, `${bn(b.runs)}/${bn(b.wk)} (${bn(ovs(b.balls))})`], ['তোমার সেরা ব্যাটার', `${top.n} ${bn(top.tr || 0)}`], ['তোমার সেরা বোলার', (wk.tw || 0) ? `${wk.n} ${bn(wk.tw)}-${bn(wk.tg)}` : '–'], ['ম্যাচের সেরা', best.n]], again: () => { for (const p of men) p.tr = p.tw = p.tg = 0; play().catch(oops); } });
  }
  const oops = e => { if (!dead) console.error(e); };
  if (import.meta.env.DEV) globalThis.crk = { A, C, view, demoOf: () => demo, get fast() { return FAST; }, set fast(v) { FAST = v; }, get B() { return B; }, get I() { return I; }, get crew() { return crew; }, get bats() { return bats; }, get score() { return score; }, st, FX, K, ump, ball, portrait, orbit, stands, TV, BOWLV, CLIP, swing, more, get rep() { return rep; }, TM, pets, V, finish: r => finish(r) };

  // ---------------------------------------------------------------- behind the menu: the same two sides, seen close, with room for the words
  let shots = 0; function scene_() { // one ball, one camera; each level opens with its own
    const b = B, m = b.m, wide = camera.aspect >= .9, bat = striker(), n = (o.mode - 2 + shots++) % 3; C.sx = wide ? -.07 : -.07; C.sy = wide ? .02 : .16; const f = wide ? 1 : 1.35;
    C.fn = [ // the batter from the off side; the bowler running in; over the keeper's shoulder under the lamps
      t => { const a = .74 - t * .03, r = 3.0; C.tp.set(bat.x + sin(a) * r * m, .42, K.BAT.z + cos(a) * r); C.tl.set(bat.x, 1.30, K.BAT.z); C.tf = 50 * f; C.k = 6; if (b.hit) { C.tp.set(3.6 * m, .7, K.BAT.z + 3.3); C.tl.x = K.BAT.x * m; C.k = 1.4; } },
      t => { const c = crew[0]; C.tp.set(c.x - 1.25, .5, c.z - 3.5); C.tl.set(c.x, 1.32, c.z); C.tf = 50 * f; C.k = 9; },
      t => { C.tp.set((-1.5 + t * .05) * m, .5 + t * .03, K.BAT.z - 2.9); C.tl.set(K.BAT.x * m, 1.42, K.BAT.z); C.tf = 52 * f; C.k = 6; if (b.hit) { C.tp.set(-3.9 * m, 1.25, K.BAT.z - 5.4); C.k = 1.6; } },
    ][n]; C.t = 0; C.cut = true; C.keep = n === 2;
  }
  async function show() { while (!dead && demo) { score = [0, 1].map(() => ({ runs: 0, wk: 0, balls: 0, ext: 0, pair: [0, 1], st: 0, next: 2 })); order = [0, 1]; st.board('idle'); await innings(0); await sleep(.5); } }

  // ---------------------------------------------------------------- the life of the ground: behind the menu, played, left, closed
  function clear() {
    waits = []; rep = null; over_ = null; REC.on = false; slides.clear(); for (const m of [...crew, ...bats]) m?.kill(); crew = []; bats = []; I = B = null; trail.length = 0; tail.visible = ball.visible = mark.visible = arrow.visible = r0.visible = r1.visible = false; spots.count = spotN = 0; C.shake = C.sx = C.sy = 0; C.alt = 0;
    H.clear(); A.setButtons([]); el.classList.remove('k-bowl', 'k-field'); el.querySelector('.a-end')?.remove(); globalThis.speechSynthesis?.cancel?.(); if (snd !== MUTE) snd.stop(); snd = MUTE; st.reset(); st.board('idle');
  }
  let was = ''; function dress(p) { // another level, another side, another hour of the day
    if (p) o = p; const k = [o.char, o.name, o.mode, o.bots[(o.mode - 2) % o.bots.length]].join(); if (k !== was) { was = k; for (const t of TM) for (const q of t.men) q.kit_?.dispose(); read(); st.mood(o.mode); st.sides(TM[0], TM[1]); mascots(); } else read();
  }
  let phase = 'wait', soon = false, left = 0;
  const G = {
    stop() { if (dead) return; clearTimeout(left); clear(); dead = true; canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', mv); removeEventListener('pointerup', upp); FX.dispose(); for (const t of TM) for (const p of t.men) p.kit_?.dispose(); umpKit.dispose(); st.drop(); A.stop(); A.renderer.forceContextLoss(); }, stale: () => false,
    attract(on, p) { if (dead || lite) return false; clearTimeout(left); if (!on) { if (phase === 'menu') G.leave(); return false; } if (phase !== 'menu') { clear(); dress(p); shots = 0; phase = 'menu'; demo = AUTO = true; H.vis(false); C.cut = true; st.cheer(.3, 4); show().catch(oops); } A.park(false); el.classList.add('under'); el.style.opacity = 1; return true; },
    enter(p) {
      if (dead) return; clearTimeout(left); if (phase === 'menu') { phase = 'wait'; el.style.transition = 'opacity .15s'; el.style.opacity = 0; left = setTimeout(() => { el.style.transition = 'opacity .4s'; G.enter(p); }, 160); return; }
      demo = false; AUTO = TEST; clear(); dress(p); o.sfx?.unlock?.(); snd = groundSound(o.sfx); phase = 'play'; A.park(false); el.classList.add('under'); el.style.opacity = 1; play().catch(oops); if (soon) { soon = false; G.begin(); }
    },
    begin() { if (dead) return; if (phase === 'wait') { soon = true; return; } el.classList.remove('under'); },
    leave() { if (dead) return; phase = 'wait'; soon = false; el.classList.add('under'); el.style.opacity = 0; if (snd !== MUTE) snd.stop(); snd = MUTE; left = setTimeout(() => { A.park(true); demo = false; clear(); }, 420); },
  };
  if (import.meta.env.DEV) { let hold = false; A.loop((dt, t) => { if (hold) return; for (let i = 0; i < FAST; i++) tick(dt, t); }); let T_ = 0; globalThis.stg = { A, FX, S: {}, G, go: dt => { T_ += dt; tick(dt, T_); }, set manual(v) { hold = v; } }; }
  dress(o); if (!park) A.park(false); await breath(); const parked = park; if (parked) A.park(false); await FX.prepare(); if (parked) A.park(true); if (!alive()) { G.stop(); return null; } progress(1); return G;
}
