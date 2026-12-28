// What all shaders share: the sun or the lamps, the sky's glow, the mist and the shadow pictures.
import { Vector2, Vector3, Vector4, Color, Matrix4, DepthTexture, LessEqualCompare, FloatType } from 'three';
const blank = () => { const t = new DepthTexture(1, 1, FloatType); t.compareFunction = LessEqualCompare; t.needsUpdate = true; return t; };
export const U = {
  uTime: { value: 0 }, uEye: { value: new Vector3() }, uSun: { value: new Vector3(.4, .7, .5).normalize() }, uSunCol: { value: new Color(5, 4.6, 4) }, uTop: { value: new Color(.55, .75, 1.1) }, uSide: { value: new Color(.7, .75, .8) }, uDown: { value: new Color(.16, .22, .08) }, uMist: { value: new Vector4(.6, .7, .8, .0009) },
  uNight: { value: 0 }, uLamp: { value: [0, 1, 2, 3].map(() => new Vector3(0, 1, 0)) }, uLampCol: { value: new Color(1.6, 1.68, 1.8) }, uFlat: { value: new Color(0, 0, 0) },
  uShade: { value: blank() }, uShadeM: { value: new Matrix4() }, uShadeOn: { value: 0 }, uShadeR: { value: 1 / 2048 }, uWide: { value: blank() }, uWideM: { value: new Matrix4() }, uWideOn: { value: 0 }, uTurn: { value: new Vector2(1, 0) }, uGlow: { value: 0 },
};
export const HEAD = `precision highp float; precision highp int;
uniform float uTime,uShadeOn,uShadeR,uWideOn,uNight,uGlow; uniform vec3 uSun,uSunCol,uEye,uTop,uSide,uDown,uLamp[4],uLampCol; uniform vec4 uMist; uniform vec2 uTurn; uniform highp sampler2DShadow uShade,uWide; uniform mat4 uShadeM,uWideM;
#define sat(x) clamp(x,0.,1.)
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 around(vec3 n){ float u=n.y; return u>0.?mix(uSide,uTop,u*u*.6+u*.4):mix(uSide*.62,uDown,sat(-u*1.6)); }
float ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d); }
vec4 mist(vec3 P){ float L=length(P-uEye); return vec4(uMist.rgb,1.-exp(-max(L-20.,0.)*uMist.a)); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float wide(vec3 P){ if(uWideOn<.5) return 1.; vec4 q=uWideM*vec4(P,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))||c.z>1.) return 1.; const float e=.7/2048.; c.z-=.0007; return (texture(uWide,c+vec3(e,e*.4,0))+texture(uWide,c+vec3(-e*.4,e,0))+texture(uWide,c+vec3(-e,-e*.4,0))+texture(uWide,c+vec3(e*.4,-e,0)))*.25; }
float shade(vec3 P){ if(uShadeOn<.5) return 1.; vec4 q=uShadeM*vec4(P,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c.xy,vec2(.004)))||any(greaterThan(c.xy,vec2(.996)))||c.z>1.) return 1.; float e=uShadeR; c.z-=.0008; float r=0.; r+=texture(uShade,c+vec3(e*.7,e*.3,0)); r+=texture(uShade,c+vec3(-e*.7,-e*.3,0)); r+=texture(uShade,c+vec3(-e*.3,e*.7,0)); r+=texture(uShade,c+vec3(e*.3,-e*.7,0)); r+=texture(uShade,c+vec3(e*1.6,-e*1.4,0)); r+=texture(uShade,c+vec3(-e*1.5,e*1.7,0)); return r/6.; }
`;
