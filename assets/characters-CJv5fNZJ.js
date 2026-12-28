import{Gn as e,Kn as t,V as n,Wn as r,Y as i,Z as a,gt as o,kn as s,nt as c,p as l,yn as u}from"./three.core-C2JLthME.js";var d={monster:{name:`মন্সটু`,size:[740,640],box:[23,14,527,485],face:1,neck:[330,262],head:[310,150,185],hand:[415,325,115],toss:[46,-26],tail:[62,330,120,11],eyes:[[307,184,32,21],[397,169,20,24]],lid:`#4a93c4`,nod:1,theme:[`#5fb4e6`,`#1d5f9c`,`#ffd9a0`]},gecko:{name:`গেকো`,size:[440,420],box:[10,0,413,403],face:-1,neck:[205,235],head:[135,125,150],hand:[88,262,84],toss:[-24,-4],tail:[205,355,62,0],eyes:[[84,158,18,18],[168,154,29,18]],lid:`#5c9a43`,nod:1.3,theme:[`#9ccf4e`,`#3d7a2c`,`#fff0b0`]},cat:{name:`ক্যাটি`,size:[740,630],box:[129,14,702,482],face:-1,neck:[470,235],head:[450,130,170],hand:[200,235,120],toss:[-52,-26],tail:[675,290,170,13],eyes:[[374,147,15,26],[449,167,28,21]],lid:`#e2673f`,nod:1,theme:[`#ff9a2e`,`#ee5a10`,`#ffe3bd`]},shark:{name:`শার্কি`,size:[774,854],box:[12,12,762,854],face:-1,neck:[380,470],head:[370,230,340],hand:[150,470,170],toss:[-70,-40],tail:[640,110,130,9],eyes:[[394,198,44,54]],lid:`#3b8593`,nod:.9,theme:[`#ffc93a`,`#1f8ea3`,`#fff3c4`]},dragon:{name:`ড্রাগি`,size:[764,737],box:[11,9,755,737],face:1,neck:[360,370],head:[370,190,280],hand:[680,420,150],toss:[70,-40],tail:[70,590,180,13],eyes:[[372,214,46,46],[498,212,29,38]],lid:`#8a55c9`,nod:1,theme:[`#b66bf0`,`#5a22a8`,`#ffd3f0`]},panda:{name:`পান্ডু`,size:[634,702],box:[16,12,622,702],face:1,neck:[310,390],head:[310,200,290],hand:[390,530,130],toss:[40,-40],tail:[530,290,70,8],eyes:[[291,238,38,24],[446,238,33,22]],lid:`#3d3b3f`,nod:.8,theme:[`#ff7b6b`,`#b3202f`,`#ffe6d8`]},bunny:{name:`বানি`,size:[742,897],box:[12,12,730,897],face:1,neck:[300,610],head:[290,330,390],hand:[630,490,160],toss:[70,-40],tail:[120,260,170,14],eyes:[[279,387,50,62],[411,377,39,56]],lid:`#ea86b6`,nod:1,theme:[`#ff8fc0`,`#e04a8e`,`#d9fff8`]}},f=Object.keys(d),p=e=>`/runo-cricket/chars/${e}.webp`,m=`
uniform vec2 size, neck, toss; uniform vec3 head, hand; uniform vec4 tail; uniform float t, nod, amp, throwK, hitK, joyK, cryK, lean, slump, tap;
varying vec2 px;
float near(vec2 p, vec3 c){ return 1. - smoothstep(c.z*.45, c.z, distance(p, c.xy)); }
void main(){
  vec2 p = vec2(uv.x, 1.-uv.y)*size; px = p;
  float up = 1. - p.y/size.y, H = 1. - smoothstep(head.z*.62, head.z*1.05, distance(p, head.xy));
  vec2 o = vec2(0.);
  o.y -= amp*up*(sin(t*1.9)*3.2 + 3.);                                        // breathing
  float a = H*(sin(t*.83)*.028*nod + sin(t*.37+1.)*.02 + hitK*sin(t*46.)*.07 + slump*.16 + joyK*sin(t*11.)*.05 + cryK*(.1 + sin(t*17.)*.02));
  vec2 r = p - neck; o += vec2(r.x*cos(a)-r.y*sin(a), r.x*sin(a)+r.y*cos(a)) - r;
  o.y += amp*H*(lean*3.*sin(t*3.1) + joyK*abs(sin(t*13.))*-9. + slump*16. + cryK*(9. + abs(sin(t*8.5))*7.));
  o += near(p, hand)*(toss*throwK + amp*(vec2(sin(t*1.3)*2., cos(t*1.7)*2.) + vec2(0., -7.)*lean*max(0., sin(t*2.3))));
  float T = near(p, tail.xyz);
  o.x += T*tail.w*sin(t*1.5 + p.y*.012)*(1. + lean + joyK*2.); o.y -= amp*T*tap*max(0., sin(t*9. + p.x*.09))*5.;  // tail, or fingers drumming
  o.y -= amp*joyK*abs(sin(t*9.))*20.*(.35+up);
  o.x += amp*(hitK*sin(t*52.)*5. + cryK*sin(t*30.)*1.6);                      // recoil, sobbing
  p += o; p = (p - vec2(size.x*.5, size.y))*(1.+lean*.045) + vec2(size.x*.5, size.y);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p.x-.5*size.x, .5*size.y-p.y, 0., 1.);
}`,h=`
uniform sampler2D map; uniform vec2 size; uniform vec4 eye[2]; uniform vec3 lid; uniform float t, blink, wink, dead, glow, hitK, cryK, fade;
varying vec2 px;
void main(){
  vec4 c = texture2D(map, vec2(px.x/size.x, 1.-px.y/size.y));
  for(int i=0;i<2;i++){                                                          // eyelids slide down
    float k = i==0 ? blink*(1.-wink) : blink;
    vec2 e = (px - eye[i].xy)/eye[i].zw; float in_ = 1.-smoothstep(.88, 1., length(e)), line = k*2.02 - 1.12;
    c.rgb = mix(c.rgb, lid, in_*(1.-smoothstep(line-.04, line+.04, e.y)));
    c.rgb = mix(c.rgb, vec3(.06), in_*step(.03, k)*(1.-smoothstep(.08, .15, abs(e.y-line))));
  }
  c.rgb *= 1. + glow*.13; c.rgb = mix(c.rgb, vec3(1.,.25,.15)*max(max(c.r,c.g),c.b), hitK*.35);
  if (cryK > .01) for(int i=0;i<2;i++) for(int j=0;j<4;j++){                      // tears run down and fly off
    float n = float(i*4+j), f = fract(t*.95 + n*.27), side = mod(n, 2.) < 1. ? -1. : 1., w = max(eye[i].z, 14.)*.36*(1.-f*.35);
    vec2 d = px - eye[i].xy - vec2(side*eye[i].z*(.55 + f*1.5), eye[i].w*(.7 + f*(1.2+f*4.5))); d.y = d.y < 0. ? d.y*.55 : d.y;
    float L = length(d)/w, m = (1.-smoothstep(.86, 1., L))*cryK*step(1., eye[i].z);
    c = mix(c, vec4(mix(vec3(.36,.78,1.), vec3(.05,.2,.42), smoothstep(.62,.76,L)) + .5*(1.-smoothstep(.0,.3,length(d-vec2(-w*.25,w*.1))/w)), 1.), m);
  }
  c.rgb = mix(c.rgb, vec3(dot(c.rgb, vec3(.3,.59,.11)))*.42, dead); c.a *= fade;
  if(c.a < .01) discard; gl_FragColor = c;
}`,g={},_=new n().setOptions({imageOrientation:`flipY`,premultiplyAlpha:`none`}),v,y=[];function b(n,f=4,b=n){let x=d[n],S=g[b]??=function(e){let t=new s;return t.flipY=!1,y.push(new Promise(n=>_.load(e,e=>{t.image=e,t.needsUpdate=!0,n(t)},void 0,()=>n(null)))),t}(p(b));S.generateMipmaps=!0,S.minFilter=i,S.anisotropy=f;let C=[...x.eyes,[-999,-999,.5,.5]].slice(0,2).map(e=>new t(...e)),w=Object.fromEntries(Object.entries({map:S,size:new r(...x.size),neck:new r(...x.neck),toss:new r(...x.toss),head:new e(...x.head),hand:new e(...x.hand),tail:new t(...x.tail),eye:C,lid:new l().setStyle(x.lid,a),t:0,nod:x.nod,amp:1,throwK:0,hitK:0,joyK:0,cryK:0,lean:0,slump:0,tap:0,blink:0,wink:0,dead:0,glow:0,fade:1}).map(([e,t])=>[e,{value:t}])),T=new c(v??=new o(1,1,40,40),new u({uniforms:w,vertexShader:m,fragmentShader:h,transparent:!0,depthWrite:!1,side:2}));T.renderOrder=-4,T.frustumCulled=!1;let E=(e,t,n)=>{e.value+=(t-e.value)*n},D=Math.random()*9,O={id:n,m:T,u:w,C:x,amp:1,lids:0,tossT:9,hitT:9,joyT:9,joyLen:1,cryT:9,cryLen:1,nextBlink:1+Math.random()*2,turn:!1,dead:!1,shut:0,peek:!1,scale(e,t){T.scale.set(e*(t&&t!==x.face?-1:1),e,1),w.amp.value=O.amp},act(e,t=1){O.dead||(e===`toss`&&(O.tossT=0),e===`hit`&&(O.hitT=0),e===`joy`&&(O.joyT=0,O.joyLen=t,O.cryT=9),e===`cry`&&(O.cryT=0,O.cryLen=t,O.joyT=9))},calm(){O.dead=!1,O.turn=!1,O.tossT=O.hitT=O.joyT=O.cryT=9},update(e,t){let n=1-Math.exp(-e*6);O.tossT+=e,O.hitT+=e,O.joyT+=e,O.cryT+=e,O.dead||(w.t.value=t+D);let r=Math.min(1,O.tossT/.5);w.throwK.value=r<.25?-r*1.2:r<.5?-.3+(r-.25)*5.2:Math.max(0,1-(r-.5)*2),w.hitK.value=Math.max(0,1-O.hitT/.7),E(w.joyK,+(O.joyT<O.joyLen),n),E(w.cryK,+(O.cryT<O.cryLen&&!O.dead),n),E(w.lean,O.turn&&!O.dead?1:0,n),E(w.glow,O.turn&&!O.dead?1:0,n),E(w.dead,+!!O.dead,n*.6),E(w.slump,+!!O.dead,n*.5),E(w.tap,x.tail[3]===0&&O.turn?1:0,n),E(w.wink,+!!O.peek,Math.min(1,n*2)),O.nextBlink-=e,O.nextBlink<-.2&&(O.nextBlink=1.8+Math.random()*3.4),O.lids+=(O.shut-O.lids)*Math.min(1,n*2),w.blink.value=O.dead?1:Math.max(O.lids,w.cryK.value*.52,w.joyK.value*.4,O.nextBlink<0?Math.sin(-O.nextBlink/.2*Math.PI):0)}};return O}function x({scene:e,at:t,camQ:n,F:r,aniso:i}){let a=Object.fromEntries(f.map(t=>{let r=b(t,i);return r.m.quaternion.copy(n),r.m.visible=!1,e.add(r.m),[t,r]})),o=[];return{seat(e,n){for(let e of f)a[e].m.visible=!1;o=e.map((e,i)=>{let o=a[e],s=n[i];if(!o||!s)return null;let[c,l,u,d]=o.C.box,[f,p]=o.C.size,m=Math.min(s.h/(d-l),s.w/(u-c)),h=s.face===o.C.face?1:-1;return o.amp=.7/m,o.scale(m/r*s.d,s.face),o.m.position.copy(t(s.x-h*((c+u)/2-f/2)*m,s.y-(d-p/2)*m,s.d)),o.m.visible=!0,o})},calm(){o.forEach(e=>e?.calm())},turn(e){o.forEach((t,n)=>{t&&(t.turn=n===e)})},dead(e,t){o[e]&&(o[e].dead=t)},hide(e,t){o[e]&&(o[e].m.visible=!t)},act(e,t,n){o[e]?.act(t,n)},update(e,t){for(let n of o)n?.m.visible&&n.update(e,t)}}}export{b as a,p as i,f as n,y as o,x as r,d as t};