import * as THREE from 'three';
import { n3, n2, fbm2, hash, rng } from './noise.js';
import { col, jitter, lod } from './builder.js';
const inR = (rs, x, z) => rs.some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]);
export const inset = (rs, k) => rs.map(r => [r[0] + k, r[1] - k, r[2] + k, r[3] - k]).filter(r => r[1] - r[0] > .2 && r[3] - r[2] > .2);

// Trace the outline of a union of rects as closed loops, outward normal = (-dz, dx)
export function outline(rs) {
  const u = a => [...new Set(a.map(v => +v.toFixed(4)))].sort((a, b) => a - b), xs = u(rs.flatMap(r => [r[0], r[1]])), zs = u(rs.flatMap(r => [r[2], r[3]]));
  const f = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < zs.length - 1 && inR(rs, (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2);
  const E = new Map(), key = p => p.join(), add = (a, b) => { const k = key(a); (E.get(k) ?? E.set(k, []).get(k)).push(b); };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) if (f(i, j)) {
    const [a, b, c, d] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
    if (!f(i, j + 1)) add([a, d], [b, d]); if (!f(i + 1, j)) add([b, d], [b, c]); if (!f(i, j - 1)) add([b, c], [a, c]); if (!f(i - 1, j)) add([a, c], [a, d]);
  }
  const loops = [];
  while (E.size) {
    const s = E.keys().next().value.split(',').map(Number); let p = s; const L = [];
    do { L.push(p); const k = key(p), o = E.get(k); const q = o.pop(); if (!o.length) E.delete(k); p = q; } while (key(p) !== key(s));
    loops.push(L.filter((p, i) => { const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-6; }));
  }
  return loops;
}
const topH = (x, z) => (fbm2(x * .9, z * .9, 3) - .5) * .10 + (n2(x * 5, z * 5) - .5) * .03;
export let R = .30;

export function grassCap(B, rects, y, { dirt = () => 0, hem = .52, seed = 1, r = .30, blk = .92, cleft = 1 } = {}) { // blk: length of a moss block, cleft: depth of the seams between them
  R = r; const lo = lod.q < .8, HN = lo ? 4 : 7, BV = lo ? 3 : 5, fine = .13 / Math.max(.4, lod.q), step = .045 / lod.q; // coarser sampling when the scene is seen from afar
  const white = new THREE.Color(1, 1, 1);
  // ---- top sheet
  const cuts = a => { const s = [...new Set(a.flatMap(v => [v - R, v, v + R]).map(v => +v.toFixed(4)))].sort((p, q) => p - q), o = []; s.forEach((v, i) => { o.push(v); if (i < s.length - 1) { const n = Math.ceil((s[i + 1] - v) / fine); for (let k = 1; k < n; k++) o.push(v + (s[i + 1] - v) * k / n); } }); return o; };
  const xs = cuts(rects.flatMap(r => [r[0], r[1]])), zs = cuts(rects.flatMap(r => [r[2], r[3]])), id = new Map();
  const er = (x, z) => { const q = R - .002; for (const a of [-q, 0, q]) for (const b of [-q, 0, q]) if (!inR(rects, x + a, z + b)) return false; return true; };
  const vert = (i, j) => { const k = i * 9999 + j; if (id.has(k)) return id.get(k); const x = xs[i], z = zs[j], d = dirt(x, z), e = .05; const h = topH(x, z), n = new THREE.Vector3(topH(x - e, z) - topH(x + e, z), 2 * e, topH(x, z - e) - topH(x, z + e)).normalize(); const v = B.v(x, y + h - .03 * THREE.MathUtils.smoothstep(d, .45, .6), z, n.x, n.y, n.z, white, 1, d, 0); id.set(k, v); return v; };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) if (er((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)) B.quad(vert(i, j), vert(i, j + 1), vert(i + 1, j + 1), vert(i + 1, j));
  // ---- rounded lip and hanging skirt, swept round the outline
  outline(rects).forEach((L, li) => {
    const n = L.length, r = rng(seed * 77 + li), ed = L.map((a, i) => { const b = L[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, l, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; });
    ed.forEach((e, i) => { const q = ed[(i + 1) % n]; e.nn = [-e.d[1], e.d[0]]; e.endCvx = e.d[0] * q.d[1] - e.d[1] * q.d[0] < 0; q.startCvx = e.endCvx; });
    const st = []; let s = 0, seg = 0; const bounds = [];
    const push = (pos, N, ds) => { s += ds; st.push({ pos, N, s, seg }); };
    ed.forEach((e, i) => {
      const { a, b, d, nn, l } = e, S = e.startCvx, T = e.endCvx, len = l - (S ? R : 0) - (T ? R : 0);
      // block seams on this edge
      const m = Math.min(.32, blk * .35), usable = len - 2 * m, k = usable > .3 ? Math.max(1, Math.round(usable / blk)) : 0, cu = []; if (k) for (let q = 0; q <= k; q++) cu.push(m + usable * (q + (q && q < k ? (r() - .5) * .45 : 0)) / k); else if (len > .5) cu.push(len / 2);
      const N = Math.max(2, Math.ceil(len / step)); let ci = 0; const s0 = s;
      let ts = Array.from({ length: N + 1 }, (_, q) => q / N);
      if (lo) { const w = .06; ts = ts.filter(t => !cu.some(c => Math.abs(t * len - c) < w * 1.4) || t === 0 || t === 1); for (const c of cu) for (const o of [-w, -.018, .018, w]) { const t = (c + o) / len; if (t > .001 && t < .999) ts.push(t); } ts.sort((a, b) => a - b); } // keep the block seams crisp
      cu.forEach(c => bounds.push(s0 + c));
      for (let q = 0; q < ts.length; q++) {
        const t = ts[q]; while (ci < cu.length && t * len > cu[ci]) { ci++; seg++; }
        push(o => { const u = o - R, x0 = a[0] + nn[0] * u + d[0] * (S ? R : u), z0 = a[1] + nn[1] * u + d[1] * (S ? R : u), x1 = b[0] + nn[0] * u - d[0] * (T ? R : u), z1 = b[1] + nn[1] * u - d[1] * (T ? R : u); return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]; }, nn, q ? (t - ts[q - 1]) * len : 0);
      }
      if (T) { const q = ed[(i + 1) % n], C = [b[0] - (nn[0] + q.nn[0]) * R, b[1] - (nn[1] + q.nn[1]) * R], K = lo ? 5 : 9; for (let k = 1; k < K; k++) { const w = k / K * Math.PI / 2, N = [nn[0] * Math.cos(w) + q.nn[0] * Math.sin(w), nn[1] * Math.cos(w) + q.nn[1] * Math.sin(w)]; push(o => [C[0] + N[0] * o, C[1] + N[1] * o], N, .5 / K); } s += .5 / K; }
    });
    const total = s, lastSeg = seg, prof = [], RR = Math.min(.12, R * .55), ov = .085;
    prof.push([-.07, -.006, 0], [0, 0, 0], [.08, 0, 0], [R + ov - RR - .02, -.005, .35]);
    for (let k = 1; k <= BV; k++) { const w = k / BV * Math.PI / 2; prof.push([R + ov - RR + Math.sin(w) * RR, -RR + Math.cos(w) * RR, .35 + .65 * k / BV]); }
    const nTop = prof.length, nV = nTop + HN + 1;
    const P = st.map((q) => {
      const sg = q.seg === lastSeg ? 0 : q.seg, h1 = hash(sg, seed, 3), h2 = hash(sg, seed, 9); let dd = 9; for (const b of bounds) dd = Math.min(dd, Math.abs(q.s - b));
      const seam = Math.exp(-((dd / .024) ** 2)), soft = Math.exp(-((dd / .075) ** 2));
      const lw = .24 + .20 * h1, ph = q.s / lw + h2 * 7 + (n2(q.s * 1.7, seed + 5) - .5) * 1.1, lobe = Math.pow(Math.abs(Math.sin(ph * Math.PI)), .32);
      const ln = hash(Math.floor(ph), seed, sg);
      const Lh = hem * (.92 + .22 * h1 + lobe * (.08 + .17 * ln)) - soft * .045;
      const row = [];
      for (let v = 0; v < nV; v++) {
        let o, yy, w; if (v < nTop) [o, yy, w] = prof[v]; else { const t = (v - nTop + 1) / HN; w = 1; if (t <= 1) { yy = -RR - (Lh - RR) * t; o = R + ov - .02 * t - .05 * Math.max(0, t - .7) / .3; } else { yy = -Lh + .03; o = R - .06; } }
        const [bx, bz] = q.pos(o), lump = (n3(bx * 1.9, yy * 1.6, bz * 1.9) - .5) * .06;
        const down = v >= nTop ? (v - nTop + 1) / (HN + 1) : 0;
        o += w * (lump + (h1 - .5) * .09 - (seam * .075 + soft * .022) * cleft + down * down * (lobe - .8) * .085);
        const [x, z] = q.pos(o); yy += w * ((h2 - .5) * .05 * (1 - down) - seam * .05 * cleft * (1 - down)) + (1 - down) * topH(x, z) * (1 - w * .5) - (v < nTop ? (1 - w) * .03 * THREE.MathUtils.smoothstep(dirt(x, z), .45, .6) : 0);
        row.push([x, y + yy, z, v < nTop ? 1 : 1 - down * 1.05, seam * Math.min(1, w * 1.5), w]);
      }
      return row;
    });
    const M = P.length, base = B.count, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < M; i++) for (let v = 0; v < nV; v++) {
      let i0 = (i + M - 1) % M, i1 = (i + 1) % M; const v0 = Math.max(0, v - 1), v1 = Math.min(nV - 1, v + 1);
      const p = P[i][v], A = P[i0][v], C = P[i1][v], D = P[i][v0], E = P[i][v1]; a.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]); b.set(E[0] - D[0], E[1] - D[1], E[2] - D[2]); b.cross(a).normalize(); if (v === 0 || !isFinite(b.x) || b.lengthSq() < .5) b.set(0, 1, 0);
      B.v(p[0], p[1], p[2], b.x, b.y, b.z, white, p[3], v < 5 ? dirt(p[0], p[2]) : 0, p[4]);
    }
    for (let i = 0; i < M; i++) for (let v = 0; v < nV - 1; v++) { const i1 = (i + 1) % M; B.quad(base + i * nV + v, base + i * nV + v + 1, base + i1 * nV + v + 1, base + i1 * nV + v); }
  });
}

// Hand-cut block: rounded box with wobbling faces. aD.x carries edge wear.
const T6 = [[-1, 0], [-1, .3], [-1, 1], [1, -1], [1, -.3], [1, 0]], T4 = [[-1, 0], [-1, 1], [1, -1], [1, 0]];
export function rbox(B, c, s, b, color, { rot = null, m = 0, seed = 0, wob = .02, wear = 1, skip = null, map = null, split = -1 } = {}) { // skip: [axis, sign] of a face nobody sees; map: bends the finished block, p and n in place
  const T = lod.q < .8 ? T4 : T6;
  const h = [s[0] / 2, s[1] / 2, s[2] / 2]; b = Math.min(b, h[0] * .9, h[1] * .9, h[2] * .9);
  const cs = h.map((q, ax) => (ax === split ? [T.slice(0, T.length / 2), [[0, 0]], T.slice(T.length / 2)].flat() : T).map(([sg, k]) => sg * q + k * b)), n = new THREE.Vector3(), p = new THREE.Vector3();
  for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
    if (skip && skip[0] === ax && skip[1] === sg) continue;
    const u = (ax + 1) % 3, v = (ax + 2) % 3, o = B.count, nu = cs[u].length, nseg = cs[v].length;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nseg; j++) {
      const q = [0, 0, 0]; q[ax] = sg * h[ax]; q[u] = cs[u][i]; q[v] = cs[v][j]; const inn = q.map((t, k) => Math.max(-h[k] + b, Math.min(h[k] - b, t)));
      n.set(q[0] - inn[0], q[1] - inn[1], q[2] - inn[2]).normalize(); p.set(inn[0] + n.x * b, inn[1] + n.y * b, inn[2] + n.z * b);
      const e = wear * Math.min(1, (1 - Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z))) * 3.6);
      if (wob) { const X = p.x + c[0] + seed, Y = p.y + c[1], Z = p.z + c[2]; p.x += (n3(X * 1.9, Y * 1.9, Z * 1.9) - .5) * 2 * wob; p.y += (n3(X * 1.9 + 9, Y * 1.9, Z * 1.9) - .5) * 2 * wob; p.z += (n3(X * 1.9, Y * 1.9 + 9, Z * 1.9) - .5) * 2 * wob; }
      if (rot) { p.applyMatrix3(rot); n.applyMatrix3(rot); }
      p.x += c[0]; p.y += c[1]; p.z += c[2]; if (map) map(p, n); B.v(p.x, p.y, p.z, n.x, n.y, n.z, color, e, m, seed);
    }
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nseg - 1; j++) { const a = o + i * nseg + j; sg > 0 ? B.quad(a, a + nseg, a + nseg + 1, a + 1) : B.quad(a, a + 1, a + nseg + 1, a + nseg); }
  }
}
export const BRICKS = [col(164, 112, 58), col(152, 102, 54), col(172, 124, 66), col(146, 96, 52), col(160, 108, 54), col(134, 90, 52), col(168, 126, 76), col(156, 104, 50)];
export const GREYS = [col(180, 166, 144), col(168, 156, 138), col(188, 172, 146), col(160, 146, 128)];
const DARK = col(52, 32, 22);

export function wall(B, rects, y1, y0, { seed = 1, solids = [], pal = BRICKS, ch = .60, bw = 1.2, moss = .5, out = 0, bev = .065 } = {}) {
  const r = rng(seed * 131 + 7), DP = .5, nc = Math.max(1, Math.round((y1 - y0) / ch)); const hs = Array.from({ length: nc }, () => .8 + r() * .4), sum = hs.reduce((a, b) => a + b); let y = y1;
  for (const q of rects) rbox(B, [(q[0] + q[1]) / 2, (y0 + y1) / 2, (q[2] + q[3]) / 2], [q[1] - q[0] - .22, y1 - y0 - .06, q[3] - q[2] - .22], .02, DARK, { wob: 0, wear: 0 });
  // Mixed-size coursing: blocks can rise through the course below, so joints never line up in neat rows.
  const ys = []; { let t = y; for (const q of hs) { const H = q / sum * (y1 - y0); ys.push([t, H]); t -= H; } }
  for (const loop of outline(rects)) loop.forEach((a, i) => {
    const n = loop.length, b = loop[(i + 1) % n], p = loop[(i + n - 1) % n], c = loop[(i + 2) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], nn = [-d[1], d[0]];
    const cv = (d1x, d1z, d2x, d2z) => d1x * d2z - d1z * d2x < 0, sC = cv(a[0] - p[0], a[1] - p[1], d[0], d[1]), eC = cv(d[0], d[1], c[0] - b[0], c[1] - b[1]);
    const taken = ys.map(() => []);
    ys.forEach(([top, H], ci) => {
      const odd = (ci + i) % 2, t0 = sC && odd ? DP * .96 : 0, t1 = l - (eC && !((ci + i + 1) % 2 === 1) ? DP * .96 : 0); // quoins alternate at corners
      const free = []; let f = t0; for (const [u, v] of taken[ci].sort((u, v) => u[0] - v[0])) { if (u - f > .02) free.push([f, u]); f = v; } if (t1 - f > .02) free.push([f, t1]);
      for (const [f0, f1] of free) for (let t = f0; t < f1 - .01;) {
        let w = bw * (.5 + r() * 1.05), h = H; if (f1 - t - w < bw * .42) w = f1 - t;
        const tall = ci < ys.length - 1 && t > DP + .05 && t + w < l - DP - .05 && r() < .34; if (tall) { h += ys[ci + 1][1]; taken[ci + 1].push([t, t + w]); }
        const parts = !tall && bev < .1 && w < bw * 1.2 && H > .42 && r() < .16 ? 2 : 1;
        for (let k = 0; k < parts; k++) {
          const hh = h / parts, yy = top - hh * (k + .5), dep = out + (r() - .5) * .055, m = t + w / 2, cx = a[0] + d[0] * m + nn[0] * (dep - DP / 2), cz = a[1] + d[1] * m + nn[1] * (dep - DP / 2);
          const test = tt => { const X = a[0] + d[0] * tt + nn[0] * .2, Z = a[1] + d[1] * tt + nn[1] * .2; return solids.some(s => yy + hh / 2 < s.top && yy - hh / 2 > s.bottom - .1 && inR(s.rects, X, Z)); };
          if (test(t + .05) && test(m) && test(t + w - .05)) continue;
          const g = .012, alongX = Math.abs(d[0]) > .5, S = [alongX ? w - g : DP, hh - g, alongX ? DP : w - g];
          rbox(B, [cx, yy, cz], S, bev * (.8 + r() * .7), jitter(pal[(r() * pal.length) | 0], r, .055), { skip: lod.q < .8 ? (alongX ? [2, -Math.sign(nn[1])] : [0, -Math.sign(nn[0])]) : null, seed: r() * 40, wob: .026, m: r() < .06 ? moss * Math.max(0, 1 - (y1 - yy) / 1.6) : 0 });
        }
        t += w;
      }
    });
  });
}
