import * as THREE from 'three';
import { noiseTexture } from './noise.js';
// uFade: slate tint, slate darkening, where the sky haze starts, haze strength
export const uniforms = { uN: { value: null }, uFade: { value: new THREE.Vector4(.86, .30, .58, .90) }, uHaze: { value: new THREE.Color().setRGB(.44, .62, .84, THREE.SRGBColorSpace) } };
const common = /* glsl */`
varying vec3 vW; varying vec3 vWN; varying vec4 vD; uniform sampler2D uN; uniform vec3 uHaze; uniform vec4 uFade;
vec2 pl(vec3 p, vec3 n){ vec3 a=abs(n); return a.y>max(a.x,a.z)? p.xz : (a.x>a.z? p.zy : p.xy); }
float foot(){ return max(length(dFdx(vW)),length(dFdy(vW))); }
vec4 tx(vec2 u, float s){ return textureLod(uN, u*s, log2(foot()*s*512.)-.2); }
vec3 tw(vec3 n){ vec3 w=pow(abs(n),vec3(5.)); return w/(w.x+w.y+w.z); }
vec4 tp(vec3 p, vec3 w, float s){ float l=log2(foot()*s*512.)-.2; p*=s; return textureLod(uN,p.zy,l)*w.x+textureLod(uN,p.xz,l)*w.y+textureLod(uN,p.xy,l)*w.z; }
vec4 tb(vec3 p, vec3 w, float s){ float l=log2(foot()*s*512.)+1.6; p*=s; return textureLod(uN,p.zy,l)*w.x+textureLod(uN,p.xz,l)*w.y+textureLod(uN,p.xy,l)*w.z; } // softened, for bump
const vec3 SUN=vec3(.404,.767,.501);
vec3 bumpN(vec3 N, vec3 P, float h){ vec3 sx=dFdx(P), sy=dFdy(P); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); vec3 q=g/max(abs(det),1e-9); q*=min(1.,.8/max(length(q),1e-5)); return normalize(N-q); }
float gH=0.; float gR=0.;
`;
// body: GLSL that edits `vec3 col`, may set gH (bump height, world units) and gR (roughness)
function make(params, body, { doubleUp = false, shade = 1 } = {}) { // shade < 1 softens received shadows
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...params });
  m.onBeforeCompile = s => {
    s.uniforms.uN = uniforms.uN; s.uniforms.uHaze = uniforms.uHaze; s.uniforms.uFade = uniforms.uFade;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aD; varying vec3 vW; varying vec3 vWN; varying vec4 vD;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 #ifdef USE_INSTANCING
  vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
 #else
  vW=(modelMatrix*vec4(position,1.)).xyz; vWN=normalize(mat3(modelMatrix)*normal);
 #endif
 vD=aD;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + common)
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec3 col=diffuseColor.rgb; gR=roughness; { ${body} } if(vD.z<1.){ float sl=smoothstep(0.,.62,vD.z); col=mix(col,vec3(dot(col,vec3(.35,.5,.15)))*vec3(.62,.82,1.12)+vec3(.012,.022,.038),sl*uFade.x); col*=1.-uFade.y*sl; } diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.05,1.);')
      .replace('#include <normal_fragment_maps>', `${doubleUp ? 'normal=normalize((viewMatrix*vec4(normalize(vWN),0.)).xyz);' : ''}\n { vec3 bn=bumpN(normal,-vViewPosition,gH); normal=bn; }`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>\n gl_FragColor.rgb= vD.z<1. ? mix(gl_FragColor.rgb,uHaze,smoothstep(uFade.z,1.,vD.z)*uFade.w) : mix(gl_FragColor.rgb,vec3(.50,.78,.93),vD.z-1.);`);
  };
  if (shade < 1) { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\(([^;]*)\) : 1\.0;/g, (_, a) => `directLight.color *= ( directLight.visible && receiveShadow ) ? mix(${(1 - shade).toFixed(2)},1.,getShadow(${a})) : 1.0;`)); }; }
  m.customProgramCacheKey = () => body + doubleUp + shade; return m;
}
export function buildMaterials() {
  uniforms.uN.value = noiseTexture(512);
  const M = {};
  M.grass = make({ roughness: .5, shadowSide: THREE.FrontSide }, /* glsl */`
    vec3 w=tw(vWN); vec4 a=tp(vW,w,.10), b=tp(vW+3.7,w,.27), d=tp(vW*vec3(1.,.5,1.),w,.24), f=tp(vW*vec3(1.,.55,1.)+1.3,w,1.0);
    float top=smoothstep(.55,.95,vWN.y), lit=smoothstep(-.15,.65,dot(vWN,SUN)), left=smoothstep(.25,.9,-vWN.x);
    vec3 deep=vec3(.092,.175,.012), mid=vec3(.200,.275,.014), lime=vec3(.385,.405,.024);
    float t=.5+(a.r-.5)*.62+(d.a-.5)*.42+(b.r-.5)*.30;
    vec3 g=mix(deep,mid,smoothstep(.24,.50,t)); g=mix(g,lime,smoothstep(.47,.80,t)*mix(.55,.95,top));
    g=mix(g,vec3(.52,.49,.03),smoothstep(.76,.84,d.a)*mix(.30,.30,top));                 // painted leaf flecks
    g*=mix(1.,mix(.80,1.14,smoothstep(.2,.8,f.a)),mix(.85,.35,top));                      // small leaf-shaped dabs
    g=mix(g,vec3(.50,.50,.035),smoothstep(.80,.87,f.a)*mix(.55,.25,top)*(.3+.7*lit));
    g*=mix(vec3(.84,.86,.90),vec3(.96,.93,.86),top);
    g*=mix(vec3(.60,.72,.70),vec3(1.),mix(smoothstep(-.05,.55,vD.x),1.,top));            // gentle fall-off to the hem
    g*=mix(vec3(1.),vec3(.52,.74,.72),left*(1.-top)); g*=mix(1.,.38,vD.w);
    // waxy highlight: broken streaks that follow the rounded top edge
    float ny=vWN.y, band=smoothstep(.42,.62,ny)*(1.-smoothstep(.80,.94,ny)), glow=smoothstep(.12,.5,ny)*(1.-smoothstep(.88,.99,ny));
    g=mix(g,vec3(.47,.52,.05),glow*(.10+.40*smoothstep(.35,.75,b.r))*mix(1.,.45,left));
    float st=smoothstep(.58,.70,b.r)*band*(1.-smoothstep(.0,.35,vD.w)); g=mix(g,vec3(.98,.98,.55),st*.85*mix(1.,.30,left));
    float dm=vD.y+(b.r-.5)*.62+(d.a-.5)*.22; float dirt=smoothstep(.47,.53,dm)*top;
    vec3 e=mix(vec3(.40,.225,.060),vec3(.66,.405,.110),smoothstep(.25,.70,b.r*.55+a.r*.45)); e=mix(e,vec3(.74,.52,.20),smoothstep(.62,.78,d.a)*.45);
    float pit=smoothstep(.70,.78,b.r); e*=1.-.30*pit; e=mix(e*vec3(.68,.55,.42),e,smoothstep(.50,.72,dm));
    g*=1.-.30*smoothstep(.36,.47,dm)*(1.-dirt)*top;
    col=mix(g,e,dirt)*col; gR=mix(mix(.62,.42,1.-top),.85,dirt); gR=mix(gR,.34,glow*(1.-dirt));
    vec4 hb=tb(vW+3.7,w,.27); gH=mix(hb.r*mix(.035,.022,top),hb.r*.05,dirt);
  `);
  M.stone = make({ roughness: .5 }, /* glsl */`
    vec3 w=tw(vWN), q=vW+vD.w*7.3; vec4 a=tp(q,w,.13), b=tp(q*vec3(1.,1.8,1.),w,.23), c=tp(q*vec3(1.,2.2,1.)+1.7,w,.34);
    float lit=smoothstep(.05,.75,dot(vWN,SUN));
    col*=mix(.74,1.22,a.a*.45+b.a*.30+a.r*.25)*vec3(.95,.93,.90);                          // broad chisel strokes
    col=mix(col,col*vec3(1.16,1.04,.84),smoothstep(.50,.80,b.r)*.7);
    float chip=smoothstep(.66,.75,c.r)*smoothstep(.44,.62,b.r);                             // shallow broken flakes
    col*=1.-.24*chip;
    float e=vD.x*smoothstep(.25,.55,b.r+.12);
    col=mix(col,col*1.65+vec3(.055,.034,.012),e*lit*.95); col*=1.-.30*vD.x*(1.-lit);     // warm lit arris, dark shaded one
    float moss=smoothstep(.60,.70,a.r*.6+b.r*.4+vD.y*.35)*smoothstep(.05,.4,vD.y);
    col=mix(col,mix(vec3(.10,.17,.012),vec3(.26,.33,.02),b.a),moss*.9);
    gR=.44+.22*(a.r-.5); vec4 hb=tb(q*vec3(1.,1.8,1.),w,.23), hc=tb(q*vec3(1.,2.2,1.)+1.7,w,.34); gH=hb.a*.014+hb.r*.013-smoothstep(.62,.78,hc.r)*.013;
  `);
  // grain runs along the axis stored per part: vD.y 0:x 1:y 2:z, 3+a: along a slope of angle a in the XY plane
  const wood = streak => /* glsl */`
    vec3 q=vW; float ca=cos(vD.y-3.), sa=sin(vD.y-3.);
    vec2 u= vD.y<.5? vec2(q.x*.10,(q.y+q.z)*.62) : vD.y<1.5? vec2(q.y*.10,(q.x+q.z)*.62) : vD.y<2.5? vec2(q.z*.10,(q.x+q.y)*.62) : vec2((q.x*ca+q.y*sa)*.10,(q.y*ca-q.x*sa+q.z)*.62);
    u+=vD.w*5.1; vec4 a=tx(u,.42), b=tx(u*vec2(1.6,1.)+.4,.80);
    float ring=abs(fract(a.r*5.5)-.5)*2., line=1.-smoothstep(.04,.26,ring), lit=smoothstep(.0,.7,dot(vWN,SUN));
    col*=mix(.80,1.26,smoothstep(.25,.75,b.r)); col*=mix(1.,${(.70 - streak * .06).toFixed(2)},line);
    ${streak ? `vec4 c=tx(u*vec2(.8,2.6)+.7,.62), d=tx(u*vec2(.5,1.3)+.1,.5);  // broad soft streaks, dark and honey, as painted
    col*=mix(1.,.66,smoothstep(.54,.74,c.r)*${streak.toFixed(2)}); col=mix(col,col*vec3(1.30,1.20,1.02),smoothstep(.52,.72,d.r)*.8*${streak.toFixed(2)});` : ''}
    col=mix(col,col*1.55+vec3(.07,.045,.015),vD.x*(.25+.75*lit)*.9); gH=-line*.004+b.r*.004; gR=.46+.16*(b.r-.5);
  `;
  M.wood = make({ roughness: .5 }, wood(0));
  M.ramp = make({ roughness: .5 }, wood(1), { shade: .55 });
  M.leaf = make({ roughness: .5 }, /* glsl */`
    vec3 w=tw(vWN); vec4 a=tp(vW,w,.16), b=tp(vW,w,.34); float lit=smoothstep(-.1,.8,dot(vWN,SUN));
    vec4 k=tp(vW*vec3(1.,.7,1.),w,.85); col*=mix(.80,1.18,a.r*.5+b.a*.5); col=mix(col,vec3(.42,.46,.03),smoothstep(.84,.90,k.a)*.34*lit); col*=mix(vec3(.80,.94,1.02),vec3(1.12,1.05,.86),lit);
    col=mix(col,col*vec3(1.75,1.45,.8)+vec3(.02,.03,0.),vD.x*.6*(.35+.65*lit)); col*=mix(1.,.34,vD.y); gH=a.r*.010; gR=.48;
  `);
  M.blade = make({ roughness: .6, side: THREE.DoubleSide }, `col*=mix(.62,1.25,vD.x);`, { doubleUp: true });
  M.petal = make({ roughness: .55, side: THREE.DoubleSide }, ``);
  M.cloth = make({ roughness: .7, side: THREE.DoubleSide, envMapIntensity: .4, emissive: 0x7a0a08, emissiveIntensity: .7 }, ``);
  M.decal = make({ roughness: .95, envMapIntensity: .3, emissive: 0x9a8f7c, emissiveIntensity: .45 }, `col*=mix(.74,1.06,smoothstep(.3,.7,tx(vec2(vW.x*.25,vW.z*1.4),.5).r));`);
  M.paint = make({ roughness: .3, envMapIntensity: .7 }, `vec3 w=tw(vWN); vec4 a=tp(vW,w,.3); float lit=smoothstep(.0,.7,dot(vWN,SUN)); col*=mix(.90,1.10,a.r); col=mix(col,col*1.6+vec3(.10,.07,.03),vD.x*(.25+.75*lit)); gR=.24+.18*a.r;`);
  M.gold = make({ roughness: .25, metalness: .35, envMapIntensity: 1.1, emissive: 0x7a4a00, emissiveIntensity: .75 }, `vec4 a=tp(vW,tw(vWN),.5); col*=mix(.88,1.10,a.r); gR=.20+.12*a.r;`);
  M.metal = make({ roughness: .3, metalness: .80, envMapIntensity: 1.25 }, `vec4 a=tp(vW,tw(vWN),.5); col*=mix(.80,1.14,a.r); gR=.18+.18*a.r;`);
  M.glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); // flames and lit windows; colours above 1 feed the bloom
  return M;
}
