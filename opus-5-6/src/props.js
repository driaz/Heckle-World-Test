import * as THREE from 'three';
import { col, jitter, lod } from './builder.js';
import { rng, hash, n3, fbm2 } from './noise.js';
import { rbox } from './terrain.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), UP = V(0, 1, 0);
const at = (p, rot, s = 1) => M4().compose(p, rot?.isQuaternion ? rot : new THREE.Quaternion().setFromEuler(rot ?? new THREE.Euler()), typeof s === 'number' ? V(s, s, s) : s);

// Indexed surface from a function of (i/nu, j/nv); wraps in u
function sweep(B, nu, nv, fn, closed = true) {
  const o = B.count, pts = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pts.push(fn(i / nu, j / nv));
  const g = (i, j) => pts[(closed ? (i + nu) % nu : Math.max(0, Math.min(nu, i))) * (nv + 1) + Math.max(0, Math.min(nv, j))].p, a = V(), b = V();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = pts[i * (nv + 1) + j]; a.subVectors(g(i + 1, j), g(i - 1, j)); b.subVectors(g(i, j + 1), g(i, j - 1)); b.cross(a).normalize(); if (b.lengthSq() < .5) b.set(0, 1, 0); B.v(q.p.x, q.p.y, q.p.z, b.x, b.y, b.z, q.c, q.e ?? 0, q.m ?? 0, 0); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = o + i * (nv + 1) + j; B.quad(k, k + 1, k + nv + 2, k + nv + 1); }
}
const seg = (n, min = 3) => Math.max(min, Math.round(n * Math.min(1, lod.q))); // segment count at the current detail level
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

export function tree(S, pos, h, seed = 1) {
  const r = rng(seed), { leaf, wood } = S, k = h / 4.6, bark = col(134, 94, 54), bark2 = col(92, 60, 34);
  sweep(wood, seg(72, 20), seg(12, 5), (u, v) => { const a = -u * Math.PI * 2, y = (1 - v) * 1.7, fl = Math.exp(-y * 3.6), gr = Math.pow(Math.abs(Math.sin(a * 3.5 + Math.sin(a * 2 + 1) * .5)), .55), toe = Math.pow(Math.abs(Math.cos(a * 3 + .5)), 1.6), R = (.47 + fl * .34 * (.45 + .75 * toe) - .075 * (1 - gr)) * k; return { p: V(pos.x + Math.cos(a) * R, pos.y + y * k - .03, pos.z + Math.sin(a) * R), c: bark2.clone().lerp(bark, gr), e: gr > .9 ? .25 : 0, m: 1 }; });
  // tier: [hem height, top height, hem radius, top radius, petals]
  const tiers = [[1.40, 2.36, 1.52, .44, 14], [2.28, 3.14, 1.24, .32, 12], [3.06, 3.84, .97, .18, 10], [3.72, 4.72, .69, .0, 8]];
  tiers.forEach(([y0, y1, R0, R1, nl], ti) => {
    const ph = r() * 6, tilt = (r() - .5) * .05, nv = seg(44, 14), nu = nl * seg(16, 6), th = .125 - ti * .012, TAU = Math.PI * 2;
    const base = [col(18, 92, 44), col(22, 100, 43), col(32, 112, 42), col(50, 128, 44)][ti], hiC = [col(50, 134, 48), col(58, 142, 47), col(74, 152, 46), col(98, 166, 50)][ti];
    sweep(leaf, nu, nv, (u, v) => {
      const a = -u * TAU, x = u * nl + ph, id = ((Math.floor(x) % nl) + nl) % nl, f = x - Math.floor(x), h1 = hash(id, ti, seed), lob = Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
      const t = Math.min(1, v / .74), w = Math.max(0, (v - .74) / .26), g = sst(.50, .97, t);
      let R = R1 + (R0 - R1) * Math.pow(t, ti === 3 ? .94 : .92), y = y1 - (y1 - y0) * Math.pow(t, ti === 3 ? 1.18 : 1.30);
      if (ti === 3) R += .075 * sst(0, .035, t) * (1 - t); R += g * (lob * .13 - .10 + (h1 - .5) * .05); y -= g * g * (lob * .22 - .11 + (h1 - .5) * .08) - Math.cos(a) * tilt * R;
      if (w > 0) { const q = Math.min(1, w / .6) * Math.PI; R -= (1 - Math.cos(q)) * th * 1.1; y -= Math.sin(q) * th; if (w > .6) { const z = (w - .6) / .4; R -= z * .34 * R0; y += z * .22; } }
      // small overlapping scale marks: short dark U-strokes with a lit lip below
      let mark = 0, lip = 0; for (const [row, sh] of [[.30, .2], [.56, .7]]) { const X = u * nl * .8 + sh + ph, ci = Math.floor(X), hh = hash(ci, ti * 7 + row * 10, seed + 3); if (hh < .5) continue; const p = (X - ci - .5) * 2.4, qy = (t - row - hh * .10) * 9, D = Math.hypot(p, qy) - .62; if (qy > -.25) { mark = Math.max(mark, 1 - Math.abs(D) / .20); lip = Math.max(lip, 1 - Math.abs(D - .3) / .25); } }
      const groove = g * (1 - sst(0, .42, lob)), c = base.clone().lerp(hiC, clamp(.22 + .30 * lob * g + (h1 - .5) * .35 + .25 * (1 - t) * (ti === 3 ? 1 : 0)));
      return { p: V(pos.x + Math.cos(a) * R * k, pos.y + y * k, pos.z + Math.sin(a) * R * k), c, e: clamp(sst(.62, .74, v) * (1 - sst(.76, .84, v)) * lob * .8 + lip * .5), m: clamp(groove * .8 + Math.max(0, mark) * .75 + sst(.1, .6, w) * .95 + (ti < 3 ? .85 * (1 - sst(.30, .62, t)) : 0)) };
    });
  });
}

// Ball of broad overlapping leaves: a scalloped cap, then rings of leaves tucked under it like shingles.
export function bush(S, pos, R, seed = 1, { flowers = 8, tone = 'deep', view = V(-.5, .30, .81), big = false, rings, fs = 1, all = 0 } = {}) { // all: spread this many flowers over the whole ball instead of one side
  const r = rng(seed * 31), D2 = Math.PI / 180, TAU = Math.PI * 2;
  const [A, C] = { deep: [col(20, 92, 40), col(74, 156, 54)], pale: [col(46, 122, 42), col(142, 188, 72)], olive: [col(44, 108, 32), col(142, 184, 64)], fresh: [col(22, 104, 40), col(88, 176, 62)] }[tone];
  rings ??= big ? [[74, 7, 30, 30], [98, 8, 28, 28], [122, 8, 28, 28], [144, 7, 26, 30]] : [[48, 7, 26, 28], [70, 10, 25, 21], [92, 11, 24, 19], [114, 11, 24, 19], [136, 9, 24, 22]];
  const L = [[0, 0, (big ? 54 : 30) * D2, 0, big ? .04 : .02]]; if (big) L.push([0, 0, 26 * D2, 9, .085, .8]); rings.forEach(([th, n, la, lw], k) => { const o = r() * 6; for (let i = 0; i < n; i++) L.push([(th + (r() - .5) * 8) * D2, o + (i + (r() - .5) * .25) / n * TAU, la * D2 * (.92 + r() * .16), lw * D2 * (.95 + r() * .15), (big ? -.015 : -.022) * (k + 1) + (r() - .5) * .05, r()]); });
  sweep(S.leaf, seg(200, 40), seg(110, 22), (u, v) => {
    const a = -u * TAU, th = v * Math.PI, st = Math.sin(th), d = V(st * Math.cos(a), Math.cos(th), st * Math.sin(a));
    let best = -.16, edge = 0, id = .5, al = 0; L.forEach(([t0, ph, la, lw, b, rnd], i) => { let q, al0; if (!i || lw === 9) { q = th / (la * (i ? 1 : .86 + .17 * Math.sqrt(Math.abs(Math.sin(a * 3.5 + seed))))); al0 = q; } else { let dp = Math.abs(((a - ph) % TAU + TAU * 1.5) % TAU - Math.PI) * Math.max(.35, st); al0 = (th - t0) / la; q = Math.hypot(dp / (lw * (1 - .18 * al0)), al0); } if (q < 1) { const hgt = b + .150 * Math.pow(1 - q * q * q, .55) * (lw === 9 ? .35 : 1) + (i && lw !== 9 ? .10 : .0) * al0; if (hgt > best) { best = hgt; edge = q; id = rnd ?? .6; al = al0; } } });
    const p = d.clone().multiplyScalar(R * (.86 + best)); p.y = Math.max(p.y * .97, -R * .72);
    return { p: p.add(V(pos.x, pos.y + R * .70, pos.z)), c: A.clone().lerp(C, clamp(.12 + .55 * (d.y * .5 + .5) + (id - .5) * .35 + .16 * al)), e: sst(.70, .86, edge) * (1 - sst(.88, .97, edge)) * .8, m: clamp(sst(.88, 1, edge) * .85 + (edge === 0 && best < -.1 ? 1 : 0) + .45 * (1 - sst(-.9, -.1, al))) };
  });
  for (let i = 0; i < all; i++) { const y = .92 - 1.25 * (i + .5) / all, a = i * 2.39996 + seed, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q); blossom(S, d.clone().multiplyScalar(R * 1.0).add(V(pos.x, pos.y + R * .70, pos.z)), d, (.075 + r() * .035) * fs, YEL, col(236, 150, 30), r); }
  if (all) return;
  const sd = V(-view.z, 0, view.x).normalize(), up = V().crossVectors(sd, view).normalize(); if (up.y < 0) up.negate();
  for (let i = 0; i < flowers; i++) { const q = Math.sqrt((i + .6) / flowers) * .92, f = i * 2.39996 + seed, d = view.clone().normalize().multiplyScalar(Math.sqrt(1 - q * q * .8)).addScaledVector(sd, Math.cos(f) * q).addScaledVector(up, Math.sin(f) * q * .8).normalize(); blossom(S, d.clone().multiplyScalar(R * 1.0).add(V(pos.x, pos.y + R * .70, pos.z)), d, (.068 + r() * .034) * fs, YEL, col(222, 120, 20), r); }
}
export const WHITE = col(236, 226, 208), YEL = col(255, 218, 62), BLUE = col(84, 178, 240), PINK = col(250, 160, 140), ORNG = col(250, 150, 90), TEAL = col(60, 190, 190);
const mkPetal = (a, b) => { const g = new THREE.SphereGeometry(1, a, b); g.scale(.31, .11, .46); g.translate(0, .02, .52); return g; }, petalHi = mkPetal(8, 6), petalLo = mkPetal(5, 3), ballG = new THREE.SphereGeometry(1, 10, 8), ballLo = new THREE.SphereGeometry(1, 6, 4);
export function blossom(S, p, nrm, s, c, cc, r) { s *= .86;
  const Q = new THREE.Quaternion().setFromUnitVectors(UP, nrm), a0 = r() * 6;
  for (let i = 0; i < 5; i++) S.petal.geom(lod.q < .8 ? petalLo : petalHi, at(p, Q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, a0 + i * 1.2566, 0, 'YXZ'))), s), jitter(c, r, .05));
  S.petal.geom(lod.q < .8 ? ballLo : ballG, at(p.clone().addScaledVector(nrm, s * .10), Q, V(s * .27, s * .20, s * .27)), cc);
}
// curved, folded blade
export function blade(B, p, dir, h, lean, w, c, seg = 5, fold = .35) {
  if (lod.q < .8) seg = Math.max(2, Math.round(seg * .55));
  const side = V(-dir.z, 0, dir.x), o = B.count; let q = p.clone(), ang = lean > 1 ? .10 + (lean - 1) * .55 : .12;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, ww = w * Math.pow(Math.sin(Math.PI * Math.min(1, .22 + t * .78)), .8) * (i === seg ? 0 : 1), n = V(dir.x * -.35, .9, dir.z * -.35).addScaledVector(dir, t * .9).normalize();
    const L = q.clone().addScaledVector(side, ww), Rr = q.clone().addScaledVector(side, -ww); L.y += ww * fold; Rr.y += ww * fold; const e = .25 + .75 * t;
    B.v(L.x, L.y, L.z, n.x + side.x * -.35, n.y, n.z + side.z * -.35, c, e * 1.05); B.v(q.x, q.y, q.z, n.x, n.y, n.z, c, e * .78); B.v(Rr.x, Rr.y, Rr.z, n.x + side.x * .35, n.y, n.z + side.z * .35, c, e * 1.05);
    const a = ang + lean * t * t; q = q.clone().addScaledVector(dir, Math.sin(a) * h / seg).addScaledVector(UP, Math.cos(a) * h / seg);
  }
  for (let i = 0; i < seg; i++) { const k = o + i * 3; B.quad(k, k + 1, k + 4, k + 3); B.quad(k + 1, k + 2, k + 5, k + 4); }
}
const G1 = col(76, 142, 26), G2 = col(150, 186, 40), G3 = col(48, 128, 40);
export function plant(S, p, h, seed, { n = 11, w = .085, c1 = G1, c2 = G2, lean = 1.5 } = {}) {
  const r = rng(seed); n = Math.round(n * 1.5); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * .5, k = i / n, d = V(Math.cos(a), 0, Math.sin(a)); blade(S.blade, p.clone().addScaledVector(d, .05 * k), d, h * (1.22 - .50 * k + r() * .22), lean * (.32 + k * .80), Math.min(w, .10) * .92 * h * (1 + r() * .4), c1.clone().lerp(c2, r()), 7); }
}
export function tuft(S, p, h, r, c1 = G1, c2 = G2, n = 5) { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = V(Math.cos(a), 0, Math.sin(a)); blade(S.blade, p.clone().addScaledVector(d, r() * .05), d, h * (.6 + r() * .6), .5 + r() * 1.2, h * (.07 + r() * .05), c1.clone().lerp(c2, r()), 3); } }
export function flower(S, p, h, s, c, seed, cc = YEL) {
  const r = rng(seed), a = r() * 6.28, d = V(Math.cos(a), 0, Math.sin(a)); blade(S.blade, p, d, h, .35, .016, G1, 4, 0);
  const top = p.clone().addScaledVector(UP, h * .97).addScaledVector(d, h * .22), n = V(-.42 + (r() - .5) * .5, .9, .52 + (r() - .5) * .5).normalize(); blossom(S, top, n, s, c, cc === c ? ORNG : cc, r);
  for (let i = 0; i < 3; i++) { const b = r() * 6.28; blade(S.blade, p, V(Math.cos(b), 0, Math.sin(b)), h * (.45 + r() * .3), 1.3, .035, G1.clone().lerp(G2, r() * .6), 4); }
}
const mkLeaf = N => { const p = [0, .07, 0], ix = []; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, c = Math.cos(a), s = Math.sin(a), rad = .5 * (1 - .25 * Math.max(0, c) ** 8) * (1 + .75 * Math.max(0, -c) ** 7) * (.86 + .14 * Math.abs(s)); p.push(s * rad * .95, -.05 * Math.abs(s) * 2 - .02, c * rad * 1.1); ix.push(0, 1 + i, 1 + (i + 1) % N); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }, leafG = mkLeaf(20), leafLo = mkLeaf(9);
export function leaf(S, p, n, s, c, spin) { const Q = new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin)); S.vine.geom(lod.q < .8 ? leafLo : leafG, at(p, Q, s), c, { e: .2 }); }
// vine hanging down a wall with normal n
export function vine(S, p, n, len, seed, { dens = 9, s = .20, sway = .25 } = {}) {
  const r = rng(seed * 17), side = V(-n.z, 0, n.x), pts = [], ph = r() * 6; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(p.clone().addScaledVector(UP, -len * t).addScaledVector(side, Math.sin(ph + t * 4) * sway * t).addScaledVector(n, .10 + .03 * Math.sin(t * 9))); }
  const cv = new THREE.CatmullRomCurve3(pts); S.vine.geom(new THREE.TubeGeometry(cv, seg(24, 8), .014, lod.q < .8 ? 3 : 5), M4(), col(86, 104, 30));
  const N = Math.round(len * dens * 1.05); for (let i = 0; i < N; i++) { const t = (i + .4) / N, q = cv.getPoint(t).addScaledVector(side, (i % 2 ? 1 : -1) * (.04 + r() * .17)).addScaledVector(n, .03 + r() * .08); const nn = n.clone().addScaledVector(UP, .35 + r() * .5).addScaledVector(side, (r() - .5) * .9).normalize(); leaf(S, q, nn, s * 1.28 * (.7 + r() * .6) * (1 - .3 * t), col(48, 112, 22).lerp(col(140, 176, 36), r() ** 2.4), Math.PI + (r() - .5) * 1.6); }
}

export function fence(S, posts, { rail = [], ph = 1.12, pw = .36, lo = .45, hi = .45 } = {}) {
  const w1 = col(184, 130, 70), w2 = col(174, 120, 62), r = rng(posts[0].x * 100 | 0), axisX = Math.abs(posts.at(-1).x - posts[0].x) > Math.abs(posts.at(-1).z - posts[0].z), n = axisX ? V(0, 0, 1) : V(-1, 0, 0);
  posts.forEach(p => {
    const c = jitter(w1, r, .05); rbox(S.wood, [p.x, p.y + ph / 2 - .05, p.z], [pw, ph + .1, pw], .045, c, { m: 1, seed: r() * 9, wob: .012 });
    // low pyramid cap
    const g = new THREE.ConeGeometry(pw * .665, .13, 4, 1).toNonIndexed(); g.computeVertexNormals(); g.rotateY(Math.PI / 4); S.wood.geom(g, at(V(p.x, p.y + ph + .055, p.z)), c.clone().multiplyScalar(1.25), { m: 0, e: .3 });
    const b = new THREE.SphereGeometry(.05, seg(10, 5), seg(8, 4)); S.metal.geom(b, at(V(p.x, p.y + ph * .56, p.z).addScaledVector(n, pw / 2 + .005)), col(120, 108, 100));
  });
  const a = posts[0], b = posts.at(-1), L = axisX ? b.x - a.x : b.z - a.z, sg = Math.sign(L), y = (a.y + b.y) / 2 + ph * .56, len = Math.abs(L) + lo + hi, mid = (axisX ? a.x : a.z) + sg * (Math.abs(L) + hi - lo) / 2;
  rbox(S.wood, axisX ? [mid, y, a.z + .03] : [a.x - .03, y, mid], axisX ? [len, .22, .20] : [.20, .22, len], .035, w2, { m: axisX ? 0 : 2, seed: 3, wob: .02 });
}

export function coin(S, p, R, yaw) {
  // crisp thick rim: tight bevels, flat outer band, recessed face; light bands are painted round the metal
  const half = [[0, .085], [.70, .085], [.725, .095], [.745, .165], [.76, .175], [.935, .175], [.96, .165], [.985, .135], [1, .11]], pr = [...half, ...half.map(q => [q[0], -q[1]]).reverse()].reverse().map(q => new THREE.Vector2(q[0], q[1]));
  const g = new THREE.LatheGeometry(pr, seg(72, 26)); g.rotateX(Math.PI / 2); const m = at(p, new THREE.Euler(0, yaw, 0), R), G = col(255, 204, 28), HI = col(255, 240, 120), LO = col(232, 140, 6), D = col(248, 170, 10);
  S.gold.geom(g, m, G, { colorFn: v => { const q = Math.hypot(v.x, v.y), a = Math.atan2(v.y, v.x), z = Math.abs(v.z), band = Math.pow(.5 + .5 * Math.cos(a * 2 - 1.4), 6), rib = Math.pow(.5 + .5 * Math.cos(a * 5 + 1), 4);
    return q < .73 ? D : q < .75 ? LO : z < .14 ? LO.clone().lerp(G, .35).lerp(HI, rib * .75) : G.clone().lerp(HI, band * .85 + (z > .16 && q > .93 ? .25 : 0)); } });
  for (const f of [1, -1]) { // bold raised question mark
    const c = new THREE.CatmullRomCurve3([[-.25, .22], [-.20, .39], [0, .47], [.22, .37], [.24, .17], [.08, .02], [0, -.10], [0, -.20]].map(q => V(q[0] * f, q[1], .095 * f)));
    S.gold.geom(new THREE.TubeGeometry(c, seg(30, 10), .095, seg(8, 5)), m, col(255, 222, 60)); S.gold.geom(new THREE.SphereGeometry(.115, seg(12, 6), seg(10, 5)), m.clone().multiply(M4().makeTranslation(0, -.42, .095 * f)), col(255, 222, 60));
  }
}
export { sweep, at, ballG };
export function star(Ro, Ri, d, b) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? Ri : Ro; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 }); }

export function launcher(S, p, yaw) {
  const L = (pts, n = 96) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg(n, 24)), m = at(p), dark = col(34, 38, 50);
  // polished blue-steel flange, bluer at the back left, silver at the front right
  const steel = v => { const q = Math.hypot(v.x, v.z) || 1, f = clamp((v.x * .30 + v.z * .95) / q * .5 + .5); return col(62, 100, 138).lerp(col(206, 206, 204), sst(.45, .98, f)).multiplyScalar(v.y < .08 ? 1.2 : 1); };
  S.metal.geom(L([[1.18, -.05], [1.21, .02], [1.21, .10], [1.18, .145], [1.13, .16], [.93, .16], [.89, .15], [.86, .11]]), m, dark, { colorFn: steel });
  S.metal.geom(L([[.86, .115], [.84, .075], [.78, .065], [0, .065]]), m, col(20, 24, 34));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .2; S.metal.geom(ballG, at(V(p.x + Math.cos(a) * 1.03, p.y + .165, p.z + Math.sin(a) * 1.03), null, V(.042, .03, .042)), i % 2 ? col(230, 200, 150) : col(40, 44, 58)); }
  S.metal.geom(L([[.38, 0], [.38, .8]], 40), m, col(40, 46, 62)); S.metal.geom(L([[.62, -.02], [.62, .12], [.57, .16], [.38, .17]], 48), m, col(96, 100, 112));
  const N = 3.0, pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * N * 6.2832 - .907; pts.push(V(Math.cos(a) * .54, .16 + t * .54, Math.sin(a) * .54)); } S.metal.geom(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg(260, 90), .052, seg(12, 6)), m, col(150, 158, 172));
  // crisp red disc: flat face, raised rim, sharp groove, orange-red side
  const y = .74, red = col(196, 28, 24), side = col(172, 32, 18);
  S.paint.geom(L([[0, y], [.94, y], [1.0, y + .025], [1.03, y + .07], [1.035, y + .12], [1.035, y + .30], [1.025, y + .345], [.99, y + .375], [.95, y + .385], [.83, y + .385], [.815, y + .355], [.785, y + .355], [.77, y + .385], [0, y + .392]], 128), m, red, { edgeFn: v => { const q = Math.hypot(v.x, v.z); return q > .94 && q < 1.03 && v.y > y + .33 ? 1 : 0; }, colorFn: v => { const q = Math.hypot(v.x, v.z); return q > .78 && q < .82 && v.y > y + .3 ? col(120, 10, 14) : q > 1.0 ? side : red; } });
  const g = star(.62, .285, .02, .022); g.rotateX(-Math.PI / 2); S.paint.geom(g, at(V(p.x, p.y + y + .388, p.z), new THREE.Euler(0, yaw, 0)), col(255, 250, 240));
}
export function qblock(S, p, s, seed, c = col(238, 142, 22)) {
  rbox(S.paint, [p.x, p.y, p.z], [s, s, s], .085, c, { wob: .004, seed });
  for (const [n, u, v] of [[V(-1, 0, 0), V(0, 0, 1), UP], [V(0, 0, 1), V(1, 0, 0), UP], [V(1, 0, 0), V(0, 0, 1), UP], [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1)]]) for (const a of [-1, 1]) for (const b of [-1, 1]) {
    if (n.y) continue; const q = p.clone().addScaledVector(n, s / 2).addScaledVector(u, a * s * .345).addScaledVector(v, b * s * .345), Q = new THREE.Quaternion().setFromUnitVectors(UP, n);
    S.paint.geom(new THREE.CylinderGeometry(.062, .062, .012, 14), at(q, Q), col(96, 48, 10)); S.metal.geom(ballG, at(q, Q, V(.042, .026, .042)), col(150, 104, 60));
  }
}
export function flag(S, p, h, dir, { base = true, k = 1, bs = 1, both = false } = {}) { // k scales the cloth, both: a second layer facing the other way, for views from behind
  if (base) rbox(S.paint, [p.x, p.y + .20 * bs, p.z], [1.05 * bs, .46 * bs, 1.05 * bs], .06, col(236, 232, 224), { wob: .008 }); const top = p.y + h, y0b = base ? .4 * bs : 0;
  S.paint.geom(new THREE.CylinderGeometry(.085, .115, h - y0b, 20), at(V(p.x, p.y + y0b + (h - y0b) / 2, p.z)), col(244, 242, 238)); for (const y of [y0b + .15, h * .56]) S.paint.geom(new THREE.CylinderGeometry(.125, .125, .05, 20), at(V(p.x, p.y + y, p.z)), col(210, 204, 196));
  S.gold.geom(ballG, at(V(p.x, top + .14, p.z), null, .21), col(255, 186, 30));
  const n = V(-dir.z, 0, dir.x), NU = 26, NV = 14, y1 = top - .10, y0 = top - .10 - 1.32 * k, P = (i, j) => { const u = i / NU, v = j / NV, a = lerp(y1, lerp(y1, y0, .52), u), b = lerp(y0, lerp(y1, y0, .56), u); return V(p.x, lerp(a, b, v), p.z).addScaledVector(dir, .08 + u * 1.75 * k).addScaledVector(n, Math.sin(u * 5.2 + v * .9) * .13 * u); };
  for (const sg of both ? [1, -1] : [1]) { const o = S.cloth.count;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const q = P(i, j), a = P(i + 1, j).sub(P(i - 1, j)), b = P(i, j + 1).sub(P(i, j - 1)), m = b.cross(a).normalize().multiplyScalar(sg); if (both) q.addScaledVector(m, .012); S.cloth.v(q.x, q.y, q.z, m.x, m.y, m.z, col(150, 18, 24).lerp(col(236, 56, 48), sst(-.9, .9, Math.cos(i / NU * 6.6 + j / NV * 1.2 + .5)))); }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const k = o + i * (NV + 1) + j; sg < 0 || !both ? S.cloth.quad(k, k + NV + 1, k + NV + 2, k + 1) : S.cloth.quad(k, k + 1, k + NV + 2, k + NV + 1); } }
}
// plank ramp rising along +X from a to b, width along Z
export function ramp(S, x0, y0, x1, y1, z0, z1) {
  const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), E = new THREE.Matrix4().makeRotationZ(a), rot = new THREE.Matrix3().setFromMatrix4(E), W = z1 - z0, zc = (z0 + z1) / 2, r = rng(5), N = Math.max(5, Math.round(L / .654)), cs = V(Math.cos(a), Math.sin(a), 0), up = V(-Math.sin(a), Math.cos(a), 0);
  const pt = (s, u, z) => { const q = V(x0, y0, 0).addScaledVector(cs, s).addScaledVector(up, u); return [q.x, q.y, z]; }, sd = [col(224, 156, 84), col(208, 140, 72), col(228, 164, 92)], wd = [col(228, 160, 90), col(216, 146, 78), col(234, 168, 96)], dk = [col(168, 116, 68), col(152, 104, 60)], GR = 3 + a;
  rbox(S.wood, pt(L / 2, -.38, zc), [L - .1, .56, W - .12], .02, col(60, 38, 24), { rot, wob: 0, wear: 0 });
  for (let i = 0; i < N; i++) {
    const l = L / N, s = (i + .5) * l, g = .022, B = W * .17;
    rbox(S.wood, pt(s, -.10, zc), [l - g, .24, W - 2 * B - g], .03, jitter(wd[i % 3], r, .06), { rot, m: 2, seed: r() * 9, wob: .006 });
    for (const sg of [-1, 1]) for (const h of [-.25, .25]) { const e = zc + sg * (W / 2 - B / 2); rbox(S.wood, pt(s + h * l, -.085, e), [l / 2 - g, .25, B - g], .020, jitter(dk[(i + (h > 0)) % 2], r, .08), { rot, m: GR, seed: r() * 9, wob: .004 });
      S.wood.geom(new THREE.CylinderGeometry(.030, .030, .01, 10), at(V(...pt(s + h * l, .043, e)), new THREE.Euler(0, 0, a)), col(58, 34, 18), { m: GR }); }
    // side: one course of thick flat blocks, joints staggered against the planks
    for (const sg of [-1, 1]) rbox(S.wood, pt(Math.min(L - l * .27, s + l * .5), -.36, zc + sg * (W / 2 - .02)), [(i === N - 1 ? l * .5 : l) - g, .74, .12], .026, jitter(sd[i % 3], r, .07), { rot, m: GR, seed: r() * 9, wob: .006 });
    // painted arrow
    const sh = new THREE.Shape(); [[0, .27], [.43, -.05], [.20, -.03], [.24, -.26], [-.24, -.26], [-.20, -.03], [-.43, -.05]].forEach((q, k) => sh[k ? 'lineTo' : 'moveTo'](q[0], q[1])); sh.closePath(); const G = new THREE.ShapeGeometry(sh); G.scale(1, Math.min(1, l / .60), 1); const bas = new THREE.Matrix4().makeBasis(V(0, 0, 1), cs, up); const q = pt(s, .029, zc); S.decal.geom(G, bas.setPosition(q[0], q[1], q[2]), col(250, 232, 204));
  }
}
// Plank bridge hanging between two points on top of their islands: sagging boards, posts at both ends, rope on the sides asked for.
export function bridge(S, a, b, w, { sag = .35, sides = [1, -1], posts = [1, 1], ph = .85 } = {}) {
  const d = b.clone().sub(a), len = Math.hypot(d.x, d.z), dir = V(d.x / len, 0, d.z / len), side = V(-dir.z, 0, dir.x), r = rng((a.x * 31 + a.z * 7) | 0), wood = [col(178, 122, 68), col(158, 104, 58), col(190, 136, 80)], rope = col(206, 164, 96);
  const at3 = t => a.clone().lerp(b, t).add(V(0, .07 - sag * 4 * t * (1 - t), 0)), N = Math.max(5, Math.round(len / .34)), ax = Math.abs(dir.x) > .5;
  for (let i = 0; i < N; i++) { const t = (i + .5) / N, p = at3(t), g = at3(t + .01).sub(at3(t - .01)), an = Math.atan2(g.y, Math.hypot(g.x, g.z)), yaw = Math.atan2(-dir.z, dir.x);
    rbox(S.wood, [p.x, p.y, p.z], [len / N - .035, .12, w * (.96 + r() * .08)], .03, jitter(wood[(r() * 3) | 0], r, .08), { rot: new THREE.Matrix3().setFromMatrix4(M4().makeRotationY(yaw + (r() - .5) * .05).multiply(M4().makeRotationZ(an))), m: ax ? 2 : 0, seed: r() * 9, wob: .012 }); }
  for (const sg of [1, -1]) { const beam = new THREE.CatmullRomCurve3([0, .2, .4, .6, .8, 1].map(t => at3(t).addScaledVector(side, sg * w * .36).add(V(0, -.11, 0)))); S.wood.geom(new THREE.TubeGeometry(beam, 12, .05, 5), M4(), col(128, 80, 44), { m: ax ? 0 : 2 }); }
  for (const e of [0, 1]) if (posts[e]) for (const sg of [1, -1]) { const p = (e ? b : a).clone().addScaledVector(side, sg * (w / 2 + .08)); rbox(S.wood, [p.x, p.y + ph / 2 - .06, p.z], [.25, ph + .12, .25], .04, jitter(col(184, 130, 70), r, .06), { m: 1, seed: r() * 9, wob: .012 }); const g = new THREE.ConeGeometry(.175, .09, 4, 1).toNonIndexed(); g.computeVertexNormals(); g.rotateY(Math.PI / 4); S.wood.geom(g, at(V(p.x, p.y + ph + .045, p.z)), col(226, 164, 92), { m: 0, e: .3 }); }
  for (const sg of sides) { const top = t => at3(t).addScaledVector(side, sg * (w / 2 + .08)).add(V(0, (ph - .16) * (1 - .62 * 4 * t * (1 - t) * .55), 0)), cv = new THREE.CatmullRomCurve3([0, .15, .3, .5, .7, .85, 1].map(top)); S.wood.geom(new THREE.TubeGeometry(cv, 18, .03, 5), M4(), rope, { m: ax ? 0 : 2 });
    const n = Math.max(2, Math.round(len / 1.1)); for (let i = 1; i <= n; i++) { const t = i / (n + 1), q = top(t), f = at3(t).addScaledVector(side, sg * (w / 2 - .02)); S.wood.geom(new THREE.CylinderGeometry(.022, .022, q.y - f.y, 5), at(q.clone().lerp(f, .5)), rope, { m: 1 }); } }
}
export function pebble(S, p, s, seed, c) { const r = rng(seed); rbox(S.stone, [p.x, p.y + s * .05, p.z], [s, s * .45, s * (.6 + r() * .3)], s * .16, c, { rot: new THREE.Matrix3().setFromMatrix4(M4().makeRotationY(r() * 3)), seed, wob: s * .10 }); }

// distant island: mossy mound on a tapering lump of rock, crowned with round foliage
export function farIsland(S, p, w, uh, crown, seed, rock) {
  const f = (x, y, z) => n3(x * 1.7 + seed * 3.1, y * 1.7, z * 1.7), ROCK = col(118, 104, 92), ROCK2 = col(158, 138, 112), G = col(92, 142, 58), G2 = col(150, 184, 74);
  sweep(S.stone, 40, 22, (u, v) => { const a = -u * 6.2832, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(s)) ** .55, y = -v * uh, R = w * .92 * sq * Math.pow(1 - v, .62) * (.80 + .42 * f(c * 2, v * 3.2, s * 2)) * (v < .04 ? .9 : 1); return { p: V(p.x + c * R, p.y + y, p.z + s * R), c: ROCK.clone().lerp(ROCK2, f(c * 3, v * 5, s * 3)) }; });
  sweep(S.grass, 48, 12, (u, v) => { const a = -u * 6.2832, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(s)) ** .5, t = Math.min(1, v / .6), d = Math.max(0, v - .6) / .4, R = w * sq * (t + .05 * Math.sin(d * 3.14)); return { p: V(p.x + c * R, p.y + w * .12 * (1 - t * t) - d * uh * (.12 + .16 * f(c * 4, 0, s * 4)), p.z + s * R), c: new THREE.Color(1, 1, 1), e: 1 }; });
  crown.forEach(([dx, up, r], i) => { const q = V(p.x, p.y, p.z).addScaledVector(V(.788, 0, .616), dx * w); if (up > .4) S.wood.geom(new THREE.CylinderGeometry(w * .06, w * .09, w * up, 8), at(V(q.x, p.y + w * up / 2, q.z)), col(120, 86, 54));
    sweep(S.leaf, 28, 16, (u, v) => { const a = -u * 6.2832, th = v * Math.PI, d = V(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)), R = r * w * (.82 + .40 * n3(d.x * 2.4 + i * 7 + seed, d.y * 2.4, d.z * 2.4)); return { p: V(q.x + d.x * R, p.y + w * up + d.y * R * .82, q.z + d.z * R), c: G.clone().lerp(G2, clamp(d.y * .6 + .4)) }; }); });
  if (rock) sweep(S.stone, 28, 16, (u, v) => { const a = -u * 6.2832, th = v * Math.PI, d = V(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)), R = w * .52 * (.8 + .4 * f(d.x * 1.4, d.y * 1.4, d.z * 1.4)); return { p: V(p.x + .788 * w * .62 + d.x * R, p.y + w * .18 + d.y * R * 1.25, p.z + .616 * w * .62 + d.z * R), c: ROCK2 }; });
}
