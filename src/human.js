// A realistic person for the RUNO games: one skinned mesh (one draw call) with 18 bones, posed by a small solver instead of
// recorded motion. A pose says where the pelvis, chest, head, feet and hands (or the bat) are; two-bone IK does the rest.
//   const D = await loadHuman(url), h = new Human(D, { parts: ROLE.batter, map: paintKit({...}) }); scene.add(h.g);
//   h.play(CLIP.drive, .1); each frame: h.tick(dt)
// Local space: facing +z, left = +x, metres, feet on y = 0. Angles in degrees.
import * as THREE from 'three';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D2R = Math.PI / 180;
const BN = ['pelvis', 'spine', 'chest', 'neck', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'bat'];
const I = Object.fromEntries(BN.map((b, i) => [b, i])), SWAP = BN.map(b => I[b.endsWith('L') ? b.slice(0, -1) + 'R' : b.endsWith('R') && b !== 'R' ? b.slice(0, -1) + 'L' : b]);

export async function loadHuman(url) {
  let b = new Uint8Array(await (await fetch(url)).arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), o = b.byteOffset + 4 + n;
  return { ...head, buf: b.buffer, o, cache: new Map() };
}
export const ROLE = {
  batter: ['head', 'arms', 'gloves', 'shirt', 'collar', 'legs', 'shoes', 'helmet', 'pads', 'bat'],
  bowler: ['head', 'arms', 'hands', 'shirt', 'collar', 'legs', 'shoes', 'hair'], bowler2: ['head', 'arms', 'hands', 'shirt', 'collar', 'legs', 'shoes', 'hair2', 'beard'],
  fielder: ['head', 'arms', 'hands', 'shirt', 'collar', 'legs', 'shoes', 'hairc', 'cap'], keeper: ['head', 'arms', 'kgloves', 'shirt', 'collar', 'legs', 'shoes', 'helmet', 'pads'],
  umpire: ['head', 'arms', 'hands', 'shirt', 'collar', 'legs', 'shoes', 'sunhat'], person: ['head', 'arms', 'hands', 'shirt', 'collar', 'legs', 'shoes', 'hair'],
};
// one geometry per set of parts, shared by everyone who wears it
function geometry(D, parts, lod) {
  const key = parts.join() + lod; if (D.cache.has(key)) return D.cache.get(key);
  const list = parts.map(n => D.parts.find(p => p.n === n && p.l === lod)).filter(Boolean), nv = list.reduce((a, p) => a + p.v, 0), nt = list.reduce((a, p) => a + p.t, 0);
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), uv = new Uint16Array(nv * 2), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), ix = new (nv > 65535 ? Uint32Array : Uint16Array)(nt * 3);
  let v = 0, t = 0;
  for (const p of list) {
    const dv = new DataView(D.buf, D.o + p.o, p.v * 24), base = p.n === 'bat' ? 0 : .9;
    for (let i = 0; i < p.v; i++) { const a = i * 24, k = v + i;
      pos[k * 3] = dv.getInt16(a, true) / 20000; pos[k * 3 + 1] = dv.getInt16(a + 2, true) / 20000 + base; pos[k * 3 + 2] = dv.getInt16(a + 4, true) / 20000;
      for (let j = 0; j < 3; j++) nor[k * 4 + j] = dv.getInt8(a + 6 + j); const ao = dv.getUint8(a + 9); col[k * 4] = col[k * 4 + 1] = col[k * 4 + 2] = ao; col[k * 4 + 3] = 255;
      uv[k * 2] = dv.getUint16(a + 10, true); uv[k * 2 + 1] = dv.getUint16(a + 12, true); for (let j = 0; j < 4; j++) { si[k * 4 + j] = dv.getUint8(a + 14 + j); sw[k * 4 + j] = dv.getUint8(a + 18 + j); } }
    const src = new Uint16Array(D.buf, D.o + p.o + p.v * 24, p.t * 3); for (let i = 0; i < src.length; i++) ix[t + i] = src[i] + v; v += p.v; t += p.t * 3;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  g.boundingSphere = new THREE.Sphere(v3(0, 1, 0), 2.2); D.cache.set(key, g); return g;
}

// ---- the solver
const UA = .285, FA = .255, TH = Math.hypot(.01, .43, .01), SHN = Math.hypot(.005, .415, .025), A = Math.SQRT1_2;
const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1), m4 = new THREE.Matrix4(), E = new THREE.Euler();
const basis = (q, p, s) => q.setFromRotationMatrix(m4.makeBasis(p, s, tc.crossVectors(p, s))), tc = v3();
const inv = (p, s) => { p = p.clone().normalize(); s = s.clone().addScaledVector(p, -p.dot(s)).normalize(); return basis(new THREE.Quaternion(), p, s).invert(); };
const REST = { armL: inv(v3(A, -A, 0), Z), armR: inv(v3(-A, -A, 0), Z), thigh: s => inv(v3(.01 * s, -.43, .01), Z), shin: s => inv(v3(.005 * s, -.415, -.025), Z), gripL: inv(Z, v3(A, -A, 0)), gripR: inv(Z, v3(-A, -A, 0)) };
const RT = { L: REST.thigh(1), R: REST.thigh(-1) }, RS = { L: REST.shin(1), R: REST.shin(-1) }, ARMD = { L: v3(A, -A, 0), R: v3(-A, -A, 0) };
const euler = (q, a, o = 0) => q.setFromEuler(E.set(a[o + 1] * D2R, a[o] * D2R, a[o + 2] * D2R, 'YXZ'));
const t1 = v3(), t2 = v3(), t3 = v3(), t4 = v3(), t5 = v3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function limb(a, target, l1, l2, pole, mid, end) { // two-bone IK: the joint lies towards the pole
  t1.subVectors(target, a); let d = t1.length(); t1.divideScalar(d || 1); d = Math.min(l1 + l2 - .0008, Math.max(Math.abs(l1 - l2) + .02, d));
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), h = l1 * Math.sqrt(Math.max(0, 1 - c * c)); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)); if (t2.lengthSq() < 1e-6) t2.set(0, 0, 1).addScaledVector(t1, -t1.z); t2.normalize();
  mid.copy(a).addScaledVector(t1, l1 * c).addScaledVector(t2, h); end.copy(a).addScaledVector(t1, d);
}
function along(q, dir, sec, sgn, rest) { t3.copy(dir).normalize(); t4.copy(sec).multiplyScalar(sgn).addScaledVector(t3, -sgn * sec.dot(t3)); if (t4.lengthSq() < 1e-6) t4.set(0, 0, 1).addScaledVector(t3, -t3.z); t4.normalize(); return basis(q, t3, t4).multiply(rest); }

class Frame { constructor() { this.p = BN.map(() => v3()); this.q = BN.map(() => new THREE.Quaternion()); } copy(f) { for (let i = 0; i < 18; i++) { this.p[i].copy(f.p[i]); this.q[i].copy(f.q[i]); } } }
const sh = v3(), pole = v3(), tg = v3(), bd = v3(), bn = v3(), bp = v3(), fd = v3(), wr = v3();
export const BASE = { hip: [0, .945, 0], hr: [0, 0, 0], ch: [0, 2, 0], hd: [0, 0, 0], lf: [.1, 0, 0, 8, 0], rf: [-.1, 0, 0, -8, 0], la: [.10, -.52, .05, .3, 0, -1], ra: [-.10, -.52, .05, -.3, 0, -1] };
// pose -> bones. la/ra: hand from shoulder in the chest's frame (or the body's own space with world: 1), then the elbow's pole
export function solve(P, f, S = null) {
  const p = f.p, q = f.q; p[0].set(...P.hip); euler(q[0], P.hr); euler(qa, P.ch); q[2].copy(q[0]).multiply(qa); q[1].copy(q[0]).slerp(q[2], .5);
  p[1].set(0, .11, -.005).applyQuaternion(q[0]).add(p[0]); p[2].set(0, .20, -.005).applyQuaternion(q[1]).add(p[1]); p[3].set(0, .23, -.005).applyQuaternion(q[2]).add(p[2]);
  euler(qa, P.hd); if (P.look) { q[4].copy(qa); } else q[4].copy(q[2]).multiply(qa); q[3].copy(q[2]).slerp(q[4], .5); p[4].set(0, .095, .015).applyQuaternion(q[3]).add(p[3]);
  // legs
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, F = s === 'L' ? P.lf : P.rf, th = I['thigh' + s], sn = I['shin' + s], ft = I['foot' + s];
    p[th].set(k * .09, -.02, 0).applyQuaternion(q[0]).add(p[0]); const pit = F[4] || 0, up = F[2] + (pit > 0 ? Math.sin(pit * D2R) * .135 : -Math.sin(pit * D2R) * .05); tg.set(F[0], .085 + up, F[1]);
    const ky = ((F[3] * .6 + P.hr[0] * .4) + (F[5] || 0) + k * 6) * D2R; pole.set(Math.sin(ky), .12, Math.cos(ky)); limb(p[th], tg, TH, SHN, pole, p[sn], p[ft]);
    t5.subVectors(p[sn], p[th]); along(q[th], t5, pole, 1, RT[s]); t5.subVectors(p[ft], p[sn]); along(q[sn], t5, pole, 1, RS[s]); q[ft].setFromEuler(E.set(pit * D2R, F[3] * D2R, (F[6] || 0) * D2R, 'YXZ')); }
  // arms: free, or holding the bat
  const B = P.bat, grip = B ? (P.hold || 'LR') : ''; if (B) { bp.set(B[0], B[1], B[2]); bd.set(B[3], B[4], B[5]).normalize(); bn.set(B[6], B[7], B[8]).addScaledVector(bd, -(bd.x * B[6] + bd.y * B[7] + bd.z * B[8])).normalize(); }
  for (const s of ['R', 'L']) { const k = s === 'L' ? 1 : -1, H = s === 'L' ? P.la : P.ra, u = I['uarm' + s], fa = I['farm' + s], hn = I['hand' + s], sr = P.shrug || 0;
    sh.set(k * (.170 - .02 * sr), .175 + .045 * sr, -.005); p[u].copy(sh).applyQuaternion(q[2]).add(p[2]);
    if (grip.includes(s)) { // both ends agree: the fist closes on the handle and the forearm meets the wrist
      const at = s === 'L' ? .075 : .185; tg.copy(bp).addScaledVector(bd, at); pole.set(k * .55, -.75, -.35).applyQuaternion(q[2]); fd.subVectors(tg, p[u]);
      for (let n = 0; n < 3; n++) { along(q[hn], bd, fd, 1, s === 'L' ? REST.gripL : REST.gripR); wr.copy(ARMD[s]).multiplyScalar(-.078).applyQuaternion(q[hn]).add(tg); limb(p[u], wr, UA, FA, pole, p[fa], p[hn]); fd.subVectors(p[hn], p[fa]); }
    } else {
      tg.set(H[0], H[1], H[2]); pole.set(H[3], H[4], H[5]); if (!P.world) { tg.applyQuaternion(q[2]); pole.applyQuaternion(q[2]); } if (P.abs) tg.set(H[0], H[1], H[2]); else tg.add(p[u]); limb(p[u], tg, UA, FA, pole, p[fa], p[hn]);
    }
    const R = s === 'L' ? REST.armL : REST.armR; t5.subVectors(p[fa], p[u]); along(q[u], t5, pole, -1, R); t5.subVectors(p[hn], p[fa]); along(q[fa], t5, pole, -1, R);
    if (!grip.includes(s)) { q[hn].copy(q[fa]); const tw = s === 'L' ? P.lt : P.rt; if (tw) { qa.setFromAxisAngle(ARMD[s], tw * D2R); q[hn].multiply(qa); } }
  }
  const b = I.bat; if (B) { p[b].copy(bp); t3.crossVectors(t4.copy(bd).negate(), bn); q[b].setFromRotationMatrix(m4.makeBasis(t3, t4, bn)); }
  else if (P.bh) { bd.set(P.bh[0], P.bh[1], P.bh[2]).applyQuaternion(q[2]).normalize(); bn.set(P.bh[3], P.bh[4], P.bh[5]).applyQuaternion(q[2]).addScaledVector(bd, -bd.dot(t3.set(P.bh[3], P.bh[4], P.bh[5]).applyQuaternion(q[2]))).normalize(); // the bat hangs from the right hand
    fd.subVectors(p[I.handR], p[I.farmR]); along(q[I.handR], bd, fd, 1, REST.gripR); p[b].copy(ARMD.R).multiplyScalar(.078).applyQuaternion(q[I.handR]).add(p[I.handR]).addScaledVector(bd, -.185); t3.crossVectors(t4.copy(bd).negate(), bn); q[b].setFromRotationMatrix(m4.makeBasis(t3, t4, bn)); }
  else p[b].set(0, -50, 0);
}

export class Human {
  constructor(D, { parts = ROLE.person, lod = 0, map, rough = null, scale = 1, wide = 1, mirror = false } = {}) {
    this.g = new THREE.Group(); this.bones = BN.map(() => new THREE.Bone()); this.g.add(...this.bones);
    const invs = D.rest.map(r => new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2])); this.mat = new THREE.MeshStandardMaterial({ map, roughness: rough ? 1 : .82, roughnessMap: rough, vertexColors: true, envMapIntensity: .8 });
    this.geo = [geometry(D, parts, lod), geometry(D, parts, 1)]; this.mesh = new THREE.SkinnedMesh(this.geo[0], this.mat); this.mesh.bind(new THREE.Skeleton(this.bones, invs), new THREE.Matrix4()); this.mesh.castShadow = true; this.mesh.receiveShadow = lod === 0; this.mesh.boundingSphere = new THREE.Sphere(v3(0, 1, 0), 2.4); this.g.add(this.mesh);
    this.g.scale.set(scale * wide, scale, scale * wide); this.mirror = mirror; this.f = new Frame(); this.from = new Frame(); this.t = 0; this.fade = 0; this.ft = 0; this.fn = () => BASE; this.speed = 1; this.tick(0);
  }
  // fewer triangles for a person who is small on the screen: 0 = all of them, 1 = the light version
  detail(k) { const g = this.geo[k]; if (this.mesh.geometry !== g) this.mesh.geometry = g; }
  // start a clip: a function of seconds -> pose. fade: seconds to melt from the present pose
  play(fn, fade = .15, { t = 0, speed = 1 } = {}) { this.from.copy(this.f); this.fn = fn; this.t = t; this.fade = fade; this.ft = 0; this.speed = speed; return this; }
  // hands to a point in the world (catching, picking up): w 0..1
  reach(point, w = 1) { this.rp = point; this.rw = w; }
  tick(dt) {
    this.t += dt * this.speed; this.ft += dt; let P = this.fn(this.t); const f = this.f;
    if (this.rp && this.rw > 0) { P = { ...P }; this.g.updateWorldMatrix(true, false); const l = this.g.worldToLocal(tg.copy(this.rp).clone()); if (this.mirror) l.x = -l.x; solve(P, f); const cl = f.p[2], iq = qb.copy(f.q[2]).invert(); for (const [k, u, s] of [['la', I.uarmL, 1], ['ra', I.uarmR, -1]]) { const w = l.clone().sub(f.p[u]).applyQuaternion(iq); w.x += s * .035; const len = w.length(); w.multiplyScalar(Math.min(1, .54 / len) * Math.max(0, 1 - .06 / len)); P[k] = P[k].map((v, i) => i < 3 ? v + (w.getComponent(i) - v) * this.rw : v); } void cl; }
    solve(P, f);
    const k = this.fade > 0 ? Math.min(1, this.ft / this.fade) : 1, e = k * k * (3 - 2 * k), R = this.from;
    if (k < 1) for (let i = 0; i < 18; i++) { if (i === 17 && (f.p[17].y < -9 || R.p[17].y < -9)) continue; f.p[i].lerpVectors(R.p[i], f.p[i], e); f.q[i].slerpQuaternions(R.q[i], f.q[i], e); }
    for (let i = 0; i < 18; i++) { const b = this.bones[i], j = this.mirror ? SWAP[i] : i; b.position.copy(f.p[j]); b.quaternion.copy(f.q[j]); if (this.mirror) { b.position.x *= -1; b.quaternion.y *= -1; b.quaternion.z *= -1; } }
  }
  // a bone's point in the world (the hand that holds the ball, the head for a camera)
  at(bone, out = v3(), off = null) { const b = this.bones[I[this.mirror && /[LR]$/.test(bone) ? BN[SWAP[I[bone]]] : bone]]; this.g.updateWorldMatrix(true, false); if (off) out.set(...off).applyQuaternion(b.quaternion).add(b.position); else out.copy(b.position); return this.g.localToWorld(out); }
  palm(s = 'R', out = v3()) { const m = this.mirror ? -1 : 1; return this.at('hand' + s, out, [(s === 'L' ? 1 : -1) * m * .055, -.055, .0]); }
  dispose() { this.g.removeFromParent(); this.mat.map?.dispose(); this.mat.dispose(); this.mesh.skeleton.dispose(); }
}

// ---------------------------------------------------------------- motion
// keys([t, pose], ...): smooth curves through the poses; a pose only names what changes
export function keys(...list) {
  const ch = {}, base = list[0][1]; for (const [t, P] of list) for (const k in P) if (Array.isArray(P[k])) (ch[k] ||= []).push([t, P[k]]);
  const flags = Object.fromEntries(Object.entries(base).filter(([, v]) => !Array.isArray(v))), end = list[list.length - 1][0];
  const f = t => { const o = { ...BASE, ...flags }; for (const k in ch) o[k] = curve(ch[k], t); return o; }; f.end = end; return f;
}
function curve(K, t) {
  const n = K.length; if (t <= K[0][0] || n === 1) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (K[i + 1][0] < t) i++;
  const [ta, a] = K[i], [tb, b] = K[i + 1], h = tb - ta, s = (t - ta) / h, p = K[i - 1], q = K[i + 2], s2 = s * s, s3 = s2 * s;
  return a.map((v, j) => { const w = b[j] ?? v, m0 = p ? ((w - (p[1][j] ?? v)) / (tb - p[0])) * h : 0, m1 = q ? (((q[1][j] ?? w) - v) / (q[0] - ta)) * h : 0; return (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * w + (s3 - s2) * m1; });
}
export const mix = (a, b, w) => { const o = { ...a, ...b }; for (const k in a) if (Array.isArray(a[k]) && Array.isArray(b[k])) o[k] = a[k].map((v, i) => v + ((b[k][i] ?? v) - v) * w); return o; };
// an arm swinging in the body's own plane: angle forward, elbow bend, how far out
export function arm(s, fwd, bend, out = .12) { const a = fwd * D2R, b = (fwd + bend) * D2R, k = s === 'L' ? 1 : -1; return [k * (out * UA + .02 - .10 * Math.sin(bend * D2R)), -Math.cos(a) * UA - Math.cos(b) * FA, Math.sin(a) * UA + Math.sin(b) * FA, k * .35, -.25, -1]; }
// walking and running at v metres a second; ph = how far through the stride (0..1)
export function gait(ph, v, { bat = false, lean = null } = {}) {
  const r = Math.min(1, Math.max(0, (v - 1.6) / 3)), duty = .62 - r * .36, span = v / rate(v) * duty, a = span * (.42 - r * .06), b = span - a, P = { ...BASE };
  const foot = o => { const f = ((ph + o) % 1 + 1) % 1; if (f < duty) { const s = f / duty; return [a - span * s, 0, -14 * Math.max(0, 1 - s * 5) + (20 + 38 * r) * Math.max(0, (s - .62) / .38) ** 1.4]; }
    const s = (f - duty) / (1 - duty), e = s * s * (3 - 2 * s); return [-b + span * e, (.07 + .36 * r) * Math.sin(Math.PI * Math.min(1, s * 1.12) ** .72) * (1 - .25 * s), (20 + 50 * r) * (1 - s) ** 1.3 - 14 * s]; };
  const L = foot(0), R = foot(.5), c = Math.cos(ph * 2 * Math.PI - .5), w = 2 * Math.PI, bob = Math.cos(ph * 2 * w - 1.2 - r * 1.2); P.lf = [.085 - .02 * r, L[0], L[1], 4, L[2]]; P.rf = [-.085 + .02 * r, R[0], R[1], -4, R[2]];
  P.hip = [Math.sin(ph * w) * .02 * (1 - r), .935 - .035 * r + bob * (.012 + .024 * r), 0]; P.hr = [-c * (5 + 5 * r), 3 + 6 * r, -Math.sin(ph * w) * 3]; P.ch = [c * (9 + 10 * r), lean ?? (1 + 7 * r), 0]; P.hd = [-c * 5, -4 - 9 * r, 0];
  const sw = 22 + 26 * r, be = 18 + 78 * r; P.la = arm('L', -c * sw + 6 * r, be + c * -10 * r); P.ra = arm('R', c * sw + 6 * r, be + c * 10 * r); if (bat) { P.bh = [-.15, -.35 - .2 * c, .9, -.9, 0, -.2]; P.ra = arm('R', c * sw * .6 + 4, 40 + 20 * r); } return P;
}
export const rate = v => v < 2.2 ? .55 + v * .28 : 1.05 + v * .088; // strides a second
export const running = (v, o = {}) => { let s = null; return t => { s ??= 0; return gait(t * rate(v) + (o.ph || 0), v, o); }; };
const breathe = (P, a = 1) => t => { const s = Math.sin(t * 1.9) * a, o = { ...P }; o.hip = [P.hip[0] + Math.sin(t * .7) * .006 * a, P.hip[1] + s * .004, P.hip[2]]; o.ch = [P.ch[0], P.ch[1] + s * .8, P.ch[2]]; o.hd = [P.hd[0] + Math.sin(t * .53) * 4 * a, P.hd[1], P.hd[2]]; return o; };

const STAND = { ...BASE, hip: [0, .935, 0], hr: [0, 0, 0], la: [.09, -.50, .10, .4, 0, -1], ra: [-.09, -.50, .10, -.4, 0, -1] };
// -- batting: +z is towards the bowler, -x the off side (right-hander)
const ST = { hip: [.05, .865, -.02], hr: [-92, 14, 0], ch: [8, 24, 0], hd: [76, -10, 6], lf: [.02, .19, 0, -72, 0], rf: [.05, -.20, 0, -96, 0], bat: [-.235, .862, -.10, -.03, -.955, -.28, -.05, -.28, .95] };
const BL = { hip: [.05, .855, -.06], hr: [-92, 13, 0], ch: [2, 22, 0], hd: [80, -10, 6], lf: [.02, .24, 0, -66, 8], rf: [.05, -.22, 0, -96, 0], bat: [-.20, 1.05, -.24, -.10, .80, -.58, -.15, .58, .80] };
const REL = { hip: [0, .925, .1], hr: [-50, 5, 0], ch: [10, 8, 0], hd: [40, -4, 0] };
const batKeys = (...k) => keys([0, BL], ...k);
const DRIVE = (o = 0) => batKeys( // o: how far to the off side the front foot and the bat go
  [.06, { hip: [-.02 - o * .05, .85, .12], hr: [-84, 14, 0], ch: [12, 24, 0], hd: [70, -14, 5], lf: [-.10 - o * .12, .46, .04, -58, -8], rf: [.05, -.22, 0, -92, 4], bat: [-.24 - o * .06, 1.10, -.06, -.08, .10, -.99, -.12, .98, .12] }],
  [.12, { hip: [-.07 - o * .08, .815, .26], hr: [-70, 16, 0], ch: [20, 28, -4], hd: [52, -22, 4], lf: [-.13 - o * .16, .62, 0, -48, 0], rf: [.05, -.22, 0, -84, 22], bat: [-.27 - o * .14, .985, .50, -.02, -.985, .12, -.05 - o * .35, .10, .98] }],
  [.19, { hip: [-.08 - o * .08, .82, .32], hr: [-58, 14, 0], ch: [26, 22, -6], hd: [40, -20, 2], bat: [-.24 - o * .18, 1.20, .68, -.05 - o * .3, -.18, .96, -.1, .96, .18] }],
  [.30, { hip: [-.08 - o * .08, .835, .33], hr: [-46, 10, 0], ch: [30, 10, -8], hd: [26, -12, 0], rf: [.04, -.20, 0, -72, 34], bat: [-.10 - o * .12, 1.50, .52, .12, .72, .62, .1, .62, -.76] }],
  [.42, { hip: [-.07 - o * .08, .84, .33], hr: [-44, 8, 0], ch: [32, 6, -8], hd: [22, -10, 0], bat: [.02 - o * .08, 1.58, .40, .42, .62, -.62, .1, .70, .70] }],
  [1.3, { hip: [-.06 - o * .08, .85, .31], hr: [-46, 7, 0], ch: [32, 5, -7], hd: [22, -8, 0], lf: [-.13 - o * .16, .62, 0, -48, 0], rf: [.04, -.20, 0, -72, 30], bat: [.02 - o * .08, 1.55, .40, .42, .60, -.64, .1, .72, .69] }],
  [2.0, { hip: [0, .925, .12], hr: [-34, 4, 0], ch: [14, 6, 0], hd: [24, -4, 0], lf: [.04, .28, 0, -28, 0], rf: [-.02, -.06, 0, -64, 0], bat: [-.20, 1.05, .30, -.35, -.86, .30, .3, .2, .9] }]);
const LOFT = batKeys(
  [.06, { hip: [-.01, .845, .08], hr: [-86, 8, 0], ch: [6, 16, 0], hd: [76, -8, 4], lf: [-.06, .44, .03, -50, -8], rf: [.05, -.24, 0, -92, 0], bat: [-.22, 1.14, -.10, -.06, .22, -.97, -.12, .97, .22] }],
  [.12, { hip: [-.03, .84, .18], hr: [-60, 4, 6], ch: [22, 12, -4], hd: [44, -14, 2], lf: [-.08, .54, 0, -36, 0], rf: [.05, -.24, 0, -80, 26], bat: [-.20, .98, .50, 0, -.93, .36, 0, .36, .93] }],
  [.19, { hip: [-.03, .87, .22], hr: [-40, -2, 8], ch: [30, 2, -6], hd: [22, -6, 0], bat: [-.14, 1.34, .62, -.02, .20, .98, 0, .98, -.20] }],
  [.30, { hip: [-.02, .90, .24], hr: [-24, -4, 6], ch: [34, -8, -8], hd: [4, 2, 0], rf: [.03, -.18, 0, -60, 42], bat: [.10, 1.66, .34, .25, .80, .05, .05, .1, -.99] }],
  [.44, { hip: [-.02, .905, .24], hr: [-20, -3, 4], ch: [38, -8, -8], hd: [0, 0, 0], bat: [.20, 1.60, .10, .45, .05, -.89, .2, .96, .15] }],
  [1.4, { hip: [-.02, .905, .23], hr: [-20, -2, 4], ch: [36, -6, -7], hd: [0, -2, 0], lf: [-.08, .54, 0, -36, 0], rf: [.03, -.18, 0, -60, 38], bat: [.20, 1.58, .10, .45, .0, -.89, .2, .97, .12] }],
  [2.1, { ...REL, lf: [.04, .28, 0, -28, 0], rf: [-.02, -.06, 0, -64, 0], bat: [-.20, 1.05, .26, -.35, -.86, .30, .3, .2, .9] }]);
const PULL = batKeys(
  [.06, { hip: [.04, .87, -.14], hr: [-78, 6, 0], ch: [-4, 10, 0], hd: [80, -8, 4], lf: [.10, .16, .05, -40, 0], rf: [-.02, -.40, 0, -90, 0], bat: [-.20, 1.30, -.34, -.34, .30, -.89, -.2, .9, .4] }],
  [.12, { hip: [.05, .88, -.12], hr: [-36, 2, 0], ch: [14, 6, 4], hd: [22, -8, 0], lf: [.24, .10, 0, -14, 0], rf: [-.02, -.40, 0, -64, 18], bat: [-.02, 1.26, .34, -.86, -.16, .48, .48, 0, .87] }],
  [.19, { hip: [.07, .89, -.10], hr: [-2, 0, 0], ch: [26, 4, 4], hd: [-16, -4, 0], bat: [.20, 1.26, .40, .42, -.04, .90, .9, .05, -.42] }],
  [.30, { hip: [.08, .90, -.08], hr: [18, -2, 0], ch: [34, 0, 0], hd: [-28, -2, 0], lf: [.26, .10, 0, 4, 0], rf: [-.03, -.36, 0, -30, 40], bat: [.40, 1.44, .12, .70, .36, -.62, .1, .8, .5] }],
  [1.3, { hip: [.08, .90, -.08], hr: [18, -2, 0], ch: [34, 0, 0], hd: [-28, -2, 0], bat: [.40, 1.42, .10, .66, .30, -.68, .1, .85, .45] }],
  [2.0, { ...REL, hip: [.06, .925, -.05], lf: [.14, .14, 0, -20, 0], rf: [-.02, -.16, 0, -50, 0], bat: [-.18, 1.05, .20, -.35, -.86, .30, .3, .2, .9] }]);
const CUT = batKeys(
  [.06, { hip: [.02, .85, -.18], hr: [-104, 12, 0], ch: [-8, 22, 0], hd: [88, -10, 4], lf: [.02, .10, .03, -80, 0], rf: [-.14, -.42, 0, -118, 0], bat: [-.24, 1.28, -.36, -.30, .48, -.82, -.2, .8, .5] }],
  [.12, { hip: [-.02, .83, -.18], hr: [-100, 18, 0], ch: [4, 28, 0], hd: [76, -22, 2], rf: [-.16, -.42, 0, -118, 0], bat: [-.52, 1.06, -.02, -.80, -.46, .38, -.30, .10, .94] }],
  [.19, { hip: [-.02, .84, -.17], hr: [-90, 16, 0], ch: [14, 22, 0], hd: [60, -18, 0], bat: [-.52, 1.12, .20, -.42, -.10, .90, .5, .84, .3] }],
  [.32, { hip: [-.01, .86, -.15], hr: [-78, 10, 0], ch: [22, 12, 0], hd: [44, -10, 0], bat: [-.26, 1.42, .28, .30, .52, .80, .2, .7, -.6] }],
  [1.2, { hip: [-.01, .87, -.15], hr: [-78, 9, 0], ch: [22, 11, 0], hd: [44, -10, 0], lf: [.02, .10, 0, -76, 0], bat: [-.24, 1.42, .26, .34, .52, .76, .2, .7, -.6] }],
  [2.0, { ...REL, lf: [.04, .22, 0, -28, 0], rf: [-.04, -.14, 0, -64, 0], bat: [-.20, 1.05, .24, -.35, -.86, .30, .3, .2, .9] }]);
const GLANCE = batKeys(
  [.06, { hip: [.02, .86, .04], hr: [-86, 12, 0], ch: [10, 20, 0], hd: [74, -14, 4], lf: [-.02, .38, .03, -50, -6], rf: [.05, -.22, 0, -94, 0], bat: [-.18, 1.12, .02, -.06, -.20, -.97, .1, .97, -.2] }],
  [.12, { hip: [0, .85, .12], hr: [-70, 14, 0], ch: [18, 22, 0], hd: [54, -20, 2], lf: [-.02, .44, 0, -36, 0], rf: [.05, -.22, 0, -86, 12], bat: [-.14, 1.0, .42, .02, -.985, .02, .55, .02, .83] }],
  [.20, { hip: [.01, .86, .14], hr: [-52, 10, 0], ch: [26, 14, 0], hd: [28, -14, 0], bat: [.02, 1.14, .50, .52, -.52, .68, .78, .6, -.1] }],
  [.34, { hip: [.01, .87, .14], hr: [-42, 7, 0], ch: [28, 8, 0], hd: [18, -10, 0], bat: [.14, 1.30, .44, .74, .22, .62, .3, .8, -.6] }],
  [1.2, { hip: [.01, .88, .14], hr: [-42, 6, 0], ch: [28, 7, 0], hd: [18, -8, 0], bat: [.14, 1.28, .42, .74, .18, .62, .3, .8, -.6] }],
  [2.0, { ...REL, lf: [.04, .28, 0, -28, 0], rf: [-.02, -.06, 0, -64, 0], bat: [-.20, 1.05, .28, -.35, -.86, .30, .3, .2, .9] }]);
const SWEEP = batKeys(
  [.06, { hip: [-.02, .70, .12], hr: [-80, 18, 0], ch: [6, 24, 0], hd: [72, -16, 4], lf: [-.10, .50, .03, -40, 0], rf: [.06, -.28, 0, -80, 34], bat: [-.30, 1.00, -.06, -.5, .20, -.84, -.1, .95, .3] }],
  [.12, { hip: [-.04, .53, .20], hr: [-58, 18, 0], ch: [16, 24, 0], hd: [44, -20, 2], lf: [-.12, .62, 0, -24, 0], rf: [.08, -.40, .02, -64, 62], bat: [-.20, .74, .50, -.78, -.50, .38, .42, .1, .9] }],
  [.20, { hip: [-.04, .52, .22], hr: [-34, 14, 0], ch: [26, 18, 0], hd: [12, -14, 0], bat: [.08, .84, .58, .46, -.12, .88, .86, .3, -.4] }],
  [.34, { hip: [-.03, .53, .22], hr: [-22, 10, 0], ch: [32, 10, 0], hd: [-6, -8, 0], bat: [.26, 1.10, .34, .72, .42, -.55, .1, .8, .6] }],
  [1.2, { hip: [-.03, .54, .22], hr: [-22, 9, 0], ch: [32, 9, 0], hd: [-6, -8, 0], lf: [-.12, .62, 0, -24, 0], rf: [.08, -.40, .02, -64, 62], bat: [.26, 1.08, .32, .72, .38, -.58, .1, .8, .6] }],
  [2.1, { ...REL, lf: [.02, .34, 0, -28, 0], rf: [-.02, -.06, 0, -64, 0], bat: [-.20, 1.05, .28, -.35, -.86, .30, .3, .2, .9] }]);
const BLOCK = batKeys(
  [.06, { hip: [-.02, .845, .10], hr: [-86, 14, 0], ch: [8, 26, 0], hd: [74, -16, 5], lf: [-.10, .44, .03, -58, -6], rf: [.05, -.22, 0, -94, 0], bat: [-.24, 1.06, .10, -.04, -.70, -.71, -.05, .7, -.7] }],
  [.13, { hip: [-.06, .80, .22], hr: [-80, 18, 0], ch: [12, 34, 0], hd: [64, -26, 5], lf: [-.13, .56, 0, -54, 0], rf: [.05, -.22, 0, -90, 18], bat: [-.25, .96, .52, 0, -.955, -.30, 0, -.30, .955] }],
  [1.0, { hip: [-.06, .80, .22], hr: [-80, 18, 0], ch: [12, 34, 0], hd: [64, -26, 5], lf: [-.13, .56, 0, -54, 0], rf: [.05, -.22, 0, -90, 16], bat: [-.25, .955, .51, 0, -.96, -.28, 0, -.28, .96] }],
  [1.8, { ...REL, lf: [.04, .28, 0, -28, 0], rf: [-.02, -.06, 0, -64, 0], bat: [-.20, 1.05, .26, -.35, -.86, .30, .3, .2, .9] }]);
const DUCK = batKeys([.10, { hip: [.10, .62, -.10], hr: [-92, 30, 0], ch: [0, 40, 0], hd: [60, 0, 0], bat: [-.26, .86, .02, -.1, -.9, -.4, -.2, -.3, .9] }], [.7, { hip: [.10, .60, -.10], hr: [-92, 32, 0], ch: [0, 42, 0], hd: [60, 4, 0], bat: [-.26, .84, .02, -.1, -.9, -.4, -.2, -.3, .9] }], [1.4, ST]);
export const BATTING = { drive: DRIVE(.1), cover: DRIVE(.9), loft: LOFT, pull: PULL, cut: CUT, glance: GLANCE, sweep: SWEEP, block: BLOCK, duck: DUCK };

// -- bowling, right arm: starts at the leap; the pelvis travels, the feet stay where they land. The arm goes round once.
const ang = (a, out = 0, r = .53) => [out * r, Math.sin(a * D2R) * r * Math.sqrt(1 - out * out), Math.cos(a * D2R) * r * Math.sqrt(1 - out * out)]; // 0 = forwards, 90 = up, 180 = behind
const el = [-.5, 0, -.6];
const BOWL = (() => {
  const body = keys(
    [0, { hip: [0, .93, 0], hr: [0, 6, 0], ch: [0, 4, 0], hd: [0, -4, 0], lf: [.05, .10, 0, 0, 0], rf: [-.05, -.45, .25, 0, 60] }],
    [.10, { hip: [.0, 1.06, .52], hr: [-34, 0, 0], ch: [-14, -6, 0], hd: [44, 0, 0], lf: [.08, .16, .16, -8, 60], rf: [-.08, .62, .42, -30, 20] }],
    [.22, { hip: [.01, 1.02, 1.06], hr: [-72, -8, 0], ch: [-12, -10, 0], hd: [80, 0, 0], lf: [.10, .92, .44, -20, 20], rf: [-.05, 1.12, .03, -78, 0] }],
    [.30, { hip: [.01, .92, 1.38], hr: [-74, -8, 0], ch: [-12, -10, 4], hd: [80, 0, 0], lf: [.08, 1.72, .30, -14, -10], rf: [-.05, 1.12, 0, -80, 0] }],
    [.40, { hip: [.02, .90, 1.80], hr: [-46, 0, 4], ch: [4, 0, 12], hd: [38, -4, -6], lf: [.07, 2.24, 0, -8, -6], rf: [-.05, 1.12, 0, -60, 42] }],
    [.46, { hip: [.03, .91, 2.02], hr: [-14, 10, 6], ch: [16, 14, 16], hd: [-4, -18, -10], lf: [.07, 2.24, 0, -6, 0], rf: [-.07, 1.22, .10, -30, 66] }],
    [.54, { hip: [.05, .90, 2.26], hr: [14, 26, 4], ch: [26, 30, 8], hd: [-26, -36, -6], lf: [.07, 2.24, 0, -4, 4], rf: [-.14, 1.70, .34, 0, 50] }],
    [.66, { hip: [.03, .84, 2.58], hr: [24, 34, 0], ch: [26, 36, 0], hd: [-32, -44, 0], lf: [.07, 2.26, 0, -2, 30], rf: [-.10, 2.66, .22, 6, 10] }],
    [.80, { hip: [.0, .84, 2.92], hr: [14, 26, 0], ch: [16, 28, 0], hd: [-18, -36, 0], lf: [.10, 2.50, .22, 0, 56], rf: [-.08, 3.05, 0, 2, 0] }],
    [1.02, { hip: [.0, .89, 3.42], hr: [0, 14, 0], ch: [4, 16, 0], hd: [0, -22, 0], lf: [.10, 3.62, 0, 0, -4], rf: [-.08, 3.05, .03, 0, 44] }],
    [1.30, { hip: [0, .92, 3.82], hr: [0, 7, 0], ch: [0, 8, 0], hd: [0, -10, 0], lf: [.10, 3.70, 0, 6, 0], rf: [-.10, 3.86, 0, -8, 0] }]);
  const ra = keys([0, { a: [-40, -.05] }], [.10, { a: [30, .1] }], [.22, { a: [-20, .05] }], [.30, { a: [-100, 0] }], [.37, { a: [-190, -.05] }], [.42, { a: [-240, -.06] }], [.46, { a: [-276, -.08] }], [.54, { a: [-350, .10] }], [.66, { a: [-420, .40] }], [.80, { a: [-452, .30] }], [1.1, { a: [-448, -.08] }], [1.3, { a: [-446, -.12] }]);
  const la = keys([0, { a: [-150, .1] }], [.10, { a: [40, .1] }], [.22, { a: [82, .0] }], [.30, { a: [64, 0] }], [.40, { a: [10, .15] }], [.46, { a: [-50, .2] }], [.54, { a: [-120, .3] }], [.66, { a: [-190, .35] }], [.80, { a: [-150, .3] }], [1.1, { a: [-90, .12] }], [1.3, { a: [-86, .12] }]);
  const rr = keys([0, { r: [.36] }], [.22, { r: [.34] }], [.32, { r: [.48] }], [.40, { r: [.53] }], [.66, { r: [.52] }], [1.3, { r: [.52] }]), lr = keys([0, { r: [.34] }], [.12, { r: [.42] }], [.22, { r: [.52] }], [.36, { r: [.50] }], [.48, { r: [.28] }], [.66, { r: [.40] }], [1.3, { r: [.52] }]);
  const f = t => { const P = body(t), r = ra(t).a, l = la(t).a; P.world = 1; P.ra = [...ang(r[0], r[1], rr(t).r[0]), ...el]; P.la = [...ang(l[0], l[1], lr(t).r[0]), .5, -.4, -.6]; return P; }; f.end = 1.3; f.release = .455; f.travel = 3.82; return f;
})();
// -- in the field
const READY = breathe({ ...BASE, hip: [0, .78, -.08], hr: [0, 34, 0], ch: [0, 20, 0], hd: [0, -42, 0], lf: [.24, 0, 0, 18, 0], rf: [-.24, 0, 0, -18, 0], la: [.02, -.40, .26, .6, 0, -.8], ra: [-.02, -.40, .26, -.6, 0, -.8] });
const CROUCH = breathe({ ...BASE, hip: [0, .44, -.12], hr: [0, 22, 0], ch: [0, 26, 0], hd: [0, -40, 0], lf: [.22, .02, 0, 34, 14, 14], rf: [-.22, .02, 0, -34, 14, -14], la: [-.10, -.34, .36, .8, -.2, -.5], ra: [.10, -.34, .36, -.8, -.2, -.5] }, .7);
const SPREAD = { la: [.16, .46, .12, .6, -.3, -.6], ra: [-.16, .46, .12, -.6, -.3, -.6] };
export const CLIP = {
  idle: breathe(STAND), hips: breathe({ ...STAND, la: [.0, -.40, .09, 1, .1, -.45], ra: [.0, -.40, .09, -1, .1, -.45] }), fold: breathe({ ...STAND, la: [-.20, -.26, .24, .7, -.7, 0], ra: [.20, -.22, .22, -.7, -.7, 0] }),
  stance: t => { const b = Math.max(0, Math.sin(t * 5.2)) ** 6 * .05, o = { ...BASE, ...ST }; o.hip = [ST.hip[0], ST.hip[1] + Math.sin(t * 2) * .004, ST.hip[2]]; o.bat = [...ST.bat]; o.bat[1] += b; o.hd = [ST.hd[0], ST.hd[1] + Math.sin(t * .9), ST.hd[2]]; return o; },
  backlift: keys([0, ST], [.28, BL], [3, BL]),
  lean: breathe({ ...BASE, hip: [0, .925, 0], hr: [0, 2, 0], ch: [0, 4, 0], lf: [.10, 0, 0, 10, 0], rf: [-.12, .10, 0, -20, 0], la: [.17, -.36, .04, 1, .1, -.5], ra: [-.20, -.42, .16, -.5, 0, -1], bh: [-.05, -1, .15, 0, .1, 1] }),
  ready: READY, crouch: CROUCH, bowl: BOWL,
  throw: keys([0, { ...BASE, hip: [0, .92, 0], hr: [-50, 0, 0], ch: [-16, -6, 0], hd: [60, 0, 0], lf: [.06, .30, .06, -10, 0], rf: [-.05, -.18, 0, -60, 0], la: [.30, .10, .36, .4, -.6, 0], ra: [-.34, .22, -.20, -.6, -.4, -.4] }], [.12, { hip: [0, .90, .10], hr: [-30, 4, 0], ch: [4, 4, 0], hd: [26, -4, 0], lf: [.06, .46, 0, -4, 0], rf: [-.05, -.18, 0, -50, 24], la: [.28, -.10, .30, .4, -.6, 0], ra: [-.26, .42, -.05, -.7, -.2, -.5] }], [.20, { hip: [0, .90, .22], hr: [6, 12, 0], ch: [22, 16, 0], hd: [-22, -20, 0], rf: [-.06, -.12, .06, -20, 54], la: [.22, -.30, .02, .5, -.3, -.7], ra: [-.06, .34, .40, -.8, .1, -.3] }], [.34, { hip: [0, .88, .30], hr: [20, 24, 0], ch: [28, 26, 0], hd: [-34, -34, 0], rf: [-.10, .16, .12, 0, 40], la: [.22, -.36, -.08, .5, -.2, -.8], ra: [.16, -.36, .36, -.6, .3, -.5] }], [.75, { ...STAND, hip: [0, .93, .30], lf: [.10, .34, 0, 6, 0], rf: [-.10, .30, 0, -6, 0] }]),
  pick: keys([0, { ...BASE, hip: [0, .72, 0], hr: [0, 40, 0], ch: [0, 30, 0], hd: [0, -30, 0], lf: [.14, .30, 0, 8, 0], rf: [-.12, -.24, 0, -20, 34] }], [.12, { hip: [0, .56, .04], hr: [0, 52, 0], ch: [0, 38, 0], hd: [0, -24, 0], la: [-.04, -.48, .20, .6, 0, -.8], ra: [.06, -.50, .18, -.6, 0, -.8] }], [.34, { hip: [0, .86, .10], hr: [-20, 14, 0], ch: [-10, 8, 0], hd: [24, -14, 0], la: [-.06, -.20, .30, .7, -.6, -.2], ra: [.08, -.20, .28, -.7, -.6, -.2] }]),
  catchHigh: keys([0, { ...BASE, hip: [0, .90, 0], hr: [0, -4, 0], ch: [0, -8, 0], hd: [0, -26, 0], lf: [.16, .10, 0, 14, 0], rf: [-.16, -.08, 0, -14, 0], la: [-.12, .10, .36, .7, -.7, 0], ra: [.12, .10, .36, -.7, -.7, 0] }]),
  catchLow: keys([0, { ...BASE, hip: [0, .70, -.05], hr: [0, 36, 0], ch: [0, 22, 0], hd: [0, -34, 0], lf: [.22, .10, 0, 18, 0], rf: [-.20, -.10, 0, -18, 10], la: [-.12, -.36, .34, .8, -.3, -.4], ra: [.12, -.36, .34, -.8, -.3, -.4] }]),
  dive: keys([0, { ...BASE, hip: [0, .80, 0], hr: [0, 40, 0], ch: [0, 20, 0], hd: [0, -40, 0], lf: [.10, .10, 0, 0, 40], rf: [-.10, -.30, .1, 0, 70], ...SPREAD }], [.16, { hip: [0, .52, .60], hr: [0, 76, 0], ch: [0, 8, 0], hd: [0, -56, 0], lf: [.12, -.26, .30, 0, 80], rf: [-.12, -.20, .46, 0, 80] }], [.34, { hip: [0, .17, 1.10], hr: [0, 88, 0], ch: [0, -6, 0], hd: [0, -52, 0], lf: [.14, .26, .06, 0, 84], rf: [-.12, .32, .16, 0, 84] }], [.95, { hip: [0, .17, 1.35], hr: [0, 88, 0], ch: [0, -10, 0], hd: [0, -50, 0], lf: [.14, .50, .02, 0, 84], rf: [-.12, .54, .04, 0, 84] }], [1.7, { ...STAND, hip: [0, .90, 1.35], lf: [.12, 1.40, 0, 6, 0], rf: [-.12, 1.25, 0, -8, 0] }]),
  joy: t => { const j = Math.abs(Math.sin(t * 5.2)), P = { ...BASE, ...SPREAD, hip: [0, .92 + j * .13, 0], hr: [Math.sin(t * 2.6) * 10, 0, 0], ch: [0, -8, 0], hd: [0, -14, 0] }; P.lf = [.12, 0, j * .13, 8, j * 40]; P.rf = [-.12, 0, j * .13, -8, j * 40]; P.la = [.12 + Math.sin(t * 11) * .04, .46, .10, .6, -.3, -.6]; P.ra = [-.12 - Math.sin(t * 11) * .04, .46, .10, -.6, -.3, -.6]; return P; },
  clap: t => { const c = Math.abs(Math.sin(t * 8)) * .16, P = breathe(STAND)(t); P.la = [-.12 + c, -.10, .34, .8, -.7, 0]; P.ra = [.12 - c, -.10, .34, -.8, -.7, 0]; return P; },
  fist: keys([0, STAND], [.2, { hip: [0, .86, 0], hr: [0, 8, 0], ch: [-14, 10, 0], hd: [0, 0, 0], ra: [-.14, -.30, .22, -.6, -.5, -.5], la: [.10, -.40, .20, .4, 0, -1], lf: [.16, .12, 0, 8, 0], rf: [-.16, -.12, 0, -8, 0] }], [.42, { hip: [0, .93, 0], hr: [0, -2, 0], ch: [14, -8, 0], hd: [0, -10, 0], ra: [-.10, .40, .24, -.8, -.3, -.4] }], [1.4, { ra: [-.10, .42, .22, -.8, -.3, -.4], ch: [12, -8, 0] }], [2, STAND]),
  appeal: breathe({ ...BASE, hip: [0, .74, -.05], hr: [0, 6, 0], ch: [0, -8, 0], hd: [0, -10, 0], lf: [.26, .10, 0, 20, 0, 6], rf: [-.26, -.06, 0, -20, 0, -6], la: [.20, .44, .18, .7, -.3, -.4], ra: [-.20, .44, .18, -.7, -.3, -.4] }, 3),
  sad: breathe({ ...STAND, ch: [0, 14, 0], hd: [0, 26, 0], hr: [0, 4, 0], la: [.05, -.53, .06, .3, 0, -1], ra: [-.17, -.36, .04, -1, .1, -.5] }),
  raise: keys([0, { ...STAND, bh: [-.1, -1, .2, 0, .1, 1] }], [.35, { ra: [-.12, .46, .16, -.6, -.3, -.6], bh: [0, 1, .15, 0, -.1, 1], ch: [0, -6, 0], hd: [0, -8, 0] }], [2.4, { ra: [-.12, .47, .14, -.6, -.3, -.6], bh: [.05, 1, .1, 0, -.1, 1], ch: [0, -6, 0], hd: [0, -8, 0] }], [3, { ...STAND, bh: [-.1, -1, .2, 0, .1, 1] }]),
  // the umpire's signals
  umpire: breathe({ ...STAND, la: [-.06, -.44, .22, .7, 0, -.6], ra: [.06, -.44, .22, -.7, 0, -.6] }), stoop: breathe({ ...BASE, hip: [0, .86, -.06], hr: [0, 26, 0], ch: [0, 14, 0], hd: [0, -34, 0], lf: [.18, 0, 0, 12, 0], rf: [-.18, 0, 0, -12, 0], la: [.04, -.46, .20, .6, 0, -.8], ra: [-.04, -.46, .20, -.6, 0, -.8] }),
  four: t => { const P = breathe(STAND)(t); P.ra = [.02 + Math.sin(t * 6) * .26, -.02, .44, -.5, -.8, 0]; return P; }, six: keys([0, STAND], [.4, { la: [.05, .53, .02, .5, 0, -.8], ra: [-.05, .53, .02, -.5, 0, -.8] }], [2.4, { la: [.05, .53, .02, .5, 0, -.8], ra: [-.05, .53, .02, -.5, 0, -.8] }], [2.9, STAND]),
  out: keys([0, STAND], [.5, { ra: [-.04, .47, .22, -.8, -.2, -.3] }], [2.6, { ra: [-.04, .47, .22, -.8, -.2, -.3] }], [3.1, STAND]), wide: keys([0, STAND], [.35, { la: [.52, .02, .06, 0, -.6, -.8], ra: [-.52, .02, .06, 0, -.6, -.8] }], [1.9, { la: [.52, .02, .06, 0, -.6, -.8], ra: [-.52, .02, .06, 0, -.6, -.8] }], [2.4, STAND]), noball: keys([0, STAND], [.35, { ra: [-.52, .02, .06, 0, -.6, -.8] }], [1.9, { ra: [-.52, .02, .06, 0, -.6, -.8] }], [2.4, STAND]),
};

// ---------------------------------------------------------------- clothes: one picture for the whole person
export const SKINS = ['#8d5a3b', '#a56b46', '#7a4a30', '#b98058', '#6b4029', '#c08a63'];
const mixc = (a, b, k) => { const x = new THREE.Color(a), y = new THREE.Color(b); return '#' + x.lerp(y, k).getHexString(); };
export function paintKit({ size = 512, shirt = '#1559c9', trim = '#ffd84a', dark = null, legs = null, skin = SKINS[0], hair = '#15110f', number = '', name = '', brand = 'RUNO', badge = null, hat = null, stubble = .35, gloves = '#f2f2f2', pads = '#f4f4f2', shoes = '#f5f5f5', plain = false, bat = 'RUNO' } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), s = size, font = '"Anek Bangla","Hind Siliguri",Arial,sans-serif'; dark ||= mixc(shirt, '#000', .35); legs ||= shirt; hat ||= dark;
  const box = (x0, y0, x1, y1, f) => { g.fillStyle = f; g.fillRect(x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s); };
  box(0, 0, 1, 1, shirt);
  // shirt: 0..0.5 front, 0.5..1 back. x 0.64 m across, y 1.54 -> 0.86 m
  const sx = (m, back) => (back ? .5 + (.32 - m) / .64 * .5 : (m + .32) / .64 * .5) * s, sy = m => (1.54 - m) / .68 * .5 * s;
  for (const b of [0, 1]) { g.save(); g.beginPath(); g.rect(b * .5 * s, 0, .5 * s, .5 * s); g.clip();
    if (!plain) { // side panels, a slanted flash and shoulder yoke
      g.fillStyle = dark; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(sx(k * .32, b), sy(1.40)); g.quadraticCurveTo(sx(k * .10, b), sy(1.16), sx(k * .15, b), sy(.86)); g.lineTo(sx(k * .32, b), sy(.86)); g.fill(); }
      g.strokeStyle = trim; g.lineWidth = s * .008; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(sx(k * .22, b), sy(1.36)); g.quadraticCurveTo(sx(k * .095, b), sy(1.16), sx(k * .142, b), sy(.86)); g.stroke(); }
      const gr = g.createLinearGradient(0, sy(1.5), 0, sy(1.30)); gr.addColorStop(0, dark); gr.addColorStop(1, shirt + '00'); g.fillStyle = gr; g.fillRect(b * .5 * s, 0, .5 * s, sy(1.30)); }
    g.restore(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; const ink = new THREE.Color(shirt).getHSL({}).l > .62 ? '#1a1a1a' : '#ffffff';
  if (brand) { g.fillStyle = ink; g.font = `800 ${s * .046}px ${font}`; g.fillText(brand, sx(0), sy(1.265)); }
  if (badge) { try { g.drawImage(badge, sx(.085) - s * .03, sy(1.375) - s * .03, s * .06, s * .06); } catch { /* picture not ready */ } }
  if (number !== '') { g.fillStyle = ink; g.strokeStyle = dark; g.lineWidth = s * .008; g.font = `800 ${s * .036}px ${font}`; g.fillText(number, sx(-.085), sy(1.365)); g.font = `800 ${s * .19}px ${font}`; g.strokeText(number, sx(0, 1), sy(1.17)); g.fillText(number, sx(0, 1), sy(1.17)); if (name) { g.font = `700 ${s * Math.min(.055, .30 / Math.max(3, [...name].length))}px ${font}`; g.fillText(name, sx(0, 1), sy(1.36)); } }
  box(.25, .5, .5, .625, shirt); box(.455, .5, .5, .625, plain ? shirt : trim); box(.44, .5, .455, .625, plain ? shirt : dark);
  // trousers with a stripe down the outer seam
  box(.5, .5, .75, 1, legs); if (!plain) { box(.608, .5, .642, 1, dark); box(.617, .5, .633, 1, trim); } { const gr = g.createLinearGradient(0, .5 * s, 0, s); gr.addColorStop(0, '#0000'); gr.addColorStop(.86, '#0000'); gr.addColorStop(1, '#0003'); g.fillStyle = gr; g.fillRect(.5 * s, .5 * s, .25 * s, .5 * s); }
  // face: 0.22 m across, y 1.83 -> 1.56 m
  box(0, .5, .25, .75, skin); box(.25, .625, .375, .75, skin); const fx = m => (m + .11) / .22 * .25 * s, fy = m => (.5 + (1.83 - m) / .27 * .25) * s, px = .25 / .22 * s;
  const soft = (x, y, rx, ry, col, a) => { g.save(); g.translate(fx(x), fy(y)); g.scale(rx * px, ry * px); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, col); r.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  g.save(); g.beginPath(); g.rect(0, .5 * s, .25 * s, .25 * s); g.clip(); const red = mixc(skin, '#a8402c', .45), deep = mixc(skin, '#1c0d06', .6), lite = mixc(skin, '#ffd9b0', .35);
  soft(0, 1.755, .06, .03, lite, .45); soft(0, 1.675, .012, .035, lite, .5); for (const k of [-1, 1]) { soft(k * .045, 1.655, .026, .022, red, .55); soft(k * .032, 1.690, .024, .017, deep, .65); soft(k * .012, 1.652, .006, .004, deep, .9); }
  if (stubble) { for (const k of [-1, 1]) soft(k * .036, 1.612, .034, .034, hair, stubble * .7); soft(0, 1.594, .036, .020, hair, stubble); soft(0, 1.6425, .024, .007, hair, stubble); }
  for (const k of [-1, 1]) { // brows, lids, eyes
    g.strokeStyle = hair; g.lineWidth = .0062 * px; g.lineCap = 'round'; g.beginPath(); g.moveTo(fx(k * .015), fy(1.7055)); g.quadraticCurveTo(fx(k * .032), fy(1.713), fx(k * .050), fy(1.704)); g.stroke();
    g.fillStyle = '#e9e4dc'; g.beginPath(); g.ellipse(fx(k * .0318), fy(1.6885), .0092 * px, .0041 * px, 0, 0, 7); g.fill(); g.fillStyle = '#2a1708'; g.beginPath(); g.arc(fx(k * .0312), fy(1.6889), .0043 * px, 0, 7); g.fill(); g.strokeStyle = mixc(skin, '#0c0502', .8); g.lineWidth = .0030 * px; g.beginPath(); g.ellipse(fx(k * .0318), fy(1.6884), .0100 * px, .0050 * px, 0, Math.PI, 0); g.stroke(); }
  g.fillStyle = mixc(skin, '#8a2f2a', .42); g.beginPath(); g.ellipse(fx(0), fy(1.6295), .0205 * px, .0072 * px, 0, 0, 7); g.fill(); g.strokeStyle = deep; g.lineWidth = .0018 * px; g.beginPath(); g.moveTo(fx(-.019), fy(1.6292)); g.quadraticCurveTo(fx(0), fy(1.6275), fx(.019), fy(1.6292)); g.stroke(); g.restore();
  box(.375, .625, .5, .75, hair);
  // shoes: white uppers, a coloured flash, dark studs
  box(0, .75, .125, 1, shoes); box(0, .75 + .25 * .74, .125, .75 + .25 * .88, trim); box(0, .75 + .25 * .88, .125, 1, '#e8e8e8'); g.fillStyle = dark; g.save(); g.beginPath(); g.moveTo(.035 * s, .93 * s); g.lineTo(.06 * s, .80 * s); g.lineTo(.075 * s, .80 * s); g.lineTo(.05 * s, .93 * s); g.fill(); g.restore();
  // pads: ribs, knee roll piping
  box(.125, .75, .3125, 1, pads); g.fillStyle = '#0001'; for (let i = 1; i < 8; i++) g.fillRect((.125 + .1875 * i / 8) * s - 1, .75 * s, 2, .25 * s); for (const y of [.18, .27, .355]) box(.125, .75 + .25 * y, .3125, .75 + .25 * (y + .02), dark); g.fillStyle = shirt; g.save(); g.translate(.21875 * s, .92 * s); g.font = `800 ${s * .022}px ${font}`; g.fillText('RUNO', 0, 0); g.restore();
  // gloves, headgear, bat, straps and metal
  box(.3125, .75, .4375, .875, gloves); g.fillStyle = trim; g.fillRect(.3125 * s, (.75 + .125 * .10) * s, .125 * s, .125 * .12 * s); g.fillStyle = '#00000022'; for (let i = 0; i < 5; i++) g.fillRect(.3125 * s, (.75 + .125 * (.5 + i * .1)) * s, .125 * s, 2);
  box(.3125, .875, .4375, 1, hat); box(.3125, .875 + .125 * .82, .4375, 1, mixc(hat, '#000', .3)); if (badge) { try { g.drawImage(badge, .3745 * s - s * .013, (.875 + .125 * .40) * s, s * .026, s * .030); } catch { /* not ready */ } }
  for (const x of [.75, .875]) { const gr = g.createLinearGradient(x * s, 0, (x + .125) * s, 0); gr.addColorStop(0, '#c99a5a'); gr.addColorStop(.5, '#ecc98a'); gr.addColorStop(1, '#c89654'); g.fillStyle = gr; g.fillRect(x * s, .5 * s, .125 * s, .5 * s); g.strokeStyle = '#8a5a2a55'; g.lineWidth = Math.max(1, s / 700); for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo((x + .125 * i / 9) * s, .5 * s); g.bezierCurveTo((x + .125 * i / 9 + .004) * s, .66 * s, (x + .125 * i / 9 - .004) * s, .83 * s, (x + .125 * i / 9) * s, s); g.stroke(); } }
  box(.753, .52, .872, .70, '#ffffffee'); g.save(); g.translate(.8125 * s, .61 * s); g.rotate(Math.PI / 2); g.fillStyle = '#c4142f'; g.font = `900 ${s * .058}px ${font}`; g.fillText(bat, 0, s * .004); g.restore(); box(.753, .70, .872, .712, shirt); box(.878, .54, .997, .62, trim); g.save(); g.translate(.9375 * s, .58 * s); g.rotate(Math.PI / 2); g.fillStyle = '#17161a'; g.font = `900 ${s * .04}px ${font}`; g.fillText(bat, 0, 0); g.restore();
  box(.4375, .75, .5, .782, plain ? '#1b1b1b' : trim); box(.4375, .782, .5, .814, '#c9ced6'); box(.4375, .814, .5, .846, mixc(shirt, '#fff', .15)); box(.4375, .846, .5, 1, '#222');
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// how shiny each part of the picture is (one map for everyone)
let rough = null;
export function roughMap() {
  if (rough) return rough; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), b = (x0, y0, x1, y1, r) => { const v = Math.round(r * 255); g.fillStyle = `rgb(255,${v},0)`; g.fillRect(x0 * 128, y0 * 128, (x1 - x0) * 128, (y1 - y0) * 128); };
  b(0, 0, 1, 1, .88); b(0, .5, .25, .75, .58); b(.25, .625, .375, .75, .6); b(.375, .625, .5, .75, .62); b(0, .75, .125, 1, .5); b(.125, .75, .3125, 1, .62); b(.3125, .75, .4375, .875, .7); b(.3125, .875, .4375, 1, .42); b(.75, .5, 1, 1, .5); b(.4375, .782, .5, .814, .25);
  rough = new THREE.CanvasTexture(c); rough.flipY = false; return rough;
}
