import * as THREE from 'three';
import { atDepth, F, eye, forward, upv } from './calib.js';
import { fbm2, rng } from './noise.js';
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Cumulus painted from a heap of shaded puffs: big lobes, each studded with small ones ->
// depth field -> normals at two scales + crease occlusion -> light; soft, noise-eroded rim.
function bakeCloud(seed, { peaks = [[.42, .8, .2]], n = 24, soft = .16, W = 512, H = 330 } = {}) {
  const r = rng(seed), pf = [], env = x => peaks.reduce((m, p) => Math.max(m, p[1] * Math.exp(-(((x - p[0]) / p[2]) ** 2))), 0), A = W / H;
  const lobe = (x, y, R, z, kids) => { pf.push([x, y, R, z]); for (let k = 0; k < kids; k++) { const a = -.35 + r() * 3.84, q = .45 + r() * .55, rr = R * (.26 + r() * .30); pf.push([x + Math.cos(a) * R * q, y + Math.sin(a) * R * q * .95, rr, z + Math.sqrt(Math.max(0, 1 - q * q)) * R * .85]); } };
  for (let i = 0; i < 11; i++) { const u = i / 10, x = .12 + .76 * u, m = Math.sin(Math.PI * u); lobe(x * A, .16 + r() * .03, (.045 + .055 * r()) * (.45 + .75 * m), -.03, 5); }
  for (let i = 0; i < n; i++) { const p = peaks[i % peaks.length], x = p[0] + (r() + r() - 1) * p[2] * 1.15, e = env(x), t = Math.pow(r(), .8), R = (.085 + .075 * r()) * (.5 + .75 * e) * (1.1 - .35 * t); lobe(x * A, .15 + Math.max(0, e * .84 - .12 - R * .8) * t + R * .3, R, (r() - .5) * .08 - t * .04, 11); }
  const Z = new Float32Array(W * H).fill(-.12), C = new Float32Array(W * H), wx = new Float32Array(W * H), wy = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i / H, y = 1 - j / H; wx[j * W + i] = (fbm2(x * 13 + seed, y * 13, 4) - .5) * .045; wy[j * W + i] = (fbm2(x * 13 + 40, y * 13 + seed, 4) - .5) * .045; }
  for (const p of pf) { const g = p[2] + .03, i0 = Math.max(0, Math.floor((p[0] - g) * H)), i1 = Math.min(W - 1, Math.ceil((p[0] + g) * H)), j0 = Math.max(0, Math.floor((1 - p[1] - g) * H)), j1 = Math.min(H - 1, Math.ceil((1 - p[1] + g) * H)), R2 = p[2] * p[2];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W + i, dx = i / H + wx[k] - p[0], dy = 1 - j / H + wy[k] - p[1], q = dx * dx + dy * dy; if (q < R2) { const zz = p[3] + Math.sqrt(R2 - q), c = (p[2] - Math.sqrt(q)) / .075; if (zz > Z[k]) Z[k] = zz; C[k] = Math.max(C[k], Math.min(1, c)); } } }
  const blur = (S, k) => { const t = new Float32Array(S.length), o = new Float32Array(S.length), m = 2 * k + 1; for (let j = 0; j < H; j++) { let s = 0; const g = i => S[j * W + Math.max(0, Math.min(W - 1, i))]; for (let d = -k; d <= k; d++) s += g(d); for (let i = 0; i < W; i++) { t[j * W + i] = s / m; s += g(i + k + 1) - g(i - k); } } for (let i = 0; i < W; i++) { let s = 0; const g = j => t[Math.max(0, Math.min(H - 1, j)) * W + i]; for (let d = -k; d <= k; d++) s += g(d); for (let j = 0; j < H; j++) { o[j * W + i] = s / m; s += g(j + k + 1) - g(j - k); } } return o; };
  const Z1 = blur(blur(Z, 2), 1), Z2 = blur(blur(Z, 10), 10), Z3 = blur(blur(Z, 5), 5), C1 = blur(blur(C, 2), 2), d = new Uint8Array(W * H * 4), sh = [138, 184, 234], li = [255, 255, 255];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, g = (S, a) => { const gx = (S[j * W + Math.min(W - 1, i + a)] - S[j * W + Math.max(0, i - a)]) * H / (2 * a), gy = (S[Math.max(0, j - a) * W + i] - S[Math.min(H - 1, j + a) * W + i]) * H / (2 * a), l = Math.hypot(gx, gy, 1); return (-gx * .12 - gy * .72 + .60) / l; };
    const y0 = 1 - j / H, lit = g(Z1, 2) * .42 + g(Z2, 5) * .62 - Math.max(0, Z3[k] - Z1[k]) * 7, t = ss(-.36, .80, lit) * (.42 + .58 * ss(.08, .5, y0)), al = ss(.02, .30 + soft * 1.6, C1[k]) * ss(.05, .30, y0 + (fbm2(i / 46, j / 46 + seed, 3) - .5) * .12);
    for (let c = 0; c < 3; c++) d[k * 4 + c] = sh[c] + (li[c] - sh[c]) * t; d[k * 4 + 3] = al * 255 * ss(0, .06, i / W) * ss(1, .94, i / W);
  }
  const f = new Uint8Array(d.length); for (let j = 0; j < H; j++) f.set(d.subarray(j * W * 4, (j + 1) * W * 4), (H - 1 - j) * W * 4);
  const t = new THREE.DataTexture(f, W, H); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const domeFrag = `varying vec3 d; void main(){ float e=asin(clamp(normalize(d).y,-1.,1.))*57.2958; // degrees
  vec3 top=vec3(.13,.52,.965), hi=vec3(.27,.71,.98), mid=vec3(.60,.87,.985), pale=vec3(.82,.94,.985), low=vec3(.56,.79,.95), deep=vec3(.44,.70,.92);
  vec3 c=mix(top,hi,smoothstep(2.,-5.,e)); c=mix(c,mid,smoothstep(-4.,-10.,e)); c=mix(c,pale,smoothstep(-9.,-15.,e)); c=mix(c,low,smoothstep(-15.5,-22.,e)); c=mix(c,deep,smoothstep(-21.,-30.,e));
  gl_FragColor=vec4(pow(c,vec3(2.2)),1.); }`;
const dome = () => new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: domeFrag }));
export function buildSky(bg) {
  const D = dome(); D.position.copy(eye); D.renderOrder = -10; bg.add(D);
  const T = [
    bakeCloud(3, { peaks: [[.38, .92, .17], [.62, .50, .16]], n: 26, soft: .10 }),
    bakeCloud(11, { peaks: [[.50, .90, .15], [.33, .50, .13], [.68, .46, .12]], n: 26, soft: .12 }),
    bakeCloud(23, { peaks: [[.60, .92, .18], [.33, .56, .17]], n: 28, soft: .10 }),
    bakeCloud(37, { peaks: [[.30, .55, .15], [.55, .66, .16], [.76, .46, .12]], n: 30, soft: .25 }),
    bakeCloud(51, { peaks: [[.25, .40, .14], [.5, .48, .2], [.75, .36, .14]], n: 26, soft: .40 }),
    bakeCloud(64, { peaks: [[.50, .94, .20], [.28, .60, .14], [.74, .66, .13]], n: 36, soft: .10 }) ];
  // [texture, centre px, centre py, width px, opacity, depth, flip]
  const L = [
    // broad hazy sea first
    [4, 120, 470, 620, .55, 380], [4, 330, 520, 520, .45, 378], [3, 90, 540, 420, .50, 376], [4, 760, 430, 420, .45, 374], [3, 700, 420, 260, .30, 372], [4, 1560, 470, 620, .65, 370],
    [3, 1610, 540, 460, .55, 368], [4, 1300, 640, 620, .45, 366], [4, 940, 640, 420, .40, 364], [3, 1480, 460, 320, .45, 362], [4, 40, 640, 420, .35, 360], [3, 960, 560, 260, .25, 359],
    [2, 1640, 430, 260, .60, 350], [0, 1450, 520, 300, .45, 348], [3, 1290, 720, 330, .50, 346, 1], [1, 925, 672, 190, .65, 344], [4, 1010, 720, 300, .5, 343], [2, 1650, 740, 260, .70, 340, 1], [4, 1480, 700, 380, .35, 338],
    [2, 60, 430, 330, .60, 336, 1], [0, 320, 430, 230, .55, 334], [3, 20, 330, 220, .45, 333],
    [0, 150, 108, 330, .97, 320], [4, 185, 262, 150, .75, 318], [4, 298, 308, 120, .55, 317], [3, 405, 118, 80, .35, 316], [1, 1028, 54, 120, .50, 315], [1, 826, 180, 130, .85, 314],
    [2, 1130, 190, 330, .85, 312], [4, 1010, 235, 260, .55, 311], [2, 1585, 88, 290, .95, 310], [4, 1640, 130, 150, .35, 309],
    [3, 1650, 850, 260, .7, 300], [4, 1420, 925, 380, .7, 299], [5, 1530, 880, 380, .99, 298], [4, 940, 900, 300, .35, 297] ];
  L.forEach(([t, x, y, w, o, d, fl], i) => {
    const g = new THREE.PlaneGeometry(1, 330 / 512), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: T[t], transparent: true, opacity: o, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide }));
    const s = w * 1.42 * d / F; m.scale.set(fl ? -s : s, s, 1); m.position.copy(atDepth(x, y, d)); m.up.copy(upv); m.lookAt(m.position.clone().sub(forward)); m.renderOrder = i; bg.add(m);
  });
}
export function buildEnv(renderer) {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d); vec3 c=mix(vec3(.75,.88,1.0),vec3(.16,.42,.95),smoothstep(0.,.8,n.y)); c=mix(c,vec3(.30,.34,.18),smoothstep(.02,-.25,n.y));
    float s=max(dot(n,normalize(vec3(.50,.95,.62))),0.); c+=vec3(1.,.86,.62)*(pow(s,40.)*7.+pow(s,5.)*.7); c+=vec3(1.)*smoothstep(.55,.8,sin(n.x*7.+n.z*4.)*sin(n.y*9.+1.))*.7*step(0.,n.y); gl_FragColor=vec4(c,1.);}` })));
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03, .1, 100).texture; p.dispose(); return t;
}
