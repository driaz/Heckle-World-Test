import * as THREE from 'three';
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (x, y = 0, z = 0) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647 ^ 0x5bd1e995)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
export function n3(x, y, z) { // value noise 0..1
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sm(x - i), v = sm(y - j), w = sm(z - k);
  const c = (a, b, d) => hash(i + a, j + b, k + d);
  return mix(mix(mix(c(0,0,0), c(1,0,0), u), mix(c(0,1,0), c(1,1,0), u), v), mix(mix(c(0,0,1), c(1,0,1), u), mix(c(0,1,1), c(1,1,1), u), v), w);
}
export const n2 = (x, y) => n3(x, y, 0.5);
export const fbm2 = (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * n2(x + i * 17.3, y - i * 9.1); t += a; a *= .5; x *= 2.03; y *= 2.03; } return s / t; };
// One tileable RGBA texture drives every surface shader:
// R soft fbm, G crack lines (voronoi F2-F1), B fine grain fbm, A painterly dabs (warped cell values)
export function noiseTexture(N = 512) {
  const d = new Uint8Array(N * N * 4), pm = (a, p) => ((a % p) + p) % p;
  const vn = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j), c = (a, b) => hash(pm(i + a, p), pm(j + b, p), s); return mix(mix(c(0,0), c(1,0), u), mix(c(0,1), c(1,1), u), v); };
  const fb = (x, y, p, o, s) => { let r = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { r += a * vn(x * p, y * p, p, s + i); t += a; a *= .55; p *= 2; } return r / t; };
  const vor = (x, y, p, s) => { x *= p; y *= p; const i = Math.floor(x), j = Math.floor(y); let f1 = 9, f2 = 9, id = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const ci = pm(i + a, p), cj = pm(j + b, p), dx = i + a + hash(ci, cj, s) - x, dy = j + b + hash(ci, cj, s + 1) - y, q = Math.hypot(dx, dy); if (q < f1) { f2 = f1; f1 = q; id = hash(ci, cj, s + 2); } else if (q < f2) f2 = q; } return [f1, f2, id]; };
  const st = v => Math.max(0, Math.min(1, (v - .5) * 1.7 + .5)) * 255;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, k = (y * N + x) * 4;
    const wx = (fb(u, v, 8, 3, 50) - .5) * .09, wy = (fb(u, v, 8, 3, 60) - .5) * .09;
    const [a1, a2] = vor(u + wx, v + wy, 5, 7), c = vor(u + wx * .6, v + wy * .6, 22, 21)[2], c2 = vor(u - wy * .6, v + wx * .6, 34, 31)[2];
    d[k] = st(fb(u, v, 4, 6, 1)); d[k + 1] = Math.min(1, (a2 - a1) * 3.2) * 255;
    d[k + 2] = st(fb(u, v, 28, 4, 11)); d[k + 3] = (c * .6 + c2 * .4) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
