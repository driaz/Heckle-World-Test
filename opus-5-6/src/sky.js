import * as THREE from 'three';
import { B } from './calib.js';
import { fbm2, rng } from './noise.js';
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Cumulus painted from a few big domes [px, py, radius] in image pixels. Each dome is studded with smaller puffs ->
// depth field -> broad form light plus a little puff-scale modelling -> white crowns, blue-lavender bellies, soft rim.
function bakeCloud(seed, domes, { base = 1e9, soft = 1, shade = 1, res = 2, belly, melt } = {}) { // melt: [y0, y1] over which the underside dissolves
  const r = rng(seed), pf = [], kid = (x, y, R, z, n, lo, hi, depth) => { for (let k = 0; k < n; k++) { const a = -.5 + (k + r() * .9) / n * 4.1, q = .60 + r() * .22, rr = R * (lo + r() * (hi - lo)); const X = x + Math.cos(a) * R * q, Y = y - Math.sin(a) * R * q, Zz = z + Math.sqrt(1 - q * q) * R * .7; pf.push([X, Y, rr, Zz]); if (depth) kid(X, Y, rr, Zz, 4, .30, .46, depth - 1); } };
  domes.forEach(([x, y, R], i) => { const z = (r() - .5) * R * .3; pf.push([x, y, R, z]); kid(x, y, R, z, 9, .24, .42, R > 24 ? 1 : 0); kid(x, y, R * .55, z + R * .5, 5, .5, .8, 0); });
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y, R] of pf) { x0 = Math.min(x0, x - R); x1 = Math.max(x1, x + R); y0 = Math.min(y0, y - R); y1 = Math.max(y1, y + R); } const m = 12; x0 -= m; x1 += m; y0 -= m; y1 = Math.min(y1, base + 14) + m;
  const W = Math.ceil((x1 - x0) * res), H = Math.ceil((y1 - y0) * res), n = W * H, Z = new Float32Array(n).fill(-1e3), C = new Float32Array(n);
  for (const [px, py, R, pz] of pf) for (let j = Math.max(0, Math.floor((py - R - y0) * res)); j <= Math.min(H - 1, (py + R - y0) * res); j++) for (let i = Math.max(0, Math.floor((px - R - x0) * res)); i <= Math.min(W - 1, (px + R - x0) * res); i++) { const dx = i / res + x0 - px, dy = j / res + y0 - py, q = dx * dx + dy * dy; if (q < R * R) { const k = j * W + i, z = pz + Math.sqrt(R * R - q); if (z > Z[k]) Z[k] = z; C[k] = 1; } }
  let lo = 0; for (let k = 0; k < n; k++) if (C[k]) lo = Math.min(lo, Z[k]); for (let k = 0; k < n; k++) if (!C[k]) Z[k] = lo;
  const blur = (S, k) => { const t = new Float32Array(n), o = new Float32Array(n), m = 2 * k + 1; for (let j = 0; j < H; j++) { let s = 0; const g = i => S[j * W + Math.max(0, Math.min(W - 1, i))]; for (let d = -k; d <= k; d++) s += g(d); for (let i = 0; i < W; i++) { t[j * W + i] = s / m; s += g(i + k + 1) - g(i - k); } } for (let i = 0; i < W; i++) { let s = 0; const g = j => t[Math.max(0, Math.min(H - 1, j)) * W + i]; for (let d = -k; d <= k; d++) s += g(d); for (let j = 0; j < H; j++) { o[j * W + i] = s / m; s += g(j + k + 1) - g(j - k); } } return o; };
  const big = Math.max(...domes.map(d => d[2])) * res, k1 = Math.max(1, Math.round(big * .035)), k2 = Math.max(2, Math.round(big * .16)), sk = Math.max(1, Math.round((1 + big * .018) * soft));
  const Z1 = blur(blur(Z, k1), k1), Z2 = blur(blur(Z, k2), k2), C1 = blur(blur(C, sk), sk), d = new Uint8Array(n * 4), sh = [160, 190, 231], li = [255, 253, 249];
  const top = Math.min(...domes.map(d => d[1] - d[2])), bot = belly ?? Math.min(base, Math.max(...domes.map(d => d[1] + d[2] * .7)));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, g = (S, a) => { const gx = (S[j * W + Math.min(W - 1, i + a)] - S[j * W + Math.max(0, i - a)]) * res / (2 * a), gy = (S[Math.max(0, j - a) * W + i] - S[Math.min(H - 1, j + a) * W + i]) * res / (2 * a), l = Math.hypot(gx, gy, 1); return (-gx * .40 - gy * .62 + .68) / l; };
    const y = j / res + y0, x = i / res + x0, hr = (bot - y) / (bot - top), w1 = fbm2(x / (big * .16) + seed, y / (big * .16), 4) - .5;
    const lit = g(Z1, k1) * .42 + g(Z2, k2) * .58 - Math.max(0, Z2[k] - Z1[k]) / big * 2.2, t = 1 - shade * (1 - ss(-.05, .84, lit) * (.34 + .66 * ss(-.05, .70, hr + w1 * .35)));
    const al = ss(.18, .78, C1[k] + w1 * .22 * soft) * (base < 1e8 ? ss(base + 12, base - 16, y + w1 * 30) : 1) * (melt ? ss(melt[1], melt[0], y + w1 * 60) : 1) * ss(0, 14, Math.min(i, j, W - 1 - i, H - 1 - j)), o = ((H - 1 - j) * W + i) * 4;
    for (let c = 0; c < 3; c++) d[o + c] = sh[c] + (li[c] - sh[c]) * Math.max(0, Math.min(1, t)); d[o + 3] = al * 255;
  }
  const t = new THREE.DataTexture(d, W, H); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return { t, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}
const domeB = `varying vec3 d; void main(){ float e=asin(clamp(normalize(d).y,-1.,1.))*57.2958; // degrees
  vec3 top=vec3(.16,.535,.99), hi=vec3(.37,.72,.99), mid=vec3(.63,.875,.985), pale=vec3(.85,.945,.985), low=vec3(.56,.79,.95), deep=vec3(.44,.70,.92);
  vec3 c=mix(top,hi,smoothstep(2.,-5.,e)); c=mix(c,mid,smoothstep(-4.,-10.,e)); c=mix(c,pale,smoothstep(-9.,-15.,e)); c=mix(c,low,smoothstep(-15.5,-22.,e)); c=mix(c,deep,smoothstep(-21.,-30.,e));
  gl_FragColor=vec4(pow(c,vec3(2.2)),1.); }`;
const dome = domeFrag => new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: domeFrag }));
// Image B's backdrop, in image pixels: [x, y, w, h, opacity] and [domes, opacity, options]
const HAZE_B = [[120, 470, 720, 260, .50], [430, 540, 620, 240, .35], [800, 400, 620, 190, .42], [1560, 470, 620, 260, .50], [1300, 640, 700, 220, .35], [960, 660, 520, 200, .20], [40, 640, 460, 240, .30], [1050, 740, 420, 170, .40], [1500, 690, 460, 190, .40], [920, 910, 420, 160, .30], [1080, 235, 420, 110, .45], [150, 205, 380, 70, .25], [1600, 150, 320, 70, .30], [640, 250, 520, 90, .20]];
const CLOUDS_B = [ // far banks, soft and pale
    [[[20, 322, 26], [50, 312, 24], [98, 318, 26], [128, 332, 14]], .60, { base: 338 }], [[[180, 262, 15], [165, 270, 11], [196, 270, 11], [153, 275, 8], [209, 275, 8]], .75, { base: 282 }], [[[292, 308, 17], [270, 318, 12], [314, 318, 12]], .60, { base: 328 }],
    [[[300, 432, 38], [262, 452, 30], [340, 445, 34], [318, 480, 44], [270, 500, 40]], .70, { soft: 1.6 }], [[[30, 440, 40], [78, 452, 34], [8, 480, 44], [100, 500, 46], [50, 520, 50], [120, 550, 40]], .72, { soft: 1.6 }],
    [[[735, 405, 26], [775, 398, 20], [700, 425, 22], [760, 430, 26]], .50, { soft: 2 }], [[[1640, 430, 44], [1600, 470, 44], [1665, 480, 50], [1560, 500, 38], [1620, 530, 60], [1520, 530, 34]], .62, { soft: 1.8 }], [[[1420, 510, 36], [1460, 540, 34], [1390, 545, 28], [1430, 560, 36]], .45, { soft: 2 }],
    [[[928, 672, 34], [900, 690, 26], [955, 694, 24], [925, 706, 30]], .55, { soft: 1.8 }], [[[1290, 692, 34], [1255, 708, 24], [1328, 706, 30], [1298, 726, 34]], .55, { soft: 1.8 }], [[[1655, 748, 34], [1625, 765, 24], [1660, 785, 34]], .70, { soft: 1.6 }], [[[945, 860, 30], [915, 880, 26], [980, 885, 30]], .35, { soft: 2.2 }],
    // the ones that carry the composition
    [[[1030, 50, 19], [1012, 63, 13], [1050, 62, 15], [1000, 70, 9], [1064, 70, 9]], .62, { base: 82, soft: 1.5 }], [[[405, 118, 16], [421, 121, 13], [391, 125, 10]], .34, { base: 138, soft: 1.8 }], [[[824, 168, 24], [800, 186, 19], [852, 184, 20], [782, 200, 11], [874, 200, 10], [828, 196, 20]], .90, { base: 214 }],
    [[[1162, 128, 40], [1125, 152, 40], [1196, 148, 34], [1150, 185, 58], [1086, 200, 38], [1052, 226, 28], [1018, 240, 20], [1100, 235, 40], [1200, 200, 36]], .95, {}],
    [[[1604, 58, 34], [1572, 84, 30], [1640, 66, 34], [1668, 90, 38], [1610, 100, 36], [1546, 104, 24], [1524, 112, 18], [1506, 117, 13], [1492, 121, 9], [1650, 125, 30]], .93, { base: 142 }],
    [[[126, 80, 50], [106, 72, 38], [150, 74, 40], [92, 106, 44], [172, 100, 42], [52, 134, 36], [110, 146, 52], [178, 140, 42], [218, 148, 26], [244, 158, 20], [262, 166, 15], [278, 171, 11], [292, 174, 8]], .98, { base: 188 }],
    [[[1655, 850, 34], [1630, 880, 30], [1672, 890, 40]], .70, { soft: 1.6 }], [[[1398, 905, 26], [1370, 925, 22], [1420, 930, 34]], .75, { soft: 1.5 }],
    [[[1500, 838, 46], [1552, 832, 48], [1462, 878, 44], [1530, 890, 84], [1596, 872, 46], [1440, 922, 44], [1622, 915, 44], [1540, 950, 90]], .92, { shade: 1.35, soft: 1.8, belly: 905 }],
];
const hazeTexture = (() => { const W = 256, H = 128, d = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = i / W * 2 - 1, v = j / H * 2 - 1, k = (j * W + i) * 4; d[k] = 236; d[k + 1] = 245; d[k + 2] = 252; d[k + 3] = 255 * ss(1, .1, Math.hypot(u, v) + (fbm2(i / 26, j / 15, 5) - .5) * .9); } const t = new THREE.DataTexture(d, W, H); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; });
// Fills the backdrop scene and returns a function that keeps every cloud facing the camera.
export function buildSky(bg, { calib = B, dome: frag = domeB, haze = HAZE_B, clouds = CLOUDS_B, around = [], white = 1.28, d0 = 380, sorted = true } = {}) {
  const { atDepth, F, eye, forward, upv } = calib, D = dome(frag), all = []; D.position.copy(eye); D.renderOrder = -10; bg.add(D);
  let order = 0; const add = (t, w, h, o, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: o, depthWrite: false, depthTest: false, fog: false, color: new THREE.Color(white, white, white) })); m.scale.set(w, h, 1); m.position.copy(pos); m.up.copy(upv); m.lookAt(pos.clone().sub(forward)); m.renderOrder = sorted ? order++ : 0; bg.add(m); all.push(m); return m; };
  const put = (t, x, y, w, h, o, d) => add(t, w * d / F, h * d / F, o, atDepth(x, y, d));
  const ht = hazeTexture(); haze.forEach(([x, y, w, h, o], i) => put(ht, x, y, w, h, o, d0 - i));
  const tex = clouds.map(([domes, o, opt], i) => { const c = bakeCloud(5 + i * 13, domes, opt); put(c.t, c.x, c.y, c.w, c.h, o, d0 - 30 - i); return c; });
  // the rest of the horizon reuses the same cloud textures: [cloud index, position, world width, opacity]
  around.forEach(([k, pos, w, o]) => { const c = tex[k]; add(c.t, w, w * c.h / c.w, o, pos); });
  return cam => { D.position.copy(cam.position); for (const m of all) m.quaternion.copy(cam.quaternion); };
}
export { bakeCloud };
export function buildEnv(renderer, studio = false) {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d); vec3 c=mix(vec3(.75,.88,1.0),vec3(.16,.42,.95),smoothstep(0.,.8,n.y)); c=mix(c,vec3(.30,.34,.18),smoothstep(.02,-.25,n.y));
    float s=max(dot(n,normalize(vec3(.50,.95,.62))),0.); c+=vec3(1.,.86,.62)*(pow(s,40.)*7.+pow(s,5.)*.7); c+=vec3(1.)*smoothstep(.55,.8,sin(n.x*7.+n.z*4.)*sin(n.y*9.+1.))*.7*step(0.,n.y); ${studio ? `c=mix(vec3(.10,.13,.20),vec3(.62,.80,1.05),smoothstep(-.1,.75,n.y)); c+=vec3(1.7,1.6,1.45)*smoothstep(.06,.0,abs(n.y-.30-.10*sin(n.x*3.))); c+=vec3(3.2,2.9,2.4)*smoothstep(.90,.97,dot(n,normalize(vec3(.35,.8,.75)))); c+=vec3(1.3,1.2,1.1)*smoothstep(.93,.99,dot(n,normalize(vec3(-.75,.25,.5))));` : ''} gl_FragColor=vec4(c,1.);}` })));
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03, .1, 100).texture; p.dispose(); return t;
}
