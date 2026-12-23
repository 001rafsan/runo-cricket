// The cricket ground on the table: a round field with mown stripes, the rope, the inner circle and the pitch, the batter
// and the bowler as little 3D RUNO characters, fielders as discs with the fielding side's face, and the ball, which flies
// in an arc on big hits. On your turn: batting, press near the ball, pull back and let go; fielding, pull one of your
// fielders the same way to move him into a gap (or tap "ফিল্ড ঠিক আছে").
import { THREE, PI, V, INK, ink, lights, slab, clock, boardRoot, ground } from './kit3d.js';
import { FR, BR, FIELD, teamOf } from './engine.js';
import { CAST, faceUrl } from './characters.js';
import { hero } from './hero.js';
import { L } from './scene.js';

export const TEAM = ['#e5233a', '#1f78e0'];
const S = 2.35, PULL = .32;
const W = (x, y, h = 0) => V(x * S, .14 + h, y * S);
function paint(g, w) {
  const c = w / 2, R = S / 5.6 * w, rr = (k, col) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, k, 0, 7); g.fill(); };
  g.fillStyle = '#2a6a35'; g.fillRect(0, 0, w, w); rr(R * 1.04, '#3f9a4a');
  g.save(); g.beginPath(); g.arc(c, c, R, 0, 7); g.clip(); for (let i = -12; i < 12; i++) { g.fillStyle = i % 2 ? '#47a852' : '#3f9a4a'; g.fillRect(c + i * R / 6, 0, R / 6, w); } g.restore();
  g.setLineDash([14, 10]); g.strokeStyle = '#ffffffaa'; g.lineWidth = 4; g.beginPath(); g.arc(c, c, R * .52, 0, 7); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#d9c38a'; g.fillRect(c - R * .07, c - R * .5, R * .14, R * .78); g.strokeStyle = '#fff'; g.lineWidth = 4; for (const y of [c - R * .4, c + R * .14]) { g.beginPath(); g.moveTo(c - R * .1, y); g.lineTo(c + R * .1, y); g.stroke(); }
  g.save(); g.globalAlpha = .2; g.font = `${Math.round(R * .2)}px "Lilita One",Impact,sans-serif`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('RUNO', c - R * .5, c + R * .1); g.fillText('RUNO', c + R * .5, c + R * .1); g.restore();
  g.lineWidth = 10; g.strokeStyle = INK; g.strokeRect(5, 5, w - 10, w - 10);
}
function faceTex(char, color) {
  const k = document.createElement('canvas'); k.width = k.height = 256; const g = k.getContext('2d'), T = new THREE.CanvasTexture(k); T.colorSpace = THREE.SRGBColorSpace;
  const base = () => { g.fillStyle = color; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill(); }; base(); T.needsUpdate = true;
  const c = CAST[char]; if (c) { const img = new Image(); img.onload = () => { base(); g.save(); g.beginPath(); g.arc(128, 128, 100, 0, 7); g.clip(); const [hx, hy, hr] = c.head, s = 200 / (hr * 1.05); g.drawImage(img, 128 - hx * s, 128 - hy * s, c.size[0] * s, c.size[1] * s); g.restore(); g.lineWidth = 8; g.strokeStyle = INK; g.beginPath(); g.arc(128, 128, 102, 0, 7); g.stroke(); T.needsUpdate = true; }; img.src = faceUrl(char); }
  return T;
}
export function createBoard({ scene, camera }) {
  lights(scene);
  const root = boardRoot(scene, .3), C = clock(); slab(root, 5.6, 5.6, paint, { px: 1400, edge: '#1f4a26', rim: .24 });
  const rope = new THREE.Mesh(new THREE.TorusGeometry(S, .03, 8, 96).rotateX(PI / 2), new THREE.MeshLambertMaterial({ color: '#1f78e0' })); rope.position.y = .17; root.add(rope);
  const stumpM = new THREE.MeshLambertMaterial({ color: '#f4e2b0' });
  for (const y of [.1, -.36]) for (const dx of [-.025, 0, .025]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .17, 6), stumpM); st.position.copy(W(dx, y, .085)); root.add(st); }
  // batter and bowler: 3D characters
  let chars = ['shark', 'monster'], batter = null, bowler = null;
  function people(G) { const bt = G ? G.bat : 0, want = [chars[bt] || 'shark', chars[1 - bt] || 'monster'], key = want.join();
    if (root.userData.people === key) return; root.userData.people = key; if (batter) root.remove(batter); if (bowler) root.remove(bowler);
    batter = hero(want[0], { scale: .3 }); batter.position.copy(W(.05, .06, 0)); batter.rotation.y = PI; batter.userData.blob.visible = false; const bat = new THREE.Mesh(new THREE.BoxGeometry(.06, .5, .12), new THREE.MeshLambertMaterial({ color: '#d9b77a' })); bat.position.set(0, -.45, .1); batter.userData.arms[1].add(bat); root.add(batter);
    bowler = hero(want[1], { scale: .3 }); bowler.position.copy(W(0, -.45, 0)); bowler.userData.blob.visible = false; root.add(bowler); }
  // fielders and ball
  const discGeo = new THREE.CylinderGeometry(FR * S, FR * S, .07, 28), ringGeo = new THREE.RingGeometry(FR * S * 1.15, FR * S * 1.4, 28).rotateX(-PI / 2);
  const discs = FIELD.map((_, k) => { const top = new THREE.MeshBasicMaterial({ map: faceTex('monster', TEAM[1]) }), side = new THREE.MeshLambertMaterial({ color: TEAM[1] }), m = new THREE.Mesh(discGeo, [side, top, side]); const o = new THREE.Mesh(discGeo, ink); o.scale.set(1.08, 1.25, 1.08); m.add(o);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#fff36a', transparent: true, opacity: .9, depthWrite: false })); ring.position.y = -.03; ring.visible = false; m.add(ring); m.userData = { ring, side, top }; m.castShadow = true; root.add(m); if (k === 0) m.scale.setScalar(.9); return m; });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BR * S * 1.3, 16, 12), new THREE.MeshLambertMaterial({ color: '#c4142f' })); { const o = new THREE.Mesh(ball.geometry, ink); o.scale.setScalar(1.15); ball.add(o); } ball.castShadow = true; root.add(ball);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(BR * S * 1.2, 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .3, depthWrite: false })); root.add(shadow);
  const arrowM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .95, depthWrite: false });
  const arrow = new THREE.Group(); { const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1, .05).rotateX(-PI / 2).translate(.5, 0, 0), arrowM), head = new THREE.Mesh(new THREE.CircleGeometry(.09, 3).rotateX(-PI / 2), arrowM); arrow.add(shaft, head); arrow.userData = { shaft, head }; } arrow.visible = false; root.add(arrow);
  let state = null, me = 0, on = false, busy = false, drag = null, fieldTeam = 1;
  function dress(G) { const ft = G ? 1 - G.bat : 1; if (ft === fieldTeam && discs[0].userData.dressed) return; fieldTeam = ft; discs.forEach(d => { d.userData.dressed = true; d.userData.side.color.set(TEAM[ft]); d.userData.top.map?.dispose(); d.userData.top.map = faceTex(chars[ft] || 'monster', TEAM[ft]); d.userData.top.needsUpdate = true; }); }
  function placeAll(G) { G.field.forEach(([x, y], k) => discs[k].position.copy(W(x, y, .035))); ball.position.copy(W(0, 0, BR * S * 1.3)); shadow.position.copy(W(0, 0, .005)); glow(); }
  function glow() { const G = state; discs.forEach(d => { d.userData.ring.visible = false; }); if (!G || G.over || !on || busy || G.phase !== 'field') return; for (let k = 1; k < discs.length; k++) discs[k].userData.ring.visible = true; }
  function setAim(from, a, p) { arrow.visible = true; arrow.position.set(from.x, .2, from.z); arrow.rotation.y = -a; const len = (.12 + p * .5) * S * .6; arrow.userData.shaft.scale.x = len; arrow.userData.head.position.set(len, 0, 0); arrowM.color.setHSL((1 - p) * .33, 1, .55); }
  async function play(res) {
    busy = true; arrow.visible = false; glow(); const F = res.frames, n = F.length, hit = res.t === 'hit', objs = hit ? [...discs, ball] : discs;
    if (hit && batter) { batter.pose('mine', 0); C.tween(.3, e => batter.pose('mine', e * .25)); }
    await C.tween(n / 50, e => { const f = e * (n - 1), k = Math.floor(f), t = f - k, A = F[k], B = F[Math.min(n - 1, k + 1)];
      objs.forEach((o, j) => { const x = A[j * 2] + (B[j * 2] - A[j * 2]) * t, y = A[j * 2 + 1] + (B[j * 2 + 1] - A[j * 2 + 1]) * t; if (o === ball) { const hh = A[A.length - 1] + (B[B.length - 1] - A[A.length - 1]) * t; ball.position.copy(W(x, y, BR * S * 1.3 + hh * 1.2)); shadow.position.copy(W(x, y, .005)); } else o.position.copy(W(x, y, .035)); }); });
    await C.wait(hit ? .8 : .2); busy = false;
  }
  return {
    root,
    seats(list) { chars = [list[0] || 'shark', list[1] || 'monster']; root.userData.people = ''; discs[0].userData.dressed = false; if (state) { people(state); dress(state); } },
    async sync(G, viewer, { instant = false, res, a } = {}) {
      me = viewer; people(G); dress(G);
      if (!instant && res?.frames && (a?.t === 'hit' || a?.t === 'move')) await play(res);
      state = G; people(G); dress(G); placeAll(G);
    },
    hilite(G, viewer, v) { me = viewer; state = G; on = v; glow(); },
    pointer(type, { x, y, G, can, choose }) {
      if (type === 'up') { if (!drag) return false; const d = drag; drag = null; arrow.visible = false; if (d.p > .05 && can && on && !busy) choose(d.k < 0 ? { t: 'hit', a: d.a, p: d.p } : { t: 'move', i: d.k, a: d.a, p: d.p }); return true; }
      if (!can || !on || busy || !G || G.over) return type === 'move' ? '' : false;
      const pt = ground(camera, root, x, y, .17); if (!pt) return type === 'move' ? '' : false; const fx = pt.x / S, fy = pt.z / S;
      if (type === 'down') {
        if (G.phase === 'bat') { if (Math.hypot(fx, fy) < .3) { drag = { k: -1, a: 0, p: 0 }; return true; } return false; }
        let best = -1, bd = FR * 2.4; for (let k = 1; k < G.field.length; k++) { const d = Math.hypot(G.field[k][0] - fx, G.field[k][1] - fy); if (d < bd) { bd = d; best = k; } } if (best < 0) return false; drag = { k: best, a: 0, p: 0 }; return true; }
      if (drag) { const [px, py] = drag.k < 0 ? [0, 0] : G.field[drag.k], ux = fx - px, uy = fy - py, len = Math.hypot(ux, uy); drag.p = Math.round(Math.min(1, Math.max(0, (len - .02) / PULL)) * 1000) / 1000; drag.a = Math.round(Math.atan2(-uy, -ux) * 1000) / 1000;
        if (drag.p > .02) setAim(W(px, py, 0), drag.a, drag.p); else arrow.visible = false; return 'grabbing'; }
      if (G.phase === 'bat') return Math.hypot(fx, fy) < .3 ? 'grab' : '';
      for (let k = 1; k < G.field.length; k++) if (Math.hypot(G.field[k][0] - fx, G.field[k][1] - fy) < FR * 2.4) return 'grab'; return '';
    },
    drag: () => !!drag || on,
    screen(k) { const o = k < 0 ? ball : discs[k]; const w = o.getWorldPosition(V(0, 0, 0)).project(camera); return [(w.x + 1) / 2 * innerWidth, (1 - w.y) / 2 * innerHeight]; },
    update(dt, T) { root.scale.setScalar(L.tall ? 1.25 : 1.12); root.position.z = L.tall ? -.25 : .2; C.update(dt); const s = 1 + Math.sin(T * 6) * .08; discs.forEach(d => { if (d.userData.ring.visible) d.userData.ring.scale.set(s, 1, s); });
      if (batter && !busy) batter.pose(on && state?.phase === 'bat' ? 'aim' : 'idle', T); if (bowler) bowler.pose('idle', T + 1); },
    clear() { on = false; drag = null; arrow.visible = false; glow(); },
  };
}
