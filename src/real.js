// What the realistic RUNO games share: film-like tone mapping, bloom on computers, a picture that lowers its own
// resolution when a phone cannot keep up, loading with a progress cover, and small texture helpers.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// the game's own pictures live in src/real/, so the build gives them names that change with their content (safe to cache for good)
const FILES = import.meta.glob('./real/*', { query: '?url', import: 'default', eager: true });
export const asset = f => FILES['./real/' + f];
export const low = () => /[?&]low\b/.test(location.search) || localStorage.getItem('runo-low') === '1';

// A: the frame from createAct. Returns { touch, fps(), quality } and takes over drawing
export function film(A, { exposure = 1, bloom = [.35, .5, .9], bloomScale = 1, shadow = 2048, samples = 4, goal = 25 } = {}) {
  const r = A.renderer, touch = A.input.touch, lite = touch || low(); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = exposure; r.shadowMap.type = THREE.PCFShadowMap; A.sun.shadow.mapSize.setScalar(lite ? Math.min(1024, shadow) : shadow);
  const savers = []; // things a game can switch off before the picture itself gets softer
  let composer = null, pass = null; const top = Math.min(devicePixelRatio, lite ? 1.6 : 1.75); let ratio = lite ? Math.min(top, 1.35) : Math.min(top, 1.5), slow = 0, fast = 0, avg = 16, hold = false;
  if (!lite && bloom) { composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples })); composer.addPass(new RenderPass(A.scene, A.camera)); pass = new UnrealBloomPass(new THREE.Vector2(4, 4), ...bloom); if (bloomScale !== 1) { const f = pass.setSize.bind(pass); pass.setSize = (w, h) => f(w * bloomScale, h * bloomScale); } composer.addPass(pass); composer.addPass(new OutputPass()); }
  const size = (w = innerWidth, h = innerHeight) => { r.setPixelRatio(ratio); r.setSize(w, h, false); if (composer) { composer.setPixelRatio(ratio); composer.setSize(w, h); } };
  if (import.meta.env?.DEV) globalThis.DR = Object.assign(() => composer ? composer.render(0) : r.render(A.scene, A.camera), { passes: composer?.passes });
  A.setRender(dt => {
    composer ? composer.render(dt) : r.render(A.scene, A.camera);
    avg += (dt * 1000 - avg) * .05; if (avg > goal) { slow += dt; fast = 0; } else if (avg < goal * .7) { fast += dt; slow = 0; } else slow = fast = 0; // keep it smooth: fewer pixels when slow, more when there is time to spare
    if (hold) return; if (slow > 1.6 && savers.length) { savers.shift()(); slow = 0; return; } if (slow > 1.6 && ratio > .6) { ratio = Math.max(.6, ratio * .84); slow = 0; size(); } if (fast > 12 && ratio < top * .99 && !document.hidden) { ratio = Math.min(top, ratio * 1.08); fast = 0; size(); }
  }, size);
  return { touch, lite, savers, bloom: pass, last(p) { if (!composer) return; composer.passes.pop().dispose?.(); composer.addPass(p); }, lock(v) { ratio = v; hold = true; size(); }, get ms() { return avg; }, get ratio() { return ratio; }, dispose() { composer?.dispose(); },
    // behind the cover: every shader for the picture it will be drawn into (several at once, the page stays alive), then one frame
    async prepare() { r.setRenderTarget(composer ? composer.readBuffer : null); let all; try { all = r.compileAsync(A.scene, A.camera); } finally { r.setRenderTarget(null); } await Promise.race([all.catch(() => {}), new Promise(f => setTimeout(f, 8000))]); composer ? composer.render(0) : r.render(A.scene, A.camera); A.reveal(); } };
}

const TL = new THREE.TextureLoader();
export const tex = (f, { srgb = true, repeat = null, aniso = 8 } = {}) => TL.loadAsync(asset(f)).then(t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...[].concat(repeat, repeat).slice(0, 2)); } t.anisotropy = aniso; return t; });
export function paint(w, h, draw, { srgb = true, repeat = null, aniso = 8 } = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...[].concat(repeat, repeat).slice(0, 2)); } t.anisotropy = aniso; t.redraw = f => { f(g, w, h); t.needsUpdate = true; }; return t; }
// many loads, one progress number
export async function together(jobs, on = () => {}) { const k = Object.keys(jobs), out = {}; let n = 0; await Promise.all(k.map(async x => { out[x] = await jobs[x]; on(++n / k.length); })); return out; }
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const rand = (seed = 1) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
