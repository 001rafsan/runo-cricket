// The frame every RUNO 3D action game runs in: a full-screen canvas over the table, the RUNO back button, a score panel,
// touch controls (a joystick on the left, round buttons on the right, swipes) and keyboard/mouse, a 3-2-1 countdown,
// toasts and the result card. A game calls createAct(...) and drives its own scene in act.loop(dt, t).
import * as THREE from 'three';

const CSS = `
#act { position: fixed; inset: 0; z-index: 60; background: #0d0a14; touch-action: none; user-select: none; -webkit-user-select: none; font-family: "Anek Bangla","Hind Siliguri",sans-serif; color: #fff; }
#act.idle { opacity: .001 !important; pointer-events: none; z-index: 9; } #act.under { z-index: 9; pointer-events: none; } #act:is(.idle, .under) > :not(canvas.view) { visibility: hidden; }
#act canvas.view { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#act .a-back { position: absolute; top: 14px; right: 14px; width: 58px; height: 58px; border-radius: 50%; border: 0; background: #1b070bcc; box-shadow: inset 0 0 0 3px #ffffff2e; display: grid; place-items: center; cursor: pointer; z-index: 3; }
#act .a-back svg { width: 34px; fill: none; stroke: #ffd9c9; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
#act .a-hud { position: absolute; top: 14px; left: 14px; right: 86px; display: flex; flex-wrap: wrap; gap: 8px; pointer-events: none; z-index: 2; }
#act .a-hud b { display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 16px; background: #0a0810cc; box-shadow: inset 0 0 0 2px #ffffff22; font: 700 19px/1.2 "Anek Bangla",sans-serif; white-space: nowrap; }
#act .a-hud b i { font-style: normal; color: #ffd84a; }
#act .a-mid { position: absolute; left: 50%; top: 38%; transform: translate(-50%, -50%); font: 400 min(22vw, 150px)/1 "Lilita One", Impact, sans-serif; color: #fff; -webkit-text-stroke: 6px #17161a; paint-order: stroke; pointer-events: none; z-index: 2; text-shadow: 0 8px 0 #17161a; }
#act .a-toast { position: absolute; left: 50%; top: 92px; transform: translate(-50%, -10px); padding: 8px 20px; border: 4px solid #17161a; border-radius: 20px; background: #ffd84a; color: #17161a; font: 700 22px/1.25 "Anek Bangla",sans-serif; opacity: 0; transition: .25s; pointer-events: none; z-index: 2; white-space: nowrap; max-width: 92vw; overflow: hidden; text-overflow: ellipsis; }
#act .a-toast.on { opacity: 1; transform: translate(-50%, 0); }
#act .a-stick { position: absolute; left: 22px; bottom: 22px; width: 150px; height: 150px; border-radius: 50%; background: #ffffff14; box-shadow: inset 0 0 0 3px #ffffff30; z-index: 2; }
#act .a-stick i { position: absolute; left: 50%; top: 50%; width: 64px; height: 64px; margin: -32px; border-radius: 50%; background: #ffffffcc; box-shadow: 0 4px 0 #17161a; }
#act .a-btns { position: absolute; right: 18px; bottom: 22px; display: flex; flex-wrap: wrap-reverse; justify-content: flex-end; gap: 12px; width: 230px; z-index: 2; }
#act .a-btns button { width: 92px; height: 92px; border-radius: 50%; border: 4px solid #17161a; background: #ffd84a; color: #17161a; font: 700 18px/1.1 "Anek Bangla",sans-serif; box-shadow: 0 6px 0 #17161a; touch-action: none; }
#act .a-btns button.red { background: #ff5a5a; color: #fff; } #act .a-btns button.blue { background: #4aa3ff; color: #fff; } #act .a-btns button.green { background: #3fd06a; }
#act .a-btns button.on { transform: translateY(4px); box-shadow: 0 2px 0 #17161a; }
#act .a-help { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); padding: 6px 14px; border-radius: 14px; background: #0a0810aa; font: 500 16px/1.3 "Anek Bangla",sans-serif; pointer-events: none; z-index: 2; white-space: nowrap; transition: opacity 1s; }
#act .a-end { position: absolute; inset: 0; display: grid; place-items: center; background: #000a; backdrop-filter: blur(6px); z-index: 4; }
#act .a-card { box-sizing: border-box; width: min(560px, 92vw); padding: 26px 26px 22px; border-radius: 28px; background: #141316; box-shadow: inset 0 0 0 1px #ffffff26; }
#act .a-card h2 { margin: 0 0 14px; font: 700 34px/1.2 "Anek Bangla",sans-serif; }
#act .a-card .row { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid #ffffff22; font: 600 19px/1.3 "Anek Bangla",sans-serif; }
#act .a-card .row b { color: #ffd84a; }
#act .a-card .go { display: flex; gap: 12px; margin-top: 18px; }
#act .a-card button { padding: 12px 22px; border-radius: 999px; border: 0; font: 700 18px/1 "Anek Bangla",sans-serif; cursor: pointer; background: #ffffff1a; color: #fff; box-shadow: inset 0 0 0 1px #ffffff33; }
#act .a-card button.main { background: #fff; color: #17161a; }
#act .a-map { position: absolute; right: 14px; top: 84px; width: 150px; height: 150px; border-radius: 14px; background: #0a0810cc; box-shadow: inset 0 0 0 2px #ffffff22; z-index: 2; }
@media (max-aspect-ratio: 9/10) { #act .a-map { width: 110px; height: 110px; top: 136px; } #act .a-help { white-space: normal; text-align: center; width: max-content; max-width: 86vw; bottom: 260px; } #act .a-hud b { font-size: 16px; padding: 5px 10px; } #act .a-toast { white-space: normal; text-align: center; width: max-content; max-width: 88vw; top: 130px; } }
@media (hover: hover) and (pointer: fine) { #act .a-stick, #act .a-btns { display: none; } }
`;
const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
export { bn };

export function createAct({ back, sfx, buttons = [], stick = true, help = '', map = false, bg = '#87c8f0', fog = [40, 140], hold = false, aa = true }) {
  if (!document.getElementById('act-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'act-css', textContent: CSS }));
  const el = document.createElement('div'); el.id = 'act';
  el.innerHTML = `<canvas class="view"></canvas><div class="a-hud"></div><button class="a-back" aria-label="মেনুতে ফিরে যাও"><svg viewBox="0 0 24 24"><path d="M14.5 5 7.5 12l7 7"/></svg></button><div class="a-toast"></div><div class="a-mid"></div>${stick ? '<div class="a-stick"><i></i></div>' : ''}<div class="a-btns"></div>${help ? `<div class="a-help">${help}</div>` : ''}${map ? '<canvas class="a-map" width="300" height="300"></canvas>' : ''}`;
  document.body.append(el);
  const $ = s => el.querySelector(s), canvas = $('canvas.view');
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: aa, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.debug.checkShaderErrors = !!import.meta.env?.DEV && !/[?&]quick/.test(location.search);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); if (fog) scene.fog = new THREE.Fog(bg, fog[0], fog[1]);
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 600);
  const hemi = new THREE.HemisphereLight('#ffffff', '#5a7a4a', 1.4), sun = new THREE.DirectionalLight('#fff4dc', 2.2);
  sun.position.set(20, 40, 15); sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
  scene.add(hemi, sun, sun.target);
  let sized = null, draw = () => renderer.render(scene, camera);
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; if (!sized) camera.fov = w / h < .9 ? 72 : 60; camera.updateProjectionMatrix(); sized?.(w, h); }
  resize(); addEventListener('resize', resize);
  // ---- input
  const keys = new Set(), input = { x: 0, y: 0, keys, held: {}, pressed: {}, mouse: { x: 0, y: 0, down: false, on: false }, touch };
  let parked = false; const onKey = e => { if (parked || e.repeat) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); keys.add(k); input.pressed[k] = true; };
  const offKey = e => keys.delete(e.key.toLowerCase());
  addEventListener('keydown', onKey); addEventListener('keyup', offKey); const blur = () => keys.clear(); addEventListener('blur', blur); // a key held while the window loses focus never sends its release
  canvas.addEventListener('pointermove', e => { input.mouse.x = e.clientX / innerWidth * 2 - 1; input.mouse.y = -(e.clientY / innerHeight) * 2 + 1; input.mouse.on = e.pointerType === 'mouse'; });
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { input.mouse.down = true; input.pressed[e.button === 2 ? 'mouse2' : 'mouse'] = true; } });
  addEventListener('pointerup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // swipes anywhere on the picture
  let sw = null; input.swipe = null;
  canvas.addEventListener('pointerdown', e => { sw = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => { if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y, d = Math.hypot(dx, dy); if (d > 30 && performance.now() - sw.t < 600) input.swipe = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); else if (d < 12) input.pressed.tap = true; sw = null; });
  // joystick
  if (stick) { const st = $('.a-stick'), knob = st.firstChild; let id = null;
    const set = e => { const r = st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } input.x = dx; input.y = -dy; knob.style.translate = `${dx * 44}px ${dy * 44}px`; };
    st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); set(e); });
    st.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    const up = e => { if (e.pointerId !== id) return; id = null; input.x = input.y = 0; knob.style.translate = ''; }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up); }
  // round buttons: { id, label, cls }
  function setButtons(list) { const box = $('.a-btns'); box.replaceChildren(...list.map(b => { const x = Object.assign(document.createElement('button'), { type: 'button', textContent: b.label, className: b.cls || '' });
    x.addEventListener('pointerdown', e => { e.preventDefault(); input.held[b.id] = true; input.pressed[b.id] = true; x.classList.add('on'); });
    const up = () => { input.held[b.id] = false; x.classList.remove('on'); }; x.addEventListener('pointerup', up); x.addEventListener('pointercancel', up); x.addEventListener('pointerleave', up); return x; })); }
  setButtons(buttons);
  $('.a-back').onclick = () => back();
  if (help) setTimeout(() => { const h = $('.a-help'); if (h) h.style.opacity = 0; }, 7000);
  // ---- hud, toast, big text
  const hud = html => { $('.a-hud').innerHTML = html; };
  let tt = 0; const toast = (msg, ms = 1800) => { const t = $('.a-toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); };
  const big = (txt, ms = 700) => { const m = $('.a-mid'); m.textContent = txt; m.animate([{ transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scale(.9)', opacity: 0 }], { duration: ms, fill: 'forwards' }); };
  async function countdown() { for (const n of ['৩', '২', '১']) { big(n, 650); sfx?.tick?.(); await wait(650); } big('চলো!', 700); sfx?.special?.(); }
  // ---- result card
  function result({ title, rows = [], again, win }) {
    (win ? sfx?.win : sfx?.lose)?.(); const d = document.createElement('div'); d.className = 'a-end';
    d.innerHTML = `<div class="a-card"><h2></h2>${rows.map(() => '<div class="row"><span></span><b></b></div>').join('')}<div class="go"><button class="main">আবার খেলি</button><button>মেনুতে ফিরি</button></div></div>`;
    d.querySelector('h2').textContent = title; d.querySelectorAll('.row').forEach((r, i) => { r.children[0].textContent = rows[i][0]; r.children[1].textContent = rows[i][1]; });
    const [a, m] = d.querySelectorAll('.go button'); a.onclick = () => { d.remove(); again(); }; m.onclick = () => back();
    el.append(d);
  }
  // ---- loop
  let raf = 0, last = 0, T = 0, tick = null, live = true, paused = false;
  const frame = now => { raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; if (paused || parked) return; T += dt; tick?.(dt, T); input.pressed = {}; input.swipe = null; if (!hold) draw(dt); };
  raf = requestAnimationFrame(frame);
  const vis = () => { paused = document.hidden; last = 0; }; document.addEventListener('visibilitychange', vis);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function stop() { if (!live) return; live = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', onKey); removeEventListener('keyup', offKey); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', vis); renderer.dispose(); scene.traverse(o => { o.geometry?.dispose?.(); }); el.remove(); }
  return { el, renderer, scene, camera, sun, hemi, input, hud, toast, big, countdown, result, setButtons, wait, stop, park(on) { parked = on; last = 0; keys.clear(); input.pressed = {}; el.classList.toggle('idle', on); if (on) el.querySelector('.a-end')?.remove(); }, map: map ? $('.a-map') : null, loop: f => { tick = f; }, reveal() { hold = false; last = 0; }, setRender: (f, onSize) => { draw = f; sized = onSize || (() => {}); resize(); }, get live() { return live; }, get time() { return T; } };
}
// keyboard + joystick direction: x right, y forward, each -1..1
export function dir(input) { const k = input.keys; let x = input.x, y = input.y; if (k.has('a') || k.has('arrowleft')) x = -1; if (k.has('d') || k.has('arrowright')) x = 1; if (k.has('w') || k.has('arrowup')) y = 1; if (k.has('s') || k.has('arrowdown')) y = -1; return { x, y }; }
// soft ink outline for any mesh (like the board pieces)
const inkMat = new THREE.MeshBasicMaterial({ color: '#17161a', side: THREE.BackSide });
export function outline(mesh, s = 1.05) { const o = new THREE.Mesh(mesh.geometry, inkMat); o.scale.setScalar(s); mesh.add(o); return mesh; }
export const lam = c => new THREE.MeshLambertMaterial({ color: c });
