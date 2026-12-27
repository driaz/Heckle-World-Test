import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { eye, forward, fov, un, H as RH } from './calib.js';
import { buildMaterials } from './materials.js';
import { buildWorld } from './world.js';
import { buildSky, buildEnv } from './sky.js';
const q = new URLSearchParams(location.search), capture = q.has('capture');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: capture });
renderer.setPixelRatio(+(q.get('ss') ?? (capture ? 2 : Math.max(1.5, Math.min(devicePixelRatio, 2))))); document.body.appendChild(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
renderer.info.autoReset = false; renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), bg = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1672 / 941, .5, 600);
// close-up cameras for form and surface checks; default is the fixed reference view
const CAMS = { launcher: [[522, 700, 0], 9, 0], tower: [[540, 420, 2], 13, 0], tree: [[190, 600, 1.5], 13, 0], ramp: [[1260, 440, -1], 13, 0], summit: [[1330, 230, 3], 16, 0], fence: [[1160, 760, -2], 13, 0], lip: [[700, 820, 0], 7, 0], small: [[1530, 600, -3], 11, 0], under: [[960, 860, -4], 8, 0] };
cam.position.copy(eye); cam.lookAt(eye.clone().add(forward));
const cc = CAMS[q.get('cam')]; if (cc) { const t = un(...cc[0]); cam.position.copy(t).add(eye.clone().sub(t).setLength(cc[1])); cam.lookAt(t); cam.fov = 34; }
const M = buildMaterials();
scene.environment = buildEnv(renderer); scene.environmentIntensity = .30; const studio = buildEnv(renderer, true); for (const k of ['gold', 'metal', 'paint']) M[k].envMap = k === 'paint' ? scene.environment : studio;
scene.fog = new THREE.Fog(new THREE.Color().setRGB(.60, .80, .98, THREE.SRGBColorSpace), 36, 230);
const sunT = new THREE.Vector3(11, 0, -4), sun = new THREE.DirectionalLight(new THREE.Color(1, .89, .66), 4.7);
sun.position.copy(sunT).add(new THREE.Vector3(.50, .95, .62).normalize().multiplyScalar(60)); sun.target.position.copy(sunT); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, near: 10, far: 110 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
scene.add(sun, sun.target, new THREE.HemisphereLight(new THREE.Color(.62, .80, 1), new THREE.Color(.42, .36, .27), .92));
const fill = new THREE.DirectionalLight(new THREE.Color(.62, .74, 1), .30); fill.position.set(-8, 4, 5); scene.add(fill);
const far = new THREE.Scene(); far.fog = scene.fog; far.environment = scene.environment; far.environmentIntensity = .3;
buildSky(bg); buildWorld(scene, M, far);
for (const l of [sun, scene.children.find(o => o.isHemisphereLight), fill]) { const c = l.clone(); c.castShadow = false; if (c.target) { c.target = l.target.clone(); far.add(c.target); } far.add(c); }
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
const comp = new EffectComposer(renderer, rt), p1 = new RenderPass(bg, cam), p2 = new RenderPass(scene, cam); p2.clear = false; p2.clearDepth = true;
comp.addPass(p1);
// far islands go into the backdrop, which is then softened like an out-of-focus painting
const pf = new RenderPass(far, cam); pf.clear = false; pf.clearDepth = true; comp.addPass(pf);
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
for (const d of [[1, 0], [0, 1]]) comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, d: { value: new THREE.Vector2(d[0] / 1672, d[1] / 941) } }, vertexShader: VS,
  fragmentShader: 'varying vec2 v;uniform sampler2D tDiffuse;uniform vec2 d;void main(){vec4 s=vec4(0.);float t=0.;for(int i=-5;i<=5;i++){float x=float(i)*.62,w=exp(-x*x/3.4);s+=texture2D(tDiffuse,v+d*x)*w;t+=w;}gl_FragColor=s/t;}' }));
comp.addPass(p2);
const ao = new GTAOPass(scene, cam, 4, 4); ao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, samples: 12 }); ao.blendIntensity = .95;
if (!q.has('noao')) comp.addPass(ao);
comp.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .16, .55, .92));
comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;
  void main(){ vec3 c=max(texture2D(tDiffuse,v).rgb,0.); 
    float m=max(c.r,max(c.g,c.b)); float k=m<.72?1.:(.72+.28*(1.-exp(-(m-.72)/.42)))/m; c*=k;      // shoulder that keeps hue
    float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.07);
    c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
    c=mix(c,c*c*(3.-2.*c),.20); gl_FragColor=vec4(c,1.);}` }));
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(w, h); cam.aspect = w / h; if (!cc) cam.fov = cam.aspect < 1672 / 941 ? 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1672 / 941 / cam.aspect)) : fov; cam.updateProjectionMatrix(); draw(); }
function draw() { renderer.info.reset(); comp.render(); }
size(); addEventListener('resize', size);
// Scene cost: one plain beauty pass, without shadow/AO/post
renderer.shadowMap.needsUpdate = false; const total = { ...renderer.info.render };
renderer.info.reset(); renderer.setRenderTarget(rt); renderer.render(bg, cam); renderer.autoClear = false; renderer.render(far, cam); renderer.render(scene, cam); renderer.autoClear = true; renderer.setRenderTarget(null);
window.__stats = { sceneTriangles: renderer.info.render.triangles, sceneDrawCalls: renderer.info.render.calls, frameTriangles: total.triangles, frameDrawCalls: total.calls };
if (!capture) console.info(window.__stats);
draw(); renderer.getContext().finish(); requestAnimationFrame(() => requestAnimationFrame(() => { window.__ready = true; }));
