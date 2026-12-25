import * as THREE from 'three';
import { Builder, col, jitter } from './builder.js';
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
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

export function tree(S, pos, h, seed = 1) {
  const r = rng(seed), { leaf, wood } = S, k = h / 4.6;
  const bark = col(112, 74, 42);
  sweep(wood, 48, 10, (u, v) => { const a = -u * Math.PI * 2, y = (1 - v) * 1.7, fl = Math.exp(-y * 3.2), ridge = Math.pow(Math.abs(Math.sin(a * 4 + Math.sin(a * 2) * .6)), .6), R = (.36 + fl * .34 * (.72 + .45 * Math.pow(Math.abs(Math.cos(a * 2.5 + .4)), 2)) - .085 * (1 - ridge)) * k; return { p: V(pos.x + Math.cos(a) * R, pos.y + y * k - .03, pos.z + Math.sin(a) * R), c: bark, e: ridge > .8 ? .3 : 0, m: 1 }; });
  // tier: [hem height, top height, hem radius, top radius, lobes]
  const tiers = [[1.36, 3.0, 1.47, .30, 13], [2.40, 3.5, 1.21, .28, 12], [3.18, 4.1, .95, .18, 10], [3.80, 4.72, .64, .03, 9]];
  tiers.forEach(([y0, y1, R0, R1, nl], ti) => {
    const ph = r() * 6, tilt = (r() - .5) * .05, nv = 34, nu = nl * 14;
    const base = [col(18, 92, 44), col(24, 104, 42), col(34, 118, 42), col(56, 138, 42)][ti], hiC = [col(48, 138, 54), col(56, 148, 52), col(74, 160, 50), col(118, 180, 52)][ti];
    sweep(leaf, nu, nv, (u, v) => {
      const a = -u * Math.PI * 2, x = u * nl + ph, id = Math.floor(x) % nl, f = x - Math.floor(x), lob = Math.pow(Math.sin(f * Math.PI), .55), h1 = hash(id, ti, seed);
      const t = clamp(v / .80), under = sst(.80, 1, v), g = sst(.38, 1, t);
      let R = lerp(R1, R0, Math.pow(t, ti === 3 ? .92 : .96)) + Math.sin(t * Math.PI) * .02, y = lerp(y1, y0, Math.pow(t, 1.06));
      // overlapping inner shingle row: a small step with its own offset lobes
      const x2 = u * (nl - 1) + ph * 2.3, f2 = x2 - Math.floor(x2), l2 = Math.sin(f2 * Math.PI), row = .60 + .10 * Math.pow(l2, .6) + .05 * hash(Math.floor(x2), 9, seed); const stp = (hash(Math.floor(x2), ti, seed + 5) > .48 ? 1 : 0) * .036 * sst(row - .16, row - .01, t) * (1 - sst(row - .008, row + .014, t));
      R += g * (lob * .15 - .08) + stp + g * (h1 - .5) * .04 + Math.sin(sst(.45, 1, t) * Math.PI) * (ti === 3 ? .01 : .035) - Math.pow(sst(.78, 1, t), 2) * .065; y += -g * g * (lob * .25 - .09) - g * (h1 - .5) * .09 + Math.cos(a) * tilt * R;
      if (t > .9) y -= .02 * sst(.9, 1, t);
      if (under > 0) { const w = under * Math.PI * .5; R -= (1 - Math.cos(w * 1.0)) * .30 + Math.sin(w * 2) * -.015; y += -Math.sin(Math.min(1, under * 2.2) * Math.PI) * .045 + sst(.4, 1, under) * .22; }
      const c = base.clone().lerp(hiC, clamp(.12 + .55 * (1 - t) + .45 * lob * g + (h1 - .5) * .35)); const groove = g * (1 - sst(0, .30, lob));
      return { p: V(pos.x + Math.cos(a) * R * k, pos.y + y * k, pos.z + Math.sin(a) * R * k), c, e: clamp(stp * 14 + sst(.66, .78, v) * (1 - sst(.80, .86, v)) * lob * 1.1), m: clamp(groove * .75 + under * .9 + (ti < 3 ? .95 * (1 - sst(.34, .66, t)) : 0) + (stp === 0 && Math.abs(t - row) < .03 ? .3 : 0)) };
    });
  });
}

export function bush(S, pos, R, seed = 1, { flowers = 8, tone = 0, view = V(-.6, .35, .8), sm = 26 } = {}) {
  const r = rng(seed * 31), pts = []; for (let i = 0; i < sm; i++) { const y = 1 - 1.75 * (i + .5) / sm, a = i * 2.39996 + r() * .7, q = Math.sqrt(1 - y * y); pts.push([V(Math.cos(a) * q, y, Math.sin(a) * q).normalize(), .85 + r() * .4, r()]); }
  const A = sm === 11 ? col(66, 160, 48) : sm === 22 ? col(52, 142, 38) : sm === 12 ? col(38, 118, 34) : sm < 17 ? col(44, 124, 38) : col(30, 94, 32), C = sm === 11 ? col(136, 216, 78) : sm === 12 ? col(104, 178, 52) : sm < 17 ? col(126, 194, 58) : col(78, 152, 48);
  sweep(S.leaf, 110, 64, (u, v) => {
    const a = -u * Math.PI * 2, th = v * Math.PI, d = V(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)), q = d.clone(); q.x += (n3(d.x * 3 + seed, d.y * 3, d.z * 3) - .5) * .22; q.y += (n3(d.x * 3, d.y * 3 + seed, d.z * 3) - .5) * .22; q.normalize();
    let f1 = 9, f2 = 9, id = 0; pts.forEach((p, i) => { const D = Math.acos(clamp(q.dot(p[0]), -1, 1)) / p[1]; if (D < f1) { f2 = f1; f1 = D; id = i; } else if (D < f2) f2 = D; });
    const big = sm < 13, cr = sst(0, big ? .42 : .22, f2 - f1), rr = R * ((big ? .89 : .86) + (big ? .10 : .15) * Math.pow(cr, .6) + .10 * (1 - f1 * 1.3) + (pts[id][2] - .5) * .05);
    const p = d.multiplyScalar(rr); p.y = Math.max(p.y * .96, -R * .72); return { p: p.add(V(pos.x, pos.y + R * .70, pos.z)), c: A.clone().lerp(C, clamp(.25 + .5 * (d.y / R) + pts[id][2] * .35 + .25 * (1 - f1))), e: cr * (1 - cr) * 1.6, m: Math.pow(1 - cr, big ? 2.2 : 1) * .75 };
  });
  for (let i = 0; i < flowers; i++) { const d = V(view.x + (r() - .5) * 2.6, view.y + (r() - .5) * 1.9, view.z + (r() - .5) * 2.6).normalize(), p = d.clone().multiplyScalar(R * 1.02).add(V(pos.x, pos.y + R * .70, pos.z)); blossom(S, p, d, .075 + r() * .04, YEL, col(222, 120, 20), r); }
}
export const WHITE = col(236, 226, 208), YEL = col(250, 205, 50), BLUE = col(84, 178, 240), PINK = col(250, 160, 140), ORNG = col(250, 150, 90), TEAL = col(60, 190, 190);
const petalG = (() => { const g = new THREE.SphereGeometry(1, 8, 6); g.scale(.31, .11, .46); g.translate(0, .02, .52); return g; })(), ballG = new THREE.SphereGeometry(1, 10, 8);
export function blossom(S, p, nrm, s, c, cc, r) { s *= .86;
  const Q = new THREE.Quaternion().setFromUnitVectors(UP, nrm), a0 = r() * 6;
  for (let i = 0; i < 5; i++) S.petal.geom(petalG, at(p, Q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, a0 + i * 1.2566, 0, 'YXZ'))), s), jitter(c, r, .05));
  S.petal.geom(ballG, at(p.clone().addScaledVector(nrm, s * .10), Q, V(s * .27, s * .20, s * .27)), cc);
}
// curved, folded blade
export function blade(B, p, dir, h, lean, w, c, seg = 5, fold = .35) {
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
  const r = rng(seed); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * .5, k = i / n, d = V(Math.cos(a), 0, Math.sin(a)); blade(S.blade, p.clone().addScaledVector(d, .05 * k), d, h * (1.05 - .45 * k + r() * .15), lean * (.55 + k * .95), w * 1.35 * h * (1 + r() * .4), c1.clone().lerp(c2, r()), 7); }
}
export function tuft(S, p, h, r, c1 = G1, c2 = G2, n = 5) { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = V(Math.cos(a), 0, Math.sin(a)); blade(S.blade, p.clone().addScaledVector(d, r() * .05), d, h * (.6 + r() * .6), .5 + r() * 1.2, h * (.07 + r() * .05), c1.clone().lerp(c2, r()), 3); } }
export function flower(S, p, h, s, c, seed, cc = YEL) {
  const r = rng(seed), a = r() * 6.28, d = V(Math.cos(a), 0, Math.sin(a)); blade(S.blade, p, d, h, .35, .016, G1, 4, 0);
  const top = p.clone().addScaledVector(UP, h * .97).addScaledVector(d, h * .22), n = V(-.42 + (r() - .5) * .5, .9, .52 + (r() - .5) * .5).normalize(); blossom(S, top, n, s, c, cc === c ? ORNG : cc, r);
  for (let i = 0; i < 3; i++) { const b = r() * 6.28; blade(S.blade, p, V(Math.cos(b), 0, Math.sin(b)), h * (.45 + r() * .3), 1.3, .035, G1.clone().lerp(G2, r() * .6), 4); }
}
const leafG = (() => { const N = 20, p = [0, .07, 0], ix = []; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, c = Math.cos(a), s = Math.sin(a), rad = .5 * (1 - .25 * Math.max(0, c) ** 8) * (1 + .32 * Math.max(0, -c) ** 5) * (.86 + .14 * Math.abs(s)); p.push(s * rad * .95, -.05 * Math.abs(s) * 2 - .02, c * rad * 1.1); ix.push(0, 1 + i, 1 + (i + 1) % N); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
export function leaf(S, p, n, s, c, spin) { const Q = new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin)); S.vine.geom(leafG, at(p, Q, s), c, { e: .2 }); }
// vine hanging down a wall with normal n
export function vine(S, p, n, len, seed, { dens = 9, s = .20, sway = .25 } = {}) {
  const r = rng(seed * 17), side = V(-n.z, 0, n.x), pts = [], ph = r() * 6; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(p.clone().addScaledVector(UP, -len * t).addScaledVector(side, Math.sin(ph + t * 4) * sway * t).addScaledVector(n, .10 + .03 * Math.sin(t * 9))); }
  const cv = new THREE.CatmullRomCurve3(pts); S.vine.geom(new THREE.TubeGeometry(cv, 24, .014, 5), M4(), col(86, 104, 30));
  const N = Math.round(len * dens * 2.2); for (let i = 0; i < N; i++) { const t = (i + .4) / N, q = cv.getPoint(t).addScaledVector(side, (i % 2 ? 1 : -1) * (.03 + r() * .19)).addScaledVector(n, .03 + r() * .08); const nn = n.clone().addScaledVector(UP, .35 + r() * .5).addScaledVector(side, (r() - .5) * .9).normalize(); leaf(S, q, nn, s * .92 * (.7 + r() * .6) * (1 - .3 * t), col(48, 112, 22).lerp(col(140, 176, 36), r() ** 2.4), Math.PI + (r() - .5) * 1.6); }
}

export function fence(S, posts, { rail = [], ph = 1.12, pw = .36, lo = .45, hi = .45 } = {}) {
  const w1 = col(178, 120, 66), w2 = col(166, 110, 60), r = rng(posts[0].x * 100 | 0), axisX = Math.abs(posts.at(-1).x - posts[0].x) > Math.abs(posts.at(-1).z - posts[0].z), n = axisX ? V(0, 0, 1) : V(-1, 0, 0);
  posts.forEach(p => {
    const c = jitter(w1, r, .05); rbox(S.wood, [p.x, p.y + ph / 2 - .05, p.z], [pw, ph + .1, pw], .045, c, { m: 1, seed: r() * 9, wob: .012 });
    // low pyramid cap
    const g = new THREE.ConeGeometry(pw * .665, .13, 4, 1).toNonIndexed(); g.computeVertexNormals(); g.rotateY(Math.PI / 4); S.wood.geom(g, at(V(p.x, p.y + ph + .055, p.z)), c.clone().multiplyScalar(1.25), { m: 0, e: .3 });
    const b = new THREE.SphereGeometry(.05, 10, 8); S.metal.geom(b, at(V(p.x, p.y + ph * .56, p.z).addScaledVector(n, pw / 2 + .005)), col(120, 108, 100));
  });
  const a = posts[0], b = posts.at(-1), L = axisX ? b.x - a.x : b.z - a.z, sg = Math.sign(L), y = (a.y + b.y) / 2 + ph * .56, len = Math.abs(L) + lo + hi, mid = (axisX ? a.x : a.z) + sg * (Math.abs(L) + hi - lo) / 2;
  rbox(S.wood, axisX ? [mid, y, a.z + .03] : [a.x - .03, y, mid], axisX ? [len, .22, .20] : [.20, .22, len], .035, w2, { m: axisX ? 0 : 2, seed: 3, wob: .02 });
}

export function coin(S, p, R, yaw) {
  const pr = [[0, .075], [.66, .075], [.70, .085], [.74, .13], [.80, .155], [.92, .155], [.985, .12], [1, .06], [1, -.06], [.985, -.12], [.92, -.155], [.80, -.155], [.74, -.13], [.70, -.085], [.66, -.075], [0, -.075]].reverse().map(q => new THREE.Vector2(q[0], q[1]));
  const g = new THREE.LatheGeometry(pr, 56); g.rotateX(Math.PI / 2); const m = at(p, new THREE.Euler(0, yaw, 0), R), G = col(255, 214, 64), D = col(238, 148, 18);
  S.gold.geom(g, m, G, { edgeFn: v => 0, colorFn: v => { const q = Math.hypot(v.x, v.y); return q < .72 && Math.abs(v.z) < .1 ? D : G; } });
  for (const f of [1, -1]) { // embossed question mark
    const c = new THREE.CatmullRomCurve3([[-.24, .20], [-.20, .36], [0, .44], [.21, .35], [.23, .16], [.08, .02], [0, -.10], [0, -.20]].map(q => V(q[0] * f, q[1], .085 * f)));
    S.gold.geom(new THREE.TubeGeometry(c, 30, .066, 8), m, col(255, 206, 60)); S.gold.geom(new THREE.SphereGeometry(.082, 12, 10), m.clone().multiply(M4().makeTranslation(0, -.38, .085 * f)), col(255, 206, 60));
  }
}
export function star(Ro, Ri, d, b) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? Ri : Ro; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 }); }

export function launcher(S, p, yaw) {
  const L = (pts, n = 72) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), n), m = at(p), steel = col(140, 142, 150), dark = col(70, 70, 78);
  S.metal.geom(L([[1.20, -.05], [1.21, .10], [1.17, .15], [.90, .16], [.86, .14], [.85, .04]]), m, steel); S.metal.geom(L([[.86, .06], [.80, -.02], [0, -.02]]), m, dark); S.metal.geom(L([[.86, .13], [.84, .12], [.70, .02], [.60, .01]]), m, col(78, 86, 104));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .2; S.metal.geom(ballG, at(V(p.x + Math.cos(a) * 1.03, p.y + .16, p.z + Math.sin(a) * 1.03), null, V(.045, .03, .045)), col(190, 180, 160)); }
  S.metal.geom(L([[.36, 0], [.36, .8]], 32), m, col(66, 72, 88)); S.metal.geom(L([[.60, 0], [.60, .10], [.55, .15], [.36, .16]], 40), m, col(120, 118, 124));
  const N = 4, pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * N * 6.2832; pts.push(V(Math.cos(a) * .52, .15 + t * .58, Math.sin(a) * .52)); } S.metal.geom(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, .055, 10), m, col(170, 172, 184));
  const y = .74, red = col(200, 32, 32); S.paint.geom(L([[0, y], [.90, y], [1.0, y + .03], [1.035, y + .09], [1.045, y + .16], [1.045, y + .30], [1.03, y + .36], [.98, y + .40], [.84, y + .415], [.825, y + .392], [.80, y + .392], [.785, y + .415], [0, y + .425]], 96), m, red, { edgeFn: v => { const q = Math.hypot(v.x, v.z); return q > .95 && q < 1.04 && v.y > y + .32 ? 1 : 0; }, colorFn: v => { const q = Math.hypot(v.x, v.z); return q > .79 && q < .83 && v.y > y + .35 ? col(140, 12, 18) : red; } });
  const g = star(.60, .275, .02, .025); g.rotateX(-Math.PI / 2); S.paint.geom(g, at(V(p.x, p.y + y + .42, p.z), new THREE.Euler(0, yaw, 0)), col(255, 250, 240));
}
export function qblock(S, p, s, seed) {
  const c = col(238, 142, 22); rbox(S.paint, [p.x, p.y, p.z], [s, s, s], .085, c, { wob: .004, seed });
  for (const [n, u, v] of [[V(-1, 0, 0), V(0, 0, 1), UP], [V(0, 0, 1), V(1, 0, 0), UP], [V(1, 0, 0), V(0, 0, 1), UP], [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1)]]) for (const a of [-1, 1]) for (const b of [-1, 1]) {
    if (n.y) continue; const q = p.clone().addScaledVector(n, s / 2).addScaledVector(u, a * s * .345).addScaledVector(v, b * s * .345), Q = new THREE.Quaternion().setFromUnitVectors(UP, n);
    S.paint.geom(new THREE.CylinderGeometry(.062, .062, .012, 14), at(q, Q), col(96, 48, 10)); S.metal.geom(ballG, at(q, Q, V(.042, .026, .042)), col(150, 104, 60));
  }
}
export function flag(S, p, h, dir) {
  rbox(S.paint, [p.x, p.y + .20, p.z], [1.05, .46, 1.05], .06, col(236, 232, 224), { wob: .008 }); const top = p.y + h;
  S.paint.geom(new THREE.CylinderGeometry(.085, .115, h - .4, 20), at(V(p.x, p.y + .4 + (h - .4) / 2, p.z)), col(244, 242, 238)); for (const y of [.55, h * .56]) S.paint.geom(new THREE.CylinderGeometry(.125, .125, .05, 20), at(V(p.x, p.y + y, p.z)), col(210, 204, 196));
  S.gold.geom(ballG, at(V(p.x, top + .14, p.z), null, .21), col(255, 186, 30));
  const n = V(-dir.z, 0, dir.x), o = S.cloth.count, NU = 26, NV = 14, y1 = top - .10, y0 = top - 1.42, P = (i, j) => { const u = i / NU, v = j / NV, a = lerp(y1, lerp(y1, y0, .52), u), b = lerp(y0, lerp(y1, y0, .56), u); return V(p.x, lerp(a, b, v), p.z).addScaledVector(dir, .08 + u * 1.75).addScaledVector(n, Math.sin(u * 5.2 + v * .9) * .13 * u); };
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const q = P(i, j), a = P(i + 1, j).sub(P(i - 1, j)), b = P(i, j + 1).sub(P(i, j - 1)), m = b.cross(a).normalize(); S.cloth.v(q.x, q.y, q.z, m.x, m.y, m.z, col(218, 30, 36)); }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const k = o + i * (NV + 1) + j; S.cloth.quad(k, k + NV + 1, k + NV + 2, k + 1); }
}
// plank ramp rising along +X from a to b, width along Z
export function ramp(S, x0, y0, x1, y1, z0, z1) {
  const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), E = new THREE.Matrix4().makeRotationZ(a), rot = new THREE.Matrix3().setFromMatrix4(E), W = z1 - z0, zc = (z0 + z1) / 2, r = rng(5), N = 8, cs = V(Math.cos(a), Math.sin(a), 0), up = V(-Math.sin(a), Math.cos(a), 0);
  const pt = (s, u, z) => { const q = V(x0, y0, 0).addScaledVector(cs, s).addScaledVector(up, u); return [q.x, q.y, z]; }, wd = [col(236, 170, 96), col(224, 154, 82), col(242, 180, 106)], dk = [col(206, 146, 92), col(190, 132, 82)];
  rbox(S.wood, pt(L / 2, -.42, zc), [L - .1, .66, W - .12], .02, col(60, 38, 24), { rot, wob: 0, wear: 0 });
  for (let i = 0; i < N; i++) {
    const l = L / N, s = (i + .5) * l, g = .022, B = W * .17;
    rbox(S.wood, pt(s, -.10, zc), [l - g, .24, W - 2 * B - g], .03, jitter(wd[i % 3], r, .06), { rot, m: 2, seed: r() * 9, wob: .006 });
    for (const sg of [-1, 1]) for (const h of [-.25, .25]) rbox(S.wood, pt(s + h * l, -.085, zc + sg * (W / 2 - B / 2)), [l / 2 - g, .25, B - g], .03, jitter(dk[(i + (h > 0)) % 2], r, .10), { rot, m: 2, seed: r() * 9, wob: .008 });
    for (const sg of [-1, 1]) for (const k of [0, 1]) rbox(S.wood, pt(s + (k ? l * .5 : 0) - (k && i === N - 1 ? l * .25 : 0), -.36 - k * .27, zc + sg * (W / 2 - .06)), [(k && i === N - 1 ? l * .5 : l) - g, .28 - g, .16], .025, jitter(wd[(i + k) % 3], r, .08), { rot, m: 0, seed: r() * 9, wob: .006 });
    // painted arrow
    const sh = new THREE.Shape(); [[0, .27], [.40, -.02], [.17, .0], [.21, -.27], [-.21, -.27], [-.17, .0], [-.40, -.02]].forEach((q, k) => sh[k ? 'lineTo' : 'moveTo'](q[0], q[1])); sh.closePath(); const G = new THREE.ShapeGeometry(sh); const bas = new THREE.Matrix4().makeBasis(V(0, 0, 1), cs, up); const q = pt(s, .029, zc); S.decal.geom(G, bas.setPosition(q[0], q[1], q[2]), col(255, 238, 210));
  }
}
export function pebble(S, p, s, seed, c) { const r = rng(seed); rbox(S.stone, [p.x, p.y + s * .05, p.z], [s, s * .45, s * (.6 + r() * .3)], s * .16, c, { rot: new THREE.Matrix3().setFromMatrix4(M4().makeRotationY(r() * 3)), seed, wob: s * .10 }); }
