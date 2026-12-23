// The RUNO characters as little 3D toys for the action games: built from rounded shapes with a toon shade and the
// same thick ink outline as the board pieces. Each one keeps its look from the cards: Montu's horns and red bandana,
// Sharky's yellow hoodie and fin, Gecko's goggles, Catty's ears and cap, Dragi's wings, Pandu's patches, Bunny's ears.
// hero(id) -> THREE.Group facing +z with .pose(state, t, k): state 'idle' | 'run' | 'jump' | 'slide' | 'aim' | 'sit' | 'mine' | 'hit' | 'win'.
import * as THREE from 'three';

const INK = '#17161a', inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
let ramp = null;
function toon(color) {
  if (!ramp) { const d = new Uint8Array([90, 170, 255]); ramp = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true; }
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp });
}
function part(geo, color, line = 1.07) { const m = new THREE.Mesh(geo, typeof color === 'string' ? toon(color) : color); m.castShadow = true; if (line) { const o = new THREE.Mesh(geo, inkMat); o.scale.setScalar(line); m.add(o); } return m; }
const S = (r, w = 20, h = 16) => new THREE.SphereGeometry(r, w, h);
const CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 12);
const CONE = (r, h) => new THREE.ConeGeometry(r, h, 14);

// colours and extras for each character
const LOOK = {
  monster: { skin: '#5fb4e6', body: '#d23a3a', belly: '#ffd9a0', legs: '#2d3a6b', extras: 'horns,bandana,tail,fangs' },
  shark: { skin: '#7fb3c4', body: '#ffc93a', belly: '#ffffff', legs: '#2f4f7a', extras: 'fin,hood,grin' },
  gecko: { skin: '#9ccf4e', body: '#5c6b3a', belly: '#fff0b0', legs: '#3d4a2a', extras: 'goggles,bigeyes,tail' },
  cat: { skin: '#ff9a2e', body: '#f08a6a', belly: '#ffe3bd', legs: '#5a3a6b', extras: 'ears,cap,tail' },
  dragon: { skin: '#b66bf0', body: '#5a22a8', belly: '#ffd3f0', legs: '#3a1a6b', extras: 'horns,wings,tail' },
  panda: { skin: '#ffffff', body: '#b3202f', belly: '#ffe6d8', legs: '#222222', extras: 'pandaears,patches' },
  bunny: { skin: '#ff8fc0', body: '#5fd4c4', belly: '#ffffff', legs: '#e04a8e', extras: 'longears' },
};
export const HEROES = Object.keys(LOOK);

export function hero(id = 'shark', { scale = 1 } = {}) {
  const L = LOOK[id] || LOOK.shark, ex = new Set(L.extras.split(',')), g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
  // legs and feet (pivot at the hip)
  const legs = [-1, 1].map(s => { const hip = new THREE.Group(); hip.position.set(s * .14, .42, 0); const leg = part(CAP(.09, .2), L.legs); leg.position.y = -.17; const foot = part(S(.11, 14, 10), '#2a2a2a'); foot.scale.set(1, .6, 1.4); foot.position.set(0, -.33, .05); hip.add(leg, foot); rig.add(hip); return hip; });
  // body
  const torso = new THREE.Group(); torso.position.y = .42; rig.add(torso);
  const body = part(CAP(.25, .22), L.body); body.position.y = .27; torso.add(body);
  const belly = part(S(.19, 16, 12), L.belly, 0); belly.scale.set(1, 1.1, .5); belly.position.set(0, .24, .17); torso.add(belly);
  // arms (pivot at the shoulder)
  const arms = [-1, 1].map(s => { const sh = new THREE.Group(); sh.position.set(s * .3, .44, 0); const arm = part(CAP(.075, .2), L.body); arm.position.y = -.14; const hand = part(S(.085, 12, 10), L.skin); hand.position.y = -.3; sh.add(arm, hand); sh.rotation.z = s * .25; torso.add(sh); return sh; });
  // head
  const head = new THREE.Group(); head.position.y = .78; torso.add(head);
  const skull = part(S(.36), L.skin); skull.scale.set(1.05, .95, 1); head.add(skull);
  const eye = (x, y, r = .085) => { const w = part(S(r, 14, 12), '#ffffff', 1.12); w.position.set(x, y, .3); const p = new THREE.Mesh(S(r * .55, 12, 10), new THREE.MeshBasicMaterial({ color: INK })); p.position.z = r * .62; w.add(p); head.add(w); return w; };
  if (ex.has('bigeyes')) { eye(-.15, .22, .12); eye(.15, .22, .12); } else { eye(-.12, .06); eye(.12, .06); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.08, .018, 6, 16, Math.PI), new THREE.MeshBasicMaterial({ color: INK })); mouth.position.set(0, -.1, .33); mouth.rotation.z = Math.PI; head.add(mouth);
  if (ex.has('grin')) { const t = part(new THREE.BoxGeometry(.24, .06, .05), '#ffffff', 1.15); t.position.set(0, -.12, .32); head.add(t); mouth.visible = false; }
  if (ex.has('fangs')) for (const s of [-1, 1]) { const f = part(CONE(.025, .07), '#ffffff', 0); f.position.set(s * .06, -.14, .33); f.rotation.x = Math.PI; head.add(f); }
  if (ex.has('horns')) for (const s of [-1, 1]) { const h = part(CONE(.07, .26), id === 'dragon' ? '#ffd3f0' : '#ffe9c0'); h.position.set(s * .22, .32, -.02); h.rotation.z = -s * .5; head.add(h); }
  if (ex.has('bandana')) { const b = part(new THREE.TorusGeometry(.33, .05, 8, 28), '#d23a3a', 1.1); b.position.y = .14; b.rotation.x = Math.PI / 2; b.scale.set(1.05, 1, 1); head.add(b); const k = part(S(.07, 10, 8), '#d23a3a'); k.position.set(.1, .12, -.36); head.add(k); }
  if (ex.has('hood')) { const h = part(new THREE.SphereGeometry(.42, 20, 16, 0, Math.PI * 2, 0, Math.PI * .6), L.body); h.position.set(0, -.02, -.08); h.material.side = THREE.DoubleSide; head.add(h); }
  if (ex.has('fin')) { const f = part(CONE(.12, .3), L.skin); f.scale.z = .35; f.position.set(0, .42, -.05); f.rotation.x = -.35; head.add(f); }
  if (ex.has('goggles')) for (const s of [-1, 1]) { const o = part(new THREE.TorusGeometry(.075, .025, 8, 18), '#7a5a2a', 1.15); o.position.set(s * .11, .3, .22); o.rotation.x = -.5; head.add(o); }
  if (ex.has('ears')) for (const s of [-1, 1]) { const e = part(CONE(.11, .2), L.skin); e.position.set(s * .2, .33, 0); e.rotation.z = -s * .35; head.add(e); }
  if (ex.has('cap')) { const c = part(new THREE.SphereGeometry(.37, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#e05a5a'); c.position.y = .06; head.add(c); const v = part(new THREE.CylinderGeometry(.2, .2, .03, 18), '#e05a5a'); v.position.set(0, .1, -.38); v.scale.z = .7; head.add(v); }
  if (ex.has('pandaears')) for (const s of [-1, 1]) { const e = part(S(.11, 12, 10), '#222222'); e.position.set(s * .27, .28, -.02); head.add(e); const p = part(S(.08, 12, 10), '#222222', 0); p.scale.set(1, 1.2, .5); p.position.set(s * .12, .06, .28); head.add(p); }
  if (ex.has('longears')) for (const s of [-1, 1]) { const e = part(CAP(.07, .34), L.skin); e.position.set(s * .13, .55, -.02); e.rotation.z = -s * .15; head.add(e); }
  if (ex.has('wings')) for (const s of [-1, 1]) { const w = part(CONE(.18, .36, 3), '#8a55c9'); w.scale.z = .25; w.position.set(s * .3, .45, -.2); w.rotation.z = -s * 1.1; torso.add(w); }
  let tail = null; if (ex.has('tail')) { tail = part(CAP(.06, .26), L.skin); tail.position.set(0, .12, -.26); tail.rotation.x = -1; torso.add(tail); }
  // soft shadow blob
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.32, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .25, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .01; g.add(blob);
  g.scale.setScalar(scale);
  g.userData = { legs, arms, torso, head, rig, blob };
  // poses: t is time in seconds, k is speed of the run cycle (1 = jog)
  g.pose = (state, t, k = 1) => {
    const w = t * 9 * k, sw = Math.sin(w), lift = Math.abs(Math.cos(w));
    rig.position.y = 0; rig.rotation.set(0, 0, 0); torso.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    let l = 0, a = 0, ay = [0, 0];
    if (state === 'run') { l = sw * .8; a = -sw * .9; rig.position.y = lift * .06; torso.rotation.x = .12; }
    else if (state === 'jump') { l = .5; a = 0; ay = [-2.6, -2.6]; legs[0].rotation.x = -.7; legs[1].rotation.x = .3; }
    else if (state === 'slide') { rig.rotation.x = -1.1; rig.position.y = .1; ay = [-2.8, -2.8]; }
    else if (state === 'sit') { legs[0].rotation.x = legs[1].rotation.x = -1.4; ay = [-1.2, -1.2]; }
    else if (state === 'aim') { l = sw * .6 * Math.min(1, k); ay = [0, -1.5]; }
    else if (state === 'mine') { ay = [0, -1.4 - Math.max(0, Math.sin(t * 14)) * 1.2]; }
    else if (state === 'hit') { torso.rotation.x = -.4; ay = [-2.2, -2.2]; }
    else if (state === 'win') { ay = [-2.8, -2.8]; rig.position.y = Math.abs(Math.sin(t * 8)) * .2; }
    else { rig.position.y = Math.sin(t * 2) * .012; head.rotation.z = Math.sin(t * 1.3) * .05; }
    if (state !== 'jump' && state !== 'sit') { legs[0].rotation.x = l; legs[1].rotation.x = -l; }
    arms[0].rotation.x = ay[0] || a; arms[1].rotation.x = ay[1] || -a;
    if (tail) tail.rotation.y = Math.sin(t * 5) * .5;
    blob.scale.setScalar(1 - Math.min(.6, g.userData.air || 0));
  };
  g.pose('idle', 0);
  return g;
}
