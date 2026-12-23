// The cricket ground on the table: an oval field with a boundary rope, the pitch with stumps at both ends, the bowler,
// two batters in the batting colour, fielders in the fielding colour and a scoreboard. The ball is bowled, hit, run and
// sent to the rope (or over it); a wicket sends the bails flying.
import { THREE, PI, V, INK, ink, lights, slab, piece, recolor, clock, hop, pulse, boardRoot, inkText, sign, rr, die as makeDie } from './kit3d.js';
import { L } from './scene.js';

export const TEAM = ['#e5233a', '#1f78e0'];
const W = 6.4, D = 4.5, RX = 2.85, RZ = 1.95; // the rope is an ellipse
const FAR = V(0, .13, -.85), NEAR = V(0, .13, .85); // batting crease (far) and bowling crease (near)
function paint(g, w, h) {
  const k = w / W, P = (x, z) => [(x + W / 2) * k, (z + D / 2) * k];
  g.fillStyle = '#2f7d34'; g.fillRect(0, 0, w, h);
  g.save(); g.beginPath(); g.ellipse(...P(0, 0), RX * k, RZ * k, 0, 0, PI * 2); g.clip(); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#47a34a' : '#3d9641'; g.fillRect(P(-RX + i * RX / 8, 0)[0], 0, RX / 8 * k + 1, h); } g.restore();
  g.lineWidth = 8; g.strokeStyle = '#fff'; g.beginPath(); g.ellipse(...P(0, 0), RX * k, RZ * k, 0, 0, PI * 2); g.stroke();
  g.setLineDash([14, 14]); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(...P(0, 0), RX * .55 * k, RZ * .62 * k, 0, 0, PI * 2); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#d9c48c'; g.fillRect(...P(-.22, -1.15), .44 * k, 2.3 * k); g.strokeStyle = '#fff'; g.lineWidth = 4; for (const z of [-.85, .85]) { g.beginPath(); g.moveTo(...P(-.3, z)); g.lineTo(...P(.3, z)); g.stroke(); }
  g.save(); g.globalAlpha = .9; inkText(g, 'RUNO CRICKET', w / 2, h * .05, 38, '#ffe9a8'); g.restore();
  g.lineWidth = 10; g.strokeStyle = INK; g.strokeRect(5, 5, w - 10, h - 10);
}
function stumps(root, at) {
  const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#f3e2b8' }), st = [];
  for (const x of [-.045, 0, .045]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .26, 6), wood); s.position.set(x, .13, 0); const o = new THREE.Mesh(s.geometry, ink); o.scale.setScalar(1.4); s.add(o); g.add(s); st.push(s); }
  const bails = [-.0225, .0225].map(x => { const b = new THREE.Mesh(new THREE.BoxGeometry(.05, .012, .012), wood); b.position.set(x, .265, 0); g.add(b); return b; });
  g.position.copy(at).setY(.13); root.add(g); return { g, st, bails };
}
export function createBoard({ scene, camera }) {
  lights(scene);
  const root = boardRoot(scene, .25), C = clock(); slab(root, W, D, paint, { edge: '#1f4f1c' });
  const farS = stumps(root, FAR.clone().add(V(0, 0, -.12))), nearS = stumps(root, NEAR.clone().add(V(0, 0, .12)));
  const SPOTS = [V(0, .13, -1.25), V(-1.0, .13, -1.2), V(1.1, .13, -.9), V(-1.9, .13, .1), V(1.9, .13, .2), V(-1.2, .13, 1.2), V(1.3, .13, 1.25), V(0, .13, -1.75), V(.6, .13, -.5)];
  const fielders = SPOTS.map(v => { const o = piece(TEAM[1], 'pawn', { scale: .5 }); o.position.copy(v); root.add(o); return o; }); // [0] is the keeper
  const bowler = piece(TEAM[1], 'pawn', { scale: .6 }); root.add(bowler);
  const bats = [0, 1].map(() => { const o = piece(TEAM[0], 'pawn', { scale: .6 }); root.add(o); return o; });
  const ball = piece('#c8102e', 'ball', { scale: .22 }); root.add(ball);
  const board = sign(() => {}, { w: 1.7, h: .5, px: 480 }); board.position.set(0, .75, -2.05); root.add(board);
  const dice = makeDie(root, C, { size: .3 }); dice.mesh.position.set(-2.85, .3, 1.95);
  let state = null, shown = '';
  const bowlAt = () => NEAR.clone().add(V(.18, 0, .25)), strikerAt = () => FAR.clone().add(V(-.12, 0, .05)), runnerAt = () => NEAR.clone().add(V(-.22, 0, 0));
  function scoreboard(G) {
    const t = G.bat(), key = `${G.runs}|${G.wkts}|${G.balls}|${G.inns}|${G.over}`; if (key === shown) return; shown = key;
    board.userData.redraw((g, w, h) => { g.fillStyle = '#17161a'; rr(g, 6, 6, w - 12, h - 12, 22); g.fill(); g.lineWidth = 8; g.strokeStyle = '#ffe14a'; g.stroke();
      const b = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
      g.font = '700 64px "Anek Bangla","Hind Siliguri",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = TEAM[t];
      g.fillText(`${b(G.runs[t])}/${b(G.wkts[t])}  (${b(G.overText(t))})`, w / 2, h * .42);
      g.font = '600 34px "Anek Bangla","Hind Siliguri",sans-serif'; g.fillStyle = '#fff';
      g.fillText(G.inns === 1 ? `লক্ষ্য ${b(G.target)} · দরকার ${b(Math.max(0, G.target - G.runs[t]))}` : `প্রথম ইনিংস · ${b(G.overs)} ওভার`, w / 2, h * .78); });
  }
  function place(G) {
    const t = G.bat(); fielders.forEach(o => recolor(o, TEAM[1 - t])); recolor(bowler, TEAM[1 - t]); bats.forEach(o => recolor(o, TEAM[t]));
    bowler.position.copy(bowlAt()); bats[G.strike].position.copy(strikerAt()); bats[1 - G.strike].position.copy(runnerAt());
    ball.position.copy(bowlAt()).setY(.42); ball.visible = !G.over; [bowler, ...bats].forEach(o => { o.visible = !G.over || true; o.rotation.z = 0; });
    for (const s of [farS, nearS]) { s.st.forEach(x => { x.rotation.set(0, 0, 0); }); s.bails.forEach((b, i) => { b.position.set(i ? .0225 : -.0225, .265, 0); b.rotation.set(0, 0, 0); }); }
    bats[G.strike].userData.ring.visible = !G.over && G.phase === 'bat'; bowler.userData.ring.visible = !G.over && G.phase === 'bowl';
    scoreboard(G);
  }
  const fly = (to, h, dur) => { const a = ball.position.clone(); return C.tween(dur, e => { ball.position.lerpVectors(a, to, e); ball.position.y += Math.sin(PI * e) * h; }); };
  const rope = ang => V(Math.cos(ang) * RX * .98, .18, Math.sin(ang) * RZ * .98);
  async function runs(G0, n) { let s = G0.strike; for (let i = 0; i < n; i++) { const a = bats[s], b = bats[1 - s], pa = (i % 2 ? runnerAt() : strikerAt()), pb = (i % 2 ? strikerAt() : runnerAt()); await Promise.all([hop(C, a, pb, { h: .08, dur: .32 }), hop(C, b, pa, { h: .08, dur: .32 })]); } }
  return {
    root,
    async sync(G, viewer, { instant = false, res } = {}) {
      if (!instant && res && state && res.t === 'bat') {
        place(state); const b0 = bowler.position.clone();
        await C.tween(.25, e => { bowler.position.z = b0.z + .4 * (1 - e) - .1 * e; }); ball.position.copy(bowler.position).setY(.42);
        await fly(strikerAt().add(V(.12, 0, -.02)).setY(.22), .12, .32);
        if (res.wide) await fly(FAR.clone().add(V(.55, .2, -.45)), .05, .25);
        else if (res.out) { if (res.k === 'loft' || res.k === 'pull') { const f = fielders[1 + Math.floor(Math.random() * 6)]; await fly(f.position.clone().setY(.4), 1.3, .65); }
          else { await fly(FAR.clone().add(V(0, .2, -.12)), .02, .12); await C.tween(.4, e => { farS.bails.forEach((b, i) => { b.position.set((i ? 1 : -1) * (.0225 + e * .2), .265 + Math.sin(PI * e) * .3, -e * .2); b.rotation.z = e * 6; }); farS.st.forEach((s, i) => { s.rotation.x = -e * .5; s.rotation.z = (i - 1) * e * .3; }); }); } }
        else if (res.runs === 6) { const a = -PI / 2 + (Math.random() - .5) * 2.4; await fly(rope(a).multiplyScalar(1.15).setY(.3), 2.2, .9); }
        else if (res.runs === 4) { const a = (Math.random() < .5 ? -PI / 2 : PI / 2) + (Math.random() - .5) * 2.6; await fly(rope(a), .08, .7); }
        else if (res.runs > 0) { const a = Math.random() * PI * 2, to = V(Math.cos(a) * RX * .5, .2, Math.sin(a) * RZ * .5); await Promise.all([fly(to, .4, .5), runs(state, res.runs)]); }
        else await fly(fielders[0].position.clone().setY(.3), .05, .25);
        await C.wait(.25);
      }
      state = G; place(G);
    },
    hilite() {},
    async roll(v, ms) { await dice.roll(v, ms); },
    show(v) { dice.show(v); },
    update(dt, T) { root.scale.setScalar(L.tall ? .88 : 1); root.position.z = L.tall ? -.4 : .25; C.update(dt); pulse([bowler, ...bats], T); const inv = root.quaternion.clone().invert(); board.quaternion.copy(inv).multiply(camera.quaternion); },
    clear() {},
  };
}
