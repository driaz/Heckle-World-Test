import * as THREE from 'three';
import { noiseTexture } from './noise.js';
export const uniforms = { uN: { value: null }, uHaze: { value: new THREE.Color().setRGB(.44, .62, .84, THREE.SRGBColorSpace) } };
const common = /* glsl */`
varying vec3 vW; varying vec3 vWN; varying vec4 vD; uniform sampler2D uN; uniform vec3 uHaze;
vec2 pl(vec3 p, vec3 n){ vec3 a=abs(n); return a.y>max(a.x,a.z)? p.xz : (a.x>a.z? p.zy : p.xy); }
vec4 tx(vec2 u, float s){ return textureLod(uN, u*s, log2(max(length(dFdx(vW)),length(dFdy(vW)))*s*512.)-.6); }
vec3 bumpN(vec3 N, vec3 P, float h){ vec3 sx=dFdx(P), sy=dFdy(P); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); vec3 q=g/max(abs(det),1e-9); q*=min(1.,.8/max(length(q),1e-5)); return normalize(N-q); }
// no bump gradient inside a pixel quad where the planar projection switches axis (would draw a dotted seam)
float dom(vec3 n){ vec3 a=abs(n); float id=a.y>max(a.x,a.z)?0.:(a.x>a.z?1.:2.); return step(abs(dFdx(id))+abs(dFdy(id)),.01); }
float gH=0.; float gR=0.;
`;
// body: GLSL that edits `vec3 col`, may set gH (bump height, world units) and gR (roughness)
function make(params, body, { doubleUp = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...params });
  m.onBeforeCompile = s => {
    s.uniforms.uN = uniforms.uN; s.uniforms.uHaze = uniforms.uHaze;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aD; varying vec3 vW; varying vec3 vWN; varying vec4 vD;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal); vD=aD;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + common)
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec3 col=diffuseColor.rgb; gR=roughness; { ${body} } if(vD.z<1.){ float sl=smoothstep(0.,.62,vD.z); col=mix(col,vec3(dot(col,vec3(.35,.5,.15)))*vec3(.62,.82,1.12)+vec3(.012,.022,.038),sl*.86); col*=1.-.30*sl; } diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.05,1.);')
      .replace('#include <normal_fragment_maps>', `${doubleUp ? 'normal=normalize((viewMatrix*vec4(normalize(vWN),0.)).xyz);' : ''}\n { vec3 bn=bumpN(normal,-vViewPosition,gH); normal=mix(normal,bn,dom(vWN)); }`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>\n gl_FragColor.rgb= vD.z<1. ? mix(gl_FragColor.rgb,uHaze,smoothstep(.58,1.,vD.z)*.9) : mix(gl_FragColor.rgb,vec3(.50,.78,.93),vD.z-1.);`);
  };
  m.customProgramCacheKey = () => body + doubleUp; return m;
}
export function buildMaterials() {
  uniforms.uN.value = noiseTexture(512);
  const M = {};
  M.grass = make({ roughness: .55, shadowSide: THREE.FrontSide }, /* glsl */`
    vec2 u=pl(vW,vWN); vec4 a=tx(u,.11), b=tx(u+.37,.33), c=tx(u,.55);
    float top=smoothstep(.55,.95,vWN.y);
    vec3 deep=vec3(.050,.112,.010), mid=vec3(.165,.245,.016), lime=vec3(.40,.41,.030), yel=vec3(.50,.45,.05);
    float t=(a.r-.5)*1.05+.5*.53+b.a*.24+c.b*.30+(b.r-.5)*.25;
    vec3 g=mix(deep,mid,smoothstep(.22,.50,t)); g=mix(g,lime,smoothstep(.46,.78,t)*mix(.45,.95,top));
    g=mix(g,yel,smoothstep(.74,.92,c.a*.6+b.r*.5)*.42); g*=vec3(.93,.90,.90);
    g=mix(g*vec3(.42,.60,.62),g,mix(smoothstep(-.1,.8,vD.x),1.,top));   // skirts darken towards their hem
    g=mix(g*vec3(.55,.86,.70),g,max(top,smoothstep(.55,1.,vD.x)*.6)); float rim=smoothstep(.10,.5,vWN.y)*(1.-smoothstep(.86,.99,vWN.y)); g=mix(g,vec3(.44,.50,.045),rim*(.30+.45*b.r)); g*=mix(vec3(1.),vec3(.56,.74,.70),smoothstep(.3,.9,-vWN.x)); g*=mix(1.,.45,vD.w);                                             // seams
    float dm=vD.y+(b.r-.5)*.50+(c.b-.5)*.16; float dirt=smoothstep(.46,.56,dm)*top;
    vec3 e=mix(vec3(.36,.20,.055),vec3(.64,.39,.105),smoothstep(.25,.75,b.r*.6+a.r*.5)); e=mix(e,vec3(.70,.49,.19),smoothstep(.6,.85,c.a)*.35);
    e=mix(e*vec3(.66,.52,.40),e,smoothstep(.50,.80,dm)); e*=mix(.72,1.,smoothstep(.0,.35,c.g+.25*b.b)); e*=mix(.80,1.04,smoothstep(.3,.6,a.r))+.25*(c.b-.5);
    g*=1.-.35*smoothstep(.36,.47,dm)*(1.-dirt)*top;
    col=mix(g,e,dirt)*col; gR=mix(mix(.66,.36,1.-top),.9,dirt); gR=mix(gR,.27,rim); gR+=(b.a-.5)*.22;
    gH=mix(b.a*.006+c.b*.008+b.r*.05,c.b*.012-.02,dirt);
  `);
  M.stone = make({ roughness: .62 }, /* glsl */`
    vec2 u=pl(vW,vWN)+vD.w*7.3; vec4 a=tx(u,.23), b=tx(u*vec2(1.,1.35),.42), c=tx(u,.8);
    float cr=(1.-smoothstep(.02,.09,a.g))*smoothstep(.58,.68,a.r);
    col*=mix(.74,1.24,a.r*.75+b.a*.25)*vec3(.84,.84,.90); col=mix(col,col*vec3(1.20,1.10,.96),smoothstep(.6,.9,b.a));
    col*=1.-.40*cr;
    col=mix(col,col*1.55+vec3(.03,.022,.012),vD.x*smoothstep(.2,.6,b.r+.12)*1.1);   // worn, light arrises
    float moss=smoothstep(.58,.72,a.r*.55+b.b*.35+vD.y*.5)*smoothstep(.05,.5,vD.y);
    col=mix(col,mix(vec3(.07,.15,.01),vec3(.24,.33,.02),b.a),moss);
    gR=.46+.25*(b.r-.5)+cr*.2; gH=(b.a*.004+b.r*.035+c.b*.002)-cr*.014;
  `);
  M.wood = make({ roughness: .55 }, /* glsl */`
    // grain runs along the axis stored per part: vD.y 0:x 1:y 2:z
    vec3 q=vW; vec2 u= vD.y<.5? vec2(q.x*.12,(q.y+q.z)*1.1) : vD.y<1.5? vec2(q.y*.12,(q.x+q.z)*1.1) : vec2(q.z*.12,(q.x+q.y)*1.1);
    u+=vD.w*5.1; vec4 a=tx(u,.55), b=tx(u*vec2(1.,2.2),1.);
    float g=a.r*.6+b.b*.4; col*=mix(.66,1.55,smoothstep(.22,.78,g)); col*=1.-.32*smoothstep(.62,.72,b.r)*smoothstep(.5,.6,a.b);
    col=mix(col,col*1.6+.02,vD.x*.7); gH=g*.010; gR=.5+.2*b.b;
  `);
  M.leaf = make({ roughness: .42 }, /* glsl */`
    vec2 u=pl(vW,vWN); vec4 a=tx(u,.3), b=tx(u,.5);
    col*=mix(.80,1.22,a.r*.6+b.a*.4); col=mix(col,col*vec3(1.7,1.35,.8),vD.x*.55);
    col*=mix(1.,.35,vD.y); gH=a.r*.02; gR=.47+.3*(b.b-.5);
  `);
  M.blade = make({ roughness: .6, side: THREE.DoubleSide }, `col*=mix(.62,1.25,vD.x);`, { doubleUp: true });
  M.petal = make({ roughness: .55, side: THREE.DoubleSide }, ``);
  M.cloth = make({ roughness: .8, side: THREE.DoubleSide, envMapIntensity: .4, emissive: 0x7a0a08, emissiveIntensity: .8 }, ``);
  M.decal = make({ roughness: .95, envMapIntensity: .3, emissive: 0x9a8f7c, emissiveIntensity: .55 }, `col*=mix(.8,1.05,tx(vW.xz,.5).r);`);
  M.paint = make({ roughness: .32, envMapIntensity: .5 }, `vec4 a=tx(pl(vW,vWN),.45), b=tx(pl(vW,vWN),1.3); col*=mix(.88,1.10,a.r); col=mix(col,col*1.35+.03,vD.x*.6); gR=.30+.25*(b.b-.3); gH=a.r*.006;`);
  M.gold = make({ roughness: .3, metalness: .55, envMapIntensity: 1.25, emissive: 0x6a4200, emissiveIntensity: .9 }, `vec4 a=tx(pl(vW,vWN),.8); col*=mix(.85,1.12,a.r); gR=.20+.16*a.b;`);
  M.metal = make({ roughness: .32, metalness: .92, envMapIntensity: .95 }, `vec4 a=tx(pl(vW,vWN),.7); col*=mix(.75,1.15,a.r); gR=.17+.24*a.b;`);
  return M;
}
