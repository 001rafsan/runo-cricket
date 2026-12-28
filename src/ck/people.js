// Cricketers: every person is one drawing: body, face, cap or helmet, pads, gloves and bat together, turned by one skeleton.
import * as THREE from 'three';
import { U, HEAD } from './light.js';
import { Rig, N } from './rig.js';
import { setHands, Clips } from './pose.js';
import { at } from './path.js';

export const picture = (url, tries = 3) => new Promise((ok, bad) => { const im = new Image(); im.decoding = 'async'; im.onload = () => im.decode().then(() => ok(im), () => ok(im)); im.onerror = () => tries > 1 ? setTimeout(() => picture(url, tries - 1).then(ok, bad), 700) : bad(new Error('picture ' + url)); im.src = url; });
export async function openPeople(lean, tell = () => {}) {
  const t = lean ? '_s' : '', pics = {}, names = ['cloth', 'cloth_n', 'face', 'face_n', 'bat']; let n = 0; const step = () => tell(++n / (names.length + 2));
  const file = async () => { const r = await fetch(at('people.bin')); if (!r.ok) throw new Error('people ' + r.status); step(); const raw = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); step(); return raw; };
  const [raw] = await Promise.all([file(), ...names.map(async k => { pics[k] = await picture(at(k + t + '.avif')); step(); })]), hl = new Uint32Array(raw, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hl))), T = { i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array };
  setHands(head.hand); return { head, pics, lean, get: ([k, o, c]) => new T[k](raw, 4 + hl + o, c) };
}

const PV = `precision highp float; precision highp int; in vec4 aPos,aNor,aCol,aBi,aBw; in vec2 aUv; uniform mat4 projectionMatrix,viewMatrix; uniform vec4 uB[${N * 3}]; out vec3 vP,vN; out vec2 vUv; out vec4 vC; flat out int vM;
void main(){ vec4 r0=vec4(0),r1=vec4(0),r2=vec4(0); for(int i=0;i<4;i++){ int j=int(aBi[i]+.5)*3; float w=aBw[i]; r0+=uB[j]*w; r1+=uB[j+1]*w; r2+=uB[j+2]*w; } vec4 p=vec4(aPos.xyz/8192.,1.); vP=vec3(dot(r0,p),dot(r1,p),dot(r2,p)); vN=vec3(dot(r0.xyz,aNor.xyz),dot(r1.xyz,aNor.xyz),dot(r2.xyz,aNor.xyz)); vUv=aUv; vC=aCol; vM=int(aPos.w+.5); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const PF = HEAD + `uniform sampler2D uKit,uKitN,uFace,uFaceN,uBat,uName; uniform vec3 uA,uC2; uniform vec4 uWho; in vec3 vP,vN; in vec2 vUv; in vec4 vC; flat in int vM; layout(location=0) out vec4 o;
vec3 bump(vec3 N,vec2 b,vec2 uv){ vec2 dx=dFdx(uv),dy=dFdy(uv); vec3 p1=dFdx(vP),p2=dFdy(vP),A=cross(p2,N),C=cross(N,p1),T=A*dx.x+C*dy.x,B=A*dx.y+C*dy.y; float s=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-24)); return normalize(N*sqrt(max(1.-dot(b,b),.05))+(T*b.x+B*b.y)*s+N*1e-4); }
void main(){ vec3 V=normalize(uEye-vP); float nl0=length(vN); vec3 N=nl0>1e-3?vN/nl0:V; if(!gl_FrontFacing) N=-N; vec3 al; float ro=.6,skin=0.,cloth=0.,f0=.04; vec3 n=N;
 vec2 dxu=dFdx(vUv),dyu=dFdy(vUv);
 if(vM==1){ al=textureGrad(uKit,vUv,dxu,dyu).rgb; vec3 q=textureGrad(uKitN,vUv,dxu,dyu).rgb; skin=smoothstep(.36,.22,q.b); cloth=(1.-skin)*smoothstep(.75,.62,q.b); n=bump(N,(q.rg*2.-1.)*1.1,vUv); ro=mix(mix(.42,.78,cloth),.5,skin); al*=mix(1.,uWho.x,skin);
  vec2 b=vec2((.66-vUv.x)/.32,(vUv.y-.625)/.215); if(uWho.y>=0.&&all(greaterThan(b,vec2(0.)))&&all(lessThan(b,vec2(1.)))){ const vec2 g=vec2(-3.125,-.3876); vec4 t=textureGrad(uName,vec2(b.x,1.-(uWho.y+b.y)/12.),dxu*g,dyu*g); al=mix(al,t.rgb/max(t.a,.02)*clamp(lum(al)/max(lum(uA),.02),.4,1.1),t.a*cloth); } }
 else if(vM==2){ al=textureGrad(uFace,vUv,dxu,dyu).rgb; vec3 q=textureGrad(uFaceN,vUv,dxu,dyu).rgb; n=bump(N,(q.rg*2.-1.)*.9,vUv); skin=smoothstep(.42,.28,q.b); ro=mix(.72,.46,skin); al*=mix(1.,uWho.x,skin); }
 else if(vM==3){ al=textureGrad(uBat,vUv,dxu,dyu).rgb; ro=.42; }
 else { al=vC.rgb*vC.rgb; float w=vC.a*3.; if(w>1.5) al*=uC2*1.25; else if(w>.5) al*=uA*1.25; ro=vC.r>.55&&abs(vC.r-vC.b)<.08&&w<.5?.55:.38; if(w<.5&&vC.r>.6&&vC.r<.64) ro=.3; }
 float ao=mix(.55,1.,sat(vP.y*1.6+.25))*mix(.80,1.,sat(n.y*.5+.75)); float nv=sat(dot(n,V)); vec3 li=around(n)*ao,sp=vec3(0.); vec3 H; float a=max(ro*ro,.03); vec3 F=vec3(f0)+(1.-f0)*pow(1.-nv,5.)*(1.-ro);
 if(uNight<.5){ float s=shade(vP+N*.02)*wide(vP); float nl=dot(n,uSun); vec3 d=vec3(sat(nl)); d=mix(d,sat((nl+vec3(.42,.16,.08))/vec3(1.42,1.16,1.08)),skin*.75); d=mix(d,vec3(sat((nl+.12)/1.12)),cloth*.6); li+=uSunCol*d*s; H=normalize(uSun+V); sp+=uSunCol*sat(nl)*s*min(ggx(sat(dot(n,H)),a)*.25,6.); }
 else for(int i=0;i<4;i++){ vec3 L=normalize(uLamp[i]-vP); float nl=dot(n,L); vec3 d=mix(vec3(sat(nl)),sat((nl+vec3(.42,.16,.08))/vec3(1.42,1.16,1.08)),skin*.75); li+=uLampCol*d; H=normalize(L+V); sp+=uLampCol*sat(nl)*min(ggx(sat(dot(n,H)),a)*.25,6.); }
 al=pow(max(al,0.),vec3(1.)); vec3 col=al*li/3.1416*3.1416*.318*3.+sp*F*2.2; col+=around(reflect(-V,n))*F*ao*.8; col+=al*around(n)*pow(1.-nv,4.)*cloth*.5; vec4 m=mist(vP); col=mix(col,m.rgb,m.a); if(!(dot(col,vec3(1.))<4e3)) col=al*.1; o=vec4(col,length(vP-uEye)); }`;
const DF = `precision highp float; layout(location=0) out vec4 o; void main(){ o=vec4(1.); }`;
// the players' long shadows from four masts: the body pressed flat on the grass, away from each lamp
const SV = PV.replace('void main(){', 'uniform vec3 uFrom; void main(){').replace('gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);', 'float k=uFrom.y/max(uFrom.y-vP.y,.5); vec3 g=uFrom+(vP-uFrom)*k; g.y=.012; vP=g; gl_Position=projectionMatrix*viewMatrix*vec4(g,1.);');
const SF = `precision highp float; uniform float uDark; layout(location=0) out vec4 o; void main(){ o=vec4(0.,0.,0.,uDark); }`;

const HEXC = h => new THREE.Color(h);
// one side's shirt and trousers, and the names for the backs, drawn once
export function kit(r, D, t, o = {}) {
  const S = D.lean ? 512 : 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 500; g.scale(k, k); const A = t.a, B = t.b, W = t.c, R = (q, x, y, w, h) => { g.fillStyle = q; g.fillRect(x, y, w, h); }; R(A, 0, 0, 500, 500);
  const both = f => { f(); g.save(); g.translate(500, 0); g.scale(-1, 1); f(); g.restore(); };
  if (!o.plain) {
    both(() => { R(t.legs || A, 0, 0, 131, 292); R(B, 66, 0, 9, 292); R(W, 76, 0, 2.4, 292); }); // trousers with a stripe
    both(() => { g.fillStyle = B; g.beginPath(); g.moveTo(164, 420); g.lineTo(164, 268); g.quadraticCurveTo(196, 330, 186, 420); g.fill(); g.beginPath(); g.moveTo(174, 30); g.lineTo(174, 170); g.quadraticCurveTo(196, 110, 190, 30); g.fill(); g.fillStyle = W; g.beginPath(); g.moveTo(187, 420); g.quadraticCurveTo(197, 330, 166, 268); g.lineTo(170, 268); g.quadraticCurveTo(202, 330, 191, 420); g.fill(); R(B, 128, 150, 12, 160); R(W, 141, 150, 2.5, 160); });
    g.save(); g.globalAlpha = .22; for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? B : W; g.beginPath(); g.moveTo(170 + i * 22, 420); g.lineTo(182 + i * 22, 420); g.lineTo(200 + i * 14, 345 + (i % 3) * 14); g.fill(); } g.restore();
    g.strokeStyle = B; g.lineWidth = 9; g.beginPath(); g.ellipse(250, 239, 23, 17, 0, 0, 7); g.stroke(); g.strokeStyle = W; g.lineWidth = 1.8; g.beginPath(); g.ellipse(250, 239, 28.5, 22, 0, 0, 7); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = W === A ? B : W; g.font = `900 ${t.e.length > 7 ? 19 : 25}px Onest Variable, Onest, Arial`; g.fillText(t.e, 250, 326); g.font = '800 8px Onest Variable, Arial'; g.fillText('RUNO', 216, 292); g.fillStyle = B; g.beginPath(); g.moveTo(278, 283); g.lineTo(294, 283); g.lineTo(293, 296); g.lineTo(286, 302); g.lineTo(279, 296); g.fill(); g.fillStyle = W; g.beginPath(); g.arc(286, 291, 3.6, 0, 7); g.fill();
    both(() => { g.save(); g.translate(154, 230); g.rotate(-Math.PI / 2); g.fillStyle = W; g.font = '900 13px Onest Variable, Arial'; g.fillText('GOLI', 0, 0); g.restore(); });
  } else { both(() => R(t.legs, 0, 0, 131, 292)); R('#22252d', 247, 262, 3, 158); g.fillStyle = W; g.fillRect(206, 288, 20, 16); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(D.pics.cloth, 0, 0, S, S); const x = tex(r, c, true), nm = document.createElement('canvas'); nm.width = 512; nm.height = 12 * (D.lean ? 96 : 160); const q = nm.getContext('2d'), h = nm.height / 12; if (!o.plain) t.men.forEach((m, i) => { q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = W === A ? B : W; q.save(); q.translate(256, i * h + h / 2); q.font = `800 ${h * .30}px "Hind Siliguri", "Anek Bangla Variable", sans-serif`; q.fillText(m.n, 0, -h * .30); q.font = `900 ${h * .62}px Onest Variable, Arial`; q.fillText(m.no, 0, h * .18); q.restore(); });
  return { map: x, name: tex(r, nm, true), a: HEXC(A), b: HEXC(B) };
}
const tex = (r, im, srgb, o = {}) => { const x = new THREE.Texture(im); x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = 8; Object.assign(x, o); x.needsUpdate = true; r.initTexture(x); return x; };

// what each kind of person wears
export const WEAR = { batter: ['body_grip', 'cap#', 'helmet', 'padL', 'padR', 'gloveL', 'gloveR', 'bat'], keeper: ['body_open', 'cap#', 'helmet', 'padL', 'padR', 'mittL', 'mittR'], fielder: ['body_half', 'cap#', 'cap'], bare: ['body_half', 'head#'], umpire: ['body_half', 'cap#', 'hat'] };
export function buildPeople(r, D) {
  const { head, get, pics } = D, T = { cn: tex(r, pics.cloth_n), f: tex(r, pics.face, true), fn: tex(r, pics.face_n), b: tex(r, pics.bat, true) }, clips = new Clips(D), kept = new Map();
  const kind = k => k.startsWith('body') ? 1 : /^(head|cap)\d/.test(k) ? 2 : k === 'bat' || k === 'ball' ? 3 : 0;
  function geo(parts, lod) { const key = parts.join() + lod; if (kept.has(key)) return kept.get(key); const L = parts.map(k => ({ k, m: head.part[k][lod] })), nv = L.reduce((a, x) => a + x.m.nv, 0), ni = L.reduce((a, x) => a + x.m.i[2], 0), p = new Int16Array(nv * 4), n = new Int8Array(nv * 4), u = new Uint16Array(nv * 2), c = new Uint8Array(nv * 4), bi = new Uint8Array(nv * 4), bw = new Uint8Array(nv * 4), ix = new Uint16Array(ni); let v = 0, t = 0;
    for (const { k, m } of L) { const P = get(m.p), M = get(m.n); for (let i = 0; i < m.nv; i++) { for (let j = 0; j < 3; j++) { p[(v + i) * 4 + j] = P[i * 3 + j]; n[(v + i) * 4 + j] = M[i * 3 + j]; } p[(v + i) * 4 + 3] = kind(k); } u.set(get(m.u), v * 2); c.set(get(m.c), v * 4); bi.set(k === 'bat' ? new Uint8Array(m.nv * 4).fill(22) : get(m.bi), v * 4); bw.set(get(m.bw), v * 4); const I = get(m.i); for (let i = 0; i < I.length; i++) ix[t + i] = I[i] + v; v += m.nv; t += I.length; }
    const g = new THREE.BufferGeometry(), A = (k, a, s, q) => g.setAttribute(k, new THREE.BufferAttribute(a, s, q)); A('aPos', p, 4); A('aNor', n, 4, true); A('aUv', u, 2, true); A('aCol', c, 4, true); A('aBi', bi, 4); A('aBw', bw, 4, true); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); kept.set(key, g); return g; }
  const solid = [];
  return { head, clips, T, geo, get,
    // role: see WEAR; look: { head, tone, tall }; k: a kit; n: number of the name on the back or -1
    person(role, look, k, n = -1, o = {}) {
      const cap = role === 'fielder' && look.head !== 1 && look.head !== 2 && o.bare ? 'bare' : role, parts = WEAR[cap].map(q => q.replace('#', look.head)), rig = new Rig(head.rest), uB = { value: rig.m }, L = [0, 1, 2].map(i => geo(parts, i));
      const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PV, fragmentShader: PF, uniforms: { ...U, uB, uKit: { value: k.map }, uKitN: { value: T.cn }, uFace: { value: T.f }, uFaceN: { value: T.fn }, uBat: { value: T.b }, uName: { value: k.name }, uA: { value: k.a }, uC2: { value: k.b }, uWho: { value: new THREE.Vector4(.66 + look.tone * .5, n, 0, 0) } } });
      const mesh = new THREE.Mesh(L[0], mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.customDepthMaterial = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PV, fragmentShader: DF, uniforms: { uB } });
      const flat = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(L[2], new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SV, fragmentShader: SF, uniforms: { uB, uFrom: { value: U.uLamp.value[i] }, uDark: { value: .17 } }, transparent: true, depthWrite: false, stencilWrite: true, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1 << i, stencilFuncMask: 1 << i, stencilWriteMask: 1 << i, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 5; m.visible = false; return m; });
      const q = { role, rig, mesh, flat, k: look.tall || 1, look, name: n, lod(i) { if (q.L === i) return; q.L = i; mesh.geometry = L[i]; }, kit(k2, n2 = -1) { const u = mat.uniforms; u.uKit.value = k2.map; u.uName.value = k2.name; u.uA.value = k2.a; u.uC2.value = k2.b; u.uWho.value.y = n2; }, show(v) { mesh.visible = v; if (!v) flat.forEach(m => m.visible = false); }, free() { mat.dispose(); mesh.customDepthMaterial.dispose(); flat.forEach(m => m.material.dispose()); mesh.removeFromParent(); flat.forEach(m => m.removeFromParent()); } }; solid.push(q); return q; },
    // ball, stump or bail: something without a skeleton
    thing(k, colB = '#ffffff') { const uB = { value: new Float32Array(N * 12) }, m = new THREE.Mesh(geo([k], 0), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PV, fragmentShader: PF, uniforms: { ...U, uB, uKit: { value: T.b }, uKitN: { value: T.cn }, uFace: { value: T.f }, uFaceN: { value: T.fn }, uBat: { value: T.b }, uName: { value: T.b }, uA: { value: HEXC(colB) }, uC2: { value: HEXC(colB) }, uWho: { value: new THREE.Vector4(1, -1, 0, 0) } } })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.customDepthMaterial = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PV, fragmentShader: DF, uniforms: { uB } }); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1); return { mesh: m, set(p, q, k2 = 1) { M.compose(p, q || Q, s.setScalar(k2)); const e = M.elements, a = uB.value; a[0] = e[0]; a[1] = e[4]; a[2] = e[8]; a[3] = e[12]; a[4] = e[1]; a[5] = e[5]; a[6] = e[9]; a[7] = e[13]; a[8] = e[2]; a[9] = e[6]; a[10] = e[10]; a[11] = e[14]; } }; },
  };
}
