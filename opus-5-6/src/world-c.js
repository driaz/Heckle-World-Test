// Image C: the full world, from the launch island to the castle.
import * as THREE from 'three';
import { Builder, col, jitter, lod } from './builder.js';
import { B, C } from './calib.js';
import { GREYS, BRICKS, rbox } from './terrain.js';
import { rng } from './noise.js';
import { makeKit, V, ss, TAN } from './kit.js';
import { launchTerrain, launchProps } from './prefabs.js';
import { castle, DIM } from './castle.js';
import { L, STEPPERS, CASTLE, H1, H2, H3, H4, slide } from './layout-c.js';
import * as P from './props.js';
const { WHITE, YEL, BLUE, PINK, ORNG, TEAL } = P, { un, atDepth, eye, forward, right, F } = C;
const AX = V(1, 0, 0), AZ = V(0, 0, 1), FR = V(0, 0, 1), LF = V(-1, 0, 0);
const PATHG = [col(206, 190, 164), col(194, 178, 152), col(214, 198, 172), col(186, 172, 150)];

// Instanced props: each kind is built once per material and placed many times
function instancer(scene, M, pal) {
  const kinds = {};
  return {
    def(name, q, build) { const K = makeKit(C, { pal }), keep = lod.q; lod.q = q; build(K); lod.q = keep; kinds[name] = { K, at: [] }; },
    put(name, p, s = 1, ry = 0) { kinds[name].at.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), typeof s === 'number' ? V(s, s, s) : s)); },
    emit() { for (const n in kinds) { const { K, at } = kinds[n]; if (at.length) for (const k in K.S) if (K.S[k].count) { const g = K.S[k].build(M[k]), m = new THREE.InstancedMesh(g.geometry, M[k], at.length); at.forEach((a, i) => m.setMatrixAt(i, a)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = n + '-' + k; scene.add(m); } } },
  };
}

export function buildWorldC(scene, M, far, { simple = false } = {}) {
  const pal = BRICKS.map((c, i) => c.clone().lerp(col(...[[150, 116, 92], [138, 104, 84], [160, 126, 100]][i % 3]), .62)), K = makeKit(C, { simple, pal, def: { blk: .84, cleft: 1.35, hem: .56, bev: .085, moss: 0 } }), { S, terrace, slab, setFade, flush } = K, I = instancer(scene, M, pal);
  M.vine = M.leaf;
  M.gold.emissive.setRGB(.40, .20, .0); M.gold.envMapIntensity = 1.5; M.wood.color.setRGB(.86, .78, .72); M.leaf.color.setRGB(1.10, 1.02, .74); M.gold.emissiveIntensity = 1; // coins are small here and have to glow a little
  // undersides: each island hangs on one or more roots, courses of stone that shrink to a blunt point and fade into the sky
  const under = (top, d, k = .88) => (x, y) => Math.max(0, Math.min(1, (top - d * .42 - y) / (d * .72))) * k;
  const rr = rng(77), root = (r, y0, d, fade, o = {}) => { const n = Math.max(2, Math.round(d / (o.ch ?? .58))), h = d / n, w = r[1] - r[0], l = r[3] - r[2], cx = (r[0] + r[1]) / 2 + (rr() - .5) * w * .08, cz = (r[2] + r[3]) / 2 + (rr() - .5) * l * .08;
    for (let i = 0; i < n; i++) { const t = (i + .35) / n, g = 1 - (o.sharp ?? .86) * Math.pow(t, o.pow ?? 1.05), ox = (rr() - .5) * .10, oz = (rr() - .5) * .10, mx = (r[0] + r[1]) / 2 * (1 - t) + cx * t + ox, mz = (r[2] + r[3]) / 2 * (1 - t) + cz * t + oz, a = Math.max(.32, w / 2 * g), b = Math.max(.32, l / 2 * g);
      terrace([[mx - a, mx + a, mz - b, mz + b]], y0 - i * h, y0 - (i + 1) * h, { noGrass: true, noTufts: true, hem: 0, fade, tiers: [[0, h]], ch: h, bw: .95, bev: .10, moss: 0 }); } };
  const isle = (key, d, o = {}) => { const l = typeof key === 'string' ? L[key] : key, body = Math.min(d * .34, 1.15), D = Array.isArray(o.d) ? o.d : l.rects.map(() => d), fade = under(l.top, Math.max(...D)); terrace(l.rects, l.top, l.top - body - .3, { fade, tiers: [[0, body]], ch: .5, bw: 1.0, dens: 15, ...o });
    l.rects.forEach((q, i) => root([q[0] + .06, q[1] - .06, q[2] + .06, q[3] - .06], l.top - body - .30, D[i] - body - .30, fade, o)); return l; };
  // flight of stone steps: axis 'x' or 'z', climbing in direction dg from s0; lo..hi is the width
  const rs = rng(17), pick = a => jitter(a[(rs() * a.length) | 0], rs, .05);
  const stairs = (axis, dg, s0, run, n, rise, h0, lo, hi, base, pal = GREYS, blocks = 2) => {
    for (let i = 0; i < n; i++) { const a = s0 + dg * i * run, b = s0 + dg * (i + 1) * run + dg * .14, y1 = h0 + (i + 1) * rise, q = [Math.min(a, b), Math.max(a, b)], w = (hi - lo);
      if (!simple || i === 0 || 1) { let u = lo; for (let k = 0; k < blocks; k++) { const e = k === blocks - 1 ? hi : lo + w * ((k + 1) / blocks + (rs() - .5) * .22), g = .012; const X = axis === 'x' ? [...q, u + g, e - g] : [u + g, e - g, ...q]; slab(0, X[0], X[1], y1 - rise - .05, y1, X[2], X[3], pick(pal), { wob: .018 }); u = e; } }
      const c = [q[0] + .06, q[1] + .3 * (dg > 0 ? 1 : 0)], X = axis === 'x' ? [...c, lo + .05, hi - .05] : [lo + .05, hi - .05, q[0] + (dg > 0 ? .06 : -.3), q[1] - .06]; if (y1 - rise - .04 > base) slab(0, X[0], X[1], base, y1 - rise - .04, X[2], X[3], BRICKS[i % 8], { wob: .02 }); }
  };

  // ================================================================== terrain
  lod.q = simple ? .4 : .62;
  const KB = K.through(B), LF_ = { fMain: under(0, 7.6, .9), fT: under(1.2, 7.4, .9) }, lt = launchTerrain(KB, { front: .62, fades: LF_, under: {
    main: { hem: .60, bw: 1.15, ch: .60, bw2: 1.15, dens: 20, tiers: [[0, 3.0], [.22, .95, .95], [.62, .95, .95], [1.15, .95, .95], [1.9, .9, .9]] },
    tower: { tiers: [[0, 7.2], [.3, .95, .95], [.75, .95, .95]] } } });
  flush();
  lod.q = .45;
  // ---- islands of the first route
  isle('coinA', 2.1, { dirt: K.path(-.6, .62, [404, 640]) });
  isle('ramp', 2.9, { dirt: K.path(-1.6, .7, [540, 668], [556, 676]) });
  isle('fence', 4.6, { dens: 20 });
  isle('coinB', 2.75, { dirt: K.path(-1.5, .68, [703, 688]) });
  // ---- flag island
  const fB = under(1.95, 3.9);
  terrace(L.lobes.rects, 1.3, 0, { fade: fB, dirt: K.path(1.3, .85, [456, 555], [500, 560], [560, 566]), tiers: [[0, .85]], ch: .45, bw: 1, dens: 16 }); root([L.lobes.rects[0][0], L.lobes.rects[0][1], L.lobes.rects[0][2], L.lobes.rects[0][3]], .15, 1.7, fB); root(L.lobes.rects[1], .15, 1.9, fB);
  terrace(L.deck.rects, 1.95, .3, { fade: fB, dirt: K.path(1.95, .4, [525, 512], [512, 508]), tiers: [[0, 1.3]], ch: .5, bw: 1, dens: 16 }); root(L.deck.rects[0], .30, 2.0, fB); root(L.deck.rects[1], .30, 2.75, fB, { sharp: .7 });
  terrace(L.summit.rects, 4.05, 1.5, { hem: .42, pal: [...pal, col(168, 146, 116), col(150, 128, 104)], ch: .5, bw: .9, dens: 12 });
  terrace(L.side1.rects, 2.95, 1.5, { hem: .3, r: .18, noTufts: true, ch: .45, bw: .7 }); terrace(L.side2.rects, 2.4, 1.5, { hem: .24, r: .16, noTufts: true, ch: .4, bw: .6 });
  // ---- upper route
  lod.q = .38;
  isle('nw2L', 2.6, { dirt: K.path(.4, .7, [566, 366], [590, 362]) }); isle('nw2R', 2.4, { dirt: K.path(.1, .55, [662, 348], [684, 350]) }); isle('nw1', 2.4, { d: [2.4, 1.6], dirt: K.path(0, .7, [503, 250], [522, 246]) }); isle('coinD', 1.6, { dirt: K.path(0, .5, [711, 451]) });
  // ---- lower route
  lod.q = .45;
  isle('low1', 1.9, { dirt: K.path(-1, .5, [772, 607]) }); isle('low2', 3.8, { dirt: K.path(-.9, .7, [892, 576]) }); isle('coinC', 1.6, { dirt: K.path(0, .5, [793, 524]) });
  isle('west', 2.7, { d: [2.0, 2.7], dirt: K.path(.7, .7, [878, 431]) }); isle('islet', 1.5); isle('mcoin', 1.5, { dirt: K.path(1, .55, [1030, 392], [1046, 391]) });
  // ---- middle island and the castle climb
  const court = K.path(0, 1.7, [985, 478], [1040, 488], [1090, 490], [1150, 478], [1190, 468]), fM = under(0, 4.7);
  terrace(L.mid.rects, 0, -1.6, { fade: fM, dirt: court, tiers: [[0, 1.15]], ch: .52, bw: 1.05, dens: 15 });
  for (const [q, d, f = fM] of [[[32.72, 36.6, -3.73, -1.0], 2.4], [[33.53, 37.2, -.9, 3.54], 4.4, under(0, 6.8)], [[36.0, 39.5, 1.6, 6.2], 2.3], [[39.3, 43.2, .6, 5.1], 2.2], [[43.03, 49.27, 2.4, 7.78], 3.0], [[41.6, 50.5, -4.7, 1.8], 2.6], [[36.5, 41.8, -3.7, 1.4], 3.0]]) root(q, -1.45, d, f);
  terrace(L.podium.rects, 2.3, -.3, { dirt: K.path(2.3, .45, [1175, 378], [1190, 380]), ch: .55, dens: 15 });
  terrace(L.ledge.rects, 4.1, -2.4, { fade: fM, tiers: [[0, 5.4]], ch: .58, dens: 15 });
  terrace(L.land2.rects, H2, -.3, { dirt: K.path(H2, .5, [1300, 366], [1318, 362]), ch: .55, dens: 15 });
  terrace([[46.6, 48.25, .15, .55], [46.55, 47.6, 2.75, 3.5]], H1, -.3, { hem: .34, r: .16, dens: 10 });
  terrace(L.walk.rects, H3, 3.6, { fade: under(H3, 3.6), dirt: K.pathW(.75, [V(50.6, 0, -1.4), V(52.4, 0, -.9), V(57, 0, .1)]), tiers: [[0, 1.15]], ch: .5, bw: 1.05, dens: 15 }); { const f = under(H3, 3.6); root([53.8, 57.95, -.1, 3.93], H3 - 1.45, 2.2, f); root([53.3, 57.95, -2.3, .6], H3 - 1.45, 1.6, f); }
  terrace([[51.25, 53.4, -2.75, 1.76]], H3 - 1.35, .8, { noGrass: true, noTufts: true, fade: under(H3, 4.6), tiers: [[.04, 1.6], [.35, .8, .8]] });
  isle('ne', 3.2, { d: [3.2, 1.7], dirt: K.path(5, .6, [1092, 274], [1110, 274]) }); isle('coinE', 2.7, { dirt: K.path(4, .6, [1193, 222]) });
  isle('rcoin', 2.7, { dirt: K.path(-1, .8, [1360, 626], [1372, 630]) }); isle('lowstep', 2.1);
  terrace([[29.35, 29.85, .55, 2.6], [29.6, 31.4, .55, 2.2]], -1.72, -2.7, { noGrass: true, noTufts: true, fade: under(-1.7, 2.0), pal: GREYS, tiers: [[0, .5], [.2, .5, .5], [.45, .45, .45]], hem: .3 });
  // ---- castle island
  const paved = (x, z) => { const t = (63.6 - x) / 6; return x > 57 && x < 64.6 && Math.abs(z - (-.2 + t * 1.45)) < 2.0 + .4 * Math.max(0, 1 - t); };
  terrace(L.castle.rects, H4, H4 - 2.7, { fade: under(H4, 7.2), keep: paved, dirt: (x, z) => paved(x, z) ? .75 : 0, tiers: [[0, 2.35]], ch: .62, bw: 1.15, hem: .66, blk: .8, dens: 15 });
  { const f = under(H4, 7.2), q = L.castle.rects[0], o = { ch: .70 }; for (const [x0, x1, z0, z1, d] of [[q[0] + .05, 63.6, 1.1, q[3] - .05, 4.3], [q[0] + .05, 62.2, q[2] + .05, 1.4, 2.6], [63.2, q[1] - .05, 2.0, q[3] - .05, 3.0], [61.6, q[1] - .05, q[2] + .05, 2.4, 3.4], [60.4, 66.5, 3.6, q[3] - .05, 3.4]]) root([x0, x1, z0, z1], H4 - 2.7, d, f, o); }
  terrace([[56.75, 57.75, -1.55, -.62]], H4 - .28, H3 - .2, { hem: .5, r: .2, dens: 14 }); terrace([[56.75, 57.75, 3.1, 4.0]], H4 - .35, H3 - .2, { hem: .5, r: .2, dens: 14 }); terrace([[56.0, 56.8, -1.5, -.62]], H4 - .85, H3 - .2, { hem: .4, r: .2, dens: 14 });
  flush();

  // ---- stairs
  setFade(under(0, 4.4)); stairs('x', 1, 30.75, .56, 5, .34, -1.72, 1.12, 3.25, -2.6);
  terrace([[33.5, 34.6, 3.28, 4.35]], -.45, -1.6, { hem: .42, r: .2, dens: 10, fade: fM, tiers: [[0, 2.2]] });
  { const p = un(958, 584, -1.7); slab(0, 29.4, 31.1, -2.05, -1.62, .62, 2.05, PATHG[1], { wob: .02 }); }
  setFade(() => 0); stairs('x', 1, 44.95, .42, 4, H1 / 4, 0, .5, 2.8, -.2); slab(0, 46.6, 48.3, H1 - .3, H1 + .02, .5, 2.75, TAN[0], { wob: .02 });
  stairs('x', 1, 48.05, .42, 3, (H2 - H1) / 3, H1, .4, 2.6, 0); slab(0, 49.3, 51.3, H2 - .3, H2 + .02, .75, 2.5, TAN[0], { wob: .02 });
  terrace([[48.2, 51.45, -.7, 1.2]], H2 - .06, -.4, { noGrass: true, noTufts: true, hem: .1 });
  stairs('z', -1, 1.05, .36, 5, (H3 - H2) / 5, H2, 49.35, 51.2, 1.2);
  stairs('x', 1, 56.05, .45, 4, (H4 - H3) / 4, H3, -.62, 3.12, H3 - .5, PATHG, 3);
  flush();
  // forecourt paving, laid in rows from the gate to the head of the stairs
  { const r = rng(31), y = H4 + .03; for (let i = 0; i < 9; i++) { const x0 = 57.75 + i * .70, t = (63.6 - x0 - .35) / 6, zc = -.2 + t * 1.45, hw = i > 6 ? 2.3 - (i - 6) * .15 : 1.88 + (i > 3 ? (i - 3) * .16 : 0); let z = zc - hw; while (z < zc + hw - .05) { let w = .7 + r() * .55; if (zc + hw - z - w < .4) w = zc + hw - z; slab(0, x0 + .01, x0 + .69, y - .22, y + r() * .025, z + .012, z + w - .012, jitter(PATHG[(r() * 4) | 0], r, .05), { wob: .016 }); z += w; } } }
  // steps up the flag island, stones let into its deck and summit
  setFade(() => 0);
  const stone = (px, py, h, sx, sz, c, d = .3, up = .03) => { const p = un(px, py, h); slab(0, p.x - sx / 2, p.x + sx / 2, h - d, h + up, p.z - sz / 2, p.z + sz / 2, c, { wob: .025 }); };
  stone(577, 531, 1.95, 1.0, 1.0, GREYS[1], .5); stone(566, 547, 1.6, .7, 1.0, TAN[1], .4); stone(617, 541, 1.95, .9, .8, GREYS[0]); stone(556, 558, 1.3, .6, .8, TAN[0], .2, .02); P.flag(S, un(605, 468, 4.05), 2.25, right.clone(), { k: .74, bs: .9, both: true }); stone(583, 477, 4.05, .5, .8, GREYS[1], .42, .02); stone(630, 473, 4.05, .8, .5, GREYS[0], .38, .05); stone(513, 517, 1.95, .8, .8, TAN[0], .2, .01);
  { const p = un(1172, 495, 0); rbox(S.stone, [p.x, .18, p.z], [1.15, .46, 1.05], .06, GREYS[2], { wob: .03, seed: 4 }); }

  // ================================================================== castle
  const turn = new THREE.Matrix4().makeRotationY(CASTLE.yaw).setPosition(CASTLE.pos), local = (x, y, z) => V(x, y, z).applyMatrix4(turn);
  let halos = [];
  if (simple) { const g = (geo, x, y, z) => S.stone.geom(geo, turn.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), GREYS[0]); for (const s of [-1, 1]) { g(new THREE.CylinderGeometry(DIM.tr, DIM.tr, 5, 16), s * DIM.tx, 2.5, DIM.tz); g(new THREE.CylinderGeometry(1.85, 1.85, 1.1, 16), s * DIM.tx, 5.5, DIM.tz); } g(new THREE.BoxGeometry(7, 4.2, .8), 0, 2.1, -.4); g(new THREE.BoxGeometry(2.3, 5.1, 2.1), 0, 2.55, DIM.keepZ); }
  else {
    lod.q = .5; const KC = makeKit(C), info = castle(KC.S), g = new THREE.Group(); g.position.copy(CASTLE.pos); g.rotation.y = CASTLE.yaw; KC.emit(g, M, 'castle-'); scene.add(g);
    halos = info.halos.map(h => [...local(h[0], h[1], h[2]).toArray(), ...h.slice(3)]);
  }
  { const p = local(0, DIM.keepTop + .1, DIM.keepZ); P.flag(S, p, 3.05, right.clone(), { base: false, k: 1.22, both: true }); }
  // gate posts at the head of the stairs
  for (const [px, py] of [[1381, 231], [1463, 247]]) { const p = un(px, py, H4); rbox(S.stone, [p.x, H4 + .42, p.z], [.90, .95, .90], .06, PATHG[1], { wob: .02, seed: px }); rbox(S.stone, [p.x, H4 + 1.06, p.z], [1.02, .34, 1.02], .07, PATHG[2], { wob: .02, seed: py }); }

  // ================================================================== props
  lod.q = .5;
  if (simple) I.def('tree', .3, k => { k.S.leaf.geom(new THREE.ConeGeometry(1.5, 3.6, 12), new THREE.Matrix4().makeTranslation(0, 2.9, 0), col(40, 120, 44)); k.S.wood.geom(new THREE.CylinderGeometry(.45, .55, 1.4, 8), new THREE.Matrix4().makeTranslation(0, .6, 0), col(120, 84, 50)); });
  else I.def('tree', .36, k => P.tree(k.S, V(0, 0, 0), 4.6, 5));
  I.def('coin', simple ? .3 : .4, k => P.coin(k.S, V(0, 0, 0), 1, 0));
  for (const [n, o] of Object.entries({ bushA: { all: 16, tone: 'fresh', big: true, fs: 1.6 }, bushB: { all: 16, tone: 'pale', big: true, fs: 1.6 }, bushC: { all: 14, tone: 'deep', fs: 1.6 } })) I.def(n, simple ? .2 : .42, k => simple ? k.S.leaf.geom(new THREE.IcosahedronGeometry(1, 1), new THREE.Matrix4().makeTranslation(0, .7, 0), col(70, 150, 50)) : P.bush(k.S, V(0, 0, 0), 1, n.charCodeAt(4), o));
  const tree = (px, py, h, H, ry = 0) => I.put('tree', un(px, py, h), H / 4.6, ry), bush = (n, px, py, h, R, ry = 0) => I.put(n, un(px, py, h), R, ry);
  const coin = (px, py, r, base, yaw = .5) => { const d = base.clone().sub(eye).dot(forward), p = atDepth(px, py, d), f = Math.atan2(eye.x - p.x, eye.z - p.z); I.put('coin', p, r * d / F, f - yaw); const g = p.clone().add(p.clone().sub(eye).setLength(r * d / F * .9)); halos.push([g.x, g.y, g.z, r * d / F * 3.8, .42, .32, .09]); return p; };
  // ---- launch island, at close-up detail
  if (!simple) { lod.q = .62; launchProps(KB, lt, { fades: LF_, bloom: 2 })(); setFade(() => 0); lod.q = .5; }
  else { P.launcher(S, V(0, 0, 0), -.32); I.put('tree', V(-2.55, 0, -6.2), .95); }
  coin(330, 737, 16, un(330, 752, 0), .75); [[219, 468, 15], [250, 469, 14.5], [279, 472, 14.5]].forEach(([x, y, r]) => coin(x, y, r, un(245, 497, 4.7), .85));
  { const OR = col(250, 172, 24), s = .80, a = un(343, 579, 1.6); for (let i = 0; i < 3; i++) P.qblock(S, V(a.x + s * (i + .5) + i * .03, 1.6 + s / 2, a.z - s / 2), s, i, OR); const t = .80, b = un(967, 299, 3); for (let i = 0; i < 3; i++) P.qblock(S, V(b.x + t * (i + .5) + i * .03, 3 + t / 2, b.z - t / 2), t, i + 5, OR); }
  // ---- coins
  [[403, 621, 14, 404, 642, -.6, .75], [697, 667, 14.5, 697, 690, -1.5, .3], [756, 592, 10.5, 758, 610, -1], [794, 503, 10.5, 793, 524, 0], [804, 496, 9, 803, 516, 0], [699, 434, 8.5, 705, 452, 0], [713, 427, 8.5, 711, 450, 0], [727, 433, 8.5, 720, 452, 0],
    [488, 221, 8.5, 500, 252, 0], [507, 220, 8.5, 510, 250, 0], [525, 222, 8.5, 525, 248, 0], [834, 313, 8.5, 840, 342, .4], [852, 298, 8.5, 850, 340, .4], [872, 288, 8.5, 880, 322, .6], [891, 285, 8.5, 895, 322, .6], [910, 292, 8.5, 906, 322, .6],
    [1025, 374, 10.5, 1030, 396, 1], [1049, 371, 10.5, 1046, 394, 1], [1089, 255, 7.8, 1090, 276, 5], [1103, 257, 7.8, 1103, 276, 5], [1177, 206, 7.8, 1182, 224, 4], [1192, 205, 7.8, 1192, 224, 4], [1206, 206, 7.8, 1204, 224, 4],
    [1240, 558, 10.5, 1240, 578, -.8, .3], [1346, 592, 10.5, 1354, 630, -1], [1368, 593.5, 10.5, 1368, 632, -1], [1390, 598, 10.5, 1384, 634, -1]].forEach(([x, y, r, bx, by, h, yw]) => coin(x, y, r, un(bx, by, h), yw ?? .55));
  // ---- trees and bushes
  tree(495, 506, 1.95, 3.1, .4); tree(690, 562, 1.95, 2.55, 1.9); tree(463, 253, 0, 1.75, 2.2); tree(689, 339, .1, 2.95, 3); tree(966, 437, 0, 3.2, .9); tree(1066, 270, 5, 1.55, 1.4); tree(1367, 459, 0, 3.15, 2.6); tree(1296, 207, H4, 4.05, .2);
  { const p = V(69.0, H4, 4.55); I.put('tree', p, 3.75 / 4.6, 1.1); }
  bush('bushA', 536, 806, -1.5, .66); bush('bushC', 716, 557, 1.95, .52, .6); bush('bushB', 533, 366, .4, .64, .4); bush('bushC', 1098, 438, 0, .56, 1.5); bush('bushB', 1268, 455, 0, .84); bush('bushA', 1339, 214, H4, .80, .3); bush('bushB', 1577, 236, H4, .95, .8); bush('bushB', 1319, 623, -1, .64, 1.2);
  // ---- second launcher
  P.launcher(S, un(1079, 479, 0), -.32);
  // ---- ramps
  P.ramp({ ...S, wood: S.ramp }, 14.05, -1.62, 17.2, 2.12, -4.15, -2.05);
  P.ramp({ ...S, wood: S.ramp }, 41.95, -.02, 44.72, 2.44, -1.9, .02);
  // ---- fences: posts given by their pixel, squared up to the block grid
  const fence = (ax, h, list, o = {}) => { const a = un(list[0][0], list[0][1], h), pts = list.map(([x], i) => i ? slide(a, ax === 'x' ? AX : AZ, x) : a); P.fence(S, pts, { ph: .98, pw: .34, lo: .3, hi: .3, ...o }); };
  fence('x', 1.3, [[433, 546], [456], [480]]); fence('z', 1.95, [[513, 505], [543]]); fence('z', -1.5, [[457, 792], [494]], { ph: 1.12, pw: .40 }); fence('x', -1.5, [[570, 810], [604]], { ph: 1.12, pw: .40 });
  fence('x', -.9, [[849, 571], [874], [889]], { ph: 1.05 }); fence('x', .7, [[858, 427], [879]]); fence('z', .7, [[879, 421], [902]]); fence('x', 0, [[990, 468], [1014]]);
  fence('x', 2.3, [[1120, 377], [1155]], { ph: .82, pw: .30 }); P.fence(S, [V(46.45, 2.3, -3.1), V(46.45, 2.3, -1.9)], { ph: .78, pw: .28, lo: .25, hi: .25 }); fence('x', H3, [[1254, 299], [1288]], { ph: 1.0 }); fence('x', H3, [[1322, 285], [1350]], { ph: 1.0 });
  fence('x', 0, [[1295, 484], [1332], [1363]], { ph: 1.05 }); fence('x', H4, [[1507, 255], [1528], [1546]], { ph: 1.08 }); fence('x', H4, [[1621, 222], [1642]], { ph: 1.0 }); fence('x', -1, [[1388, 642], [1416]], { ph: 1.02 });
  fence('x', 0, [[523, 251], [546]], { ph: .80, pw: .30 }); fence('z', 0, [[486, 250], [490]], { ph: .75, pw: .30, lo: .2, hi: .1 }); fence('x', .4, [[569, 357], [594]], { ph: 1.0 });
  // ---- rope bridges
  P.bridge(S, V(22.65, -1, -.72), V(26.15, -.9, -.72), 1.15, { sag: .16, sides: [-1] });
  P.bridge(S, V(35.35, .7, -7.05), V(35.35, 0, -3.5), 1.3, { sag: .30, sides: [-1] });
  P.bridge(S, V(48.65, 5, -7.6), V(48.4, 4.1, -2.65), 1.25, { sag: .50, sides: [-1] });
  P.bridge(S, V(33.15, .4, -25.45), V(37.9, .1, -25.45), 1.2, { sag: .22, sides: [-1] });

  // ---- floating steps: two small islands built once and stretched to fit
  { const base = [[1.1, 1.1, .95], [1.6, 1.5, 1.25]]; base.forEach(([w, d, deep], i) => { I.def('step' + i, .42, k => { if (simple) k.simple = true; const r = [[-w / 2, w / 2, -d / 2, d / 2]]; k.terrace(r, 0, -.5, { fade: under(0, deep * 1.15, .8), hem: .34, r: .14, blk: .42, cleft: .7, dirt: (x, z) => .5 + (.24 * w - Math.hypot(x, z)) * .9, tiers: [[0, deep * .34], [w * .10, deep * .30, .4], [w * .24, deep * .26, .4]], ch: .4, bw: .62, bw2: .6, dens: 16, noTufts: false }); k.flush(); }); });
    STEPPERS.forEach(({ top, rects: [r] }) => { const w = r[1] - r[0], d = r[3] - r[2], i = w * d > 1.75 ? 1 : 0, b = base[i]; I.put('step' + i, V((r[0] + r[1]) / 2, top, (r[2] + r[3]) / 2), V(w / b[0], (w / b[0] + d / b[1]) / 2, d / b[1])); }); }
  if (!simple) greenery(K, I);
  setFade(() => 0); K.emit(scene, M); I.emit();
  if (halos.length && !simple) scene.add(haloPoints(halos));

  // ================================================================== far islands, rocky and hazed, drawn into the blurred backdrop
  const KF = makeKit(C), pine = [[0, .50, .50], [0, .98, .40], [0, 1.40, .26], [.62, .28, .30], [-.60, .22, .26]];
  const FAR = [[57, 324, 78, .18, 48], [302, 353, 70, .20, 44], [385, 299, 50, .34, 28], [33, 541, 68, .16, 50], [915, 194, 70, .22, 48], [1586, 463, 66, .20, 46], [1565, 641, 88, .22, 56], [865, 842, 70, .22, 46]], D = 300;
  FAR.forEach(([x, y, w, k, uh], i) => { KF.setFade(() => 1 + k); P.farIsland(KF.S, atDepth(x, y, D), w * .44 * D / F, uh * 1.1 * D / F, pine, 50 + i, i === 3); });
  // more of them round the rest of the horizon, for orbiting
  const mid = V(36, 0, -6); for (let i = 0; i < 9; i++) { const a = Math.atan2(forward.x, forward.z) + .75 + i * .60, R = 205 + (i * 37) % 60; KF.setFade(() => 1.46); P.farIsland(KF.S, V(mid.x + Math.sin(a) * R, -8 + (i * 29) % 40 - 18, mid.z + Math.cos(a) * R), 4.2 + (i * 13) % 5 * .5, 6, pine, 70 + i, i % 4 === 1); }
  KF.emit(far, M, 'far-');
}

// soft additive glow round flames, windows and coins; Points stay out of the ambient occlusion pass
function haloPoints(list) {
  const N = 64, d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = Math.hypot(i - 31.5, j - 31.5) / 32, a = Math.max(0, 1 - q) ** 2.2, k = (j * N + i) * 4; d[k] = d[k + 1] = d[k + 2] = 255 * a; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(h => h.slice(0, 3)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(h => h.slice(4, 7)), 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(list.map(h => h[3]), 1));
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: t }, uH: { value: 941 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aS; attribute vec3 color; varying vec3 c; uniform float uH; void main(){ c=color; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aS*uH*projectionMatrix[1][1]*.5/-p.z; }',
    fragmentShader: 'uniform sampler2D t; varying vec3 c; void main(){ gl_FragColor=vec4(c*texture2D(t,gl_PointCoord).r,1.); }' });
  const p = new THREE.Points(g, m); p.name = 'halos'; p.frustumCulled = false; p.onBeforeRender = r => { m.uniforms.uH.value = r.getRenderTarget()?.height ?? r.domElement.height; m.uniformsNeedUpdate = true; }; return p;
}

// Flower clumps, grass plants and hanging vines. Clumps are instanced; each entry is [x, y in the image, size, kind].
function greenery(K, I) {
  const kinds = { w: ['w', WHITE, YEL, 6], b: ['b', BLUE, WHITE, 5], g: ['g'], m: ['m', WHITE, YEL, 4] }, r = rng(63);
  for (const [k, c, cc, n] of Object.values(kinds)) I.def('clump-' + k, .5, T => {
    P.plant(T.S, V(0, 0, 0), k === 'g' ? .62 : .34, 3, { n: k === 'g' ? 8 : 6, w: .11 });
    for (let i = 0; i < (n ?? 0); i++) { const a = i * 2.39996, q = .10 + .30 * Math.sqrt(i / n); P.flower(T.S, V(Math.cos(a) * q, 0, Math.sin(a) * q),   .15 + r() * .15, .185, k === 'm' && i % 2 ? BLUE : c, 11 + i, k === 'm' && i % 2 ? WHITE : cc); } });
  // keep every clump fully on its island: pull it in from the rim if the pixel sits too near the edge
  const settle = (p, h) => { let best = 3, out = p; for (const l of Object.values(L)) if (Math.abs(l.top - h) < .01) for (const q of l.rects) { const m = Math.min(.34, (q[1] - q[0]) * .3), x = Math.max(q[0] + m, Math.min(q[1] - m, p.x)), z = Math.max(q[2] + m, Math.min(q[3] - m, p.z)), d = Math.hypot(x - p.x, z - p.z); if (d < best) { best = d; out = V(x, h, z); } } return out; };
  const put = (h, list) => list.forEach(([x, y, s, k]) => I.put('clump-' + (k ?? 'w'), settle(un(x, y, h), h), s ?? 1, (r() - .5) * 1.1)); // blossoms are modelled facing the fixed camera, so the turn stays small
  put(1.3, [[437, 570, .9, 'g'], [425, 553, .8, 'm'], [492, 580, .8, 'b'], [512, 545, .8]]); put(1.95, [[509, 528, 1, 'b'], [481, 512, .9, 'g'], [512, 502, .9, 'g'], [541, 503, .9, 'g'], [640, 548, .9], [670, 552, 1, 'g'], [708, 578, .8, 'g'], [660, 565, .7, 'b'], [722, 562, .9, 'g']]);
  put(4.05, [[566, 463, 1], [640, 467, 1.1], [588, 476, .7, 'g'], [628, 479, .8, 'g']]); put(2.95, [[640, 504, .9, 'm']]);
  put(-1.6, [[518, 646, 1.5, 'g'], [470, 658, 1.3, 'm'], [527, 682, 1.3, 'm'], [592, 670, 1.1, 'g'], [560, 688, .8]]); put(-1.5, [[432, 766, 1.4], [448, 757, 1], [540, 818, 1.3], [553, 828, 1.2, 'g'], [600, 792, .9, 'g'], [500, 760, .8, 'g'], [672, 684, 1.1, 'g'], [722, 682, 1.2, 'm'], [700, 700, .8], [735, 688, .8, 'g']]); put(-.6, [[384, 634, 1.1, 'm'], [424, 628, 1.1], [432, 640, .8, 'g'], [398, 648, .7, 'g']]);
  put(.4, [[524, 374, 1], [540, 377, .8, 'g'], [585, 368, .9, 'm']]); put(.1, [[665, 350, 1.1], [712, 338, .9, 'b'], [728, 350, 1], [690, 357, .8, 'g'], [675, 336, .9, 'g']]); put(0, [[455, 260, .9], [476, 262, .8, 'g'], [540, 252, .9, 'm'], [512, 259, .8, 'g'], [470, 247, .8, 'g'], [693, 453, .9, 'm'], [728, 451, .8, 'g']]);
  put(-1, [[748, 610, 1, 'm'], [782, 612, .8, 'g'], [1332, 632, 1.1, 'm'], [1342, 642, .8, 'g'], [1310, 632, .9, 'g'], [1405, 646, .8], [1186, 606, .9]]); put(-.9, [[880, 588, 1.1, 'm'], [925, 577, 1, 'g'], [856, 575, .9, 'g'], [905, 585, .8]]);
  put(0, [[777, 526, .9, 'm'], [808, 523, 1, 'g'], [950, 446, 1, 'g'], [1003, 445, 1, 'm'], [985, 450, .8, 'g'], [940, 441, .7, 'b'], [945, 492, 1.4, 'm'], [962, 503, 1, 'g'], [932, 484, 1, 'b'], [1085, 527, 1.5, 'm'], [1070, 524, 1, 'g'], [1200, 503, 1.9, 'm'], [1210, 496, 1.3, 'b'], [1190, 510, 1.1], [1115, 517, .8, 'g'], [1150, 513, .9], [1088, 458, 1, 'g'], [1112, 452, 1, 'g'], [1168, 456, 1.1, 'g'], [1190, 452, .9, 'g'], [1055, 442, .8], [1292, 462, 1.1], [1306, 488, 1.2], [1344, 473, 1, 'g'], [1392, 470, 1, 'm'], [1280, 478, .8, 'g'], [1378, 458, .9, 'g'], [1318, 497, .9, 'g'], [1022, 459, .9, 'g']]);
  put(.7, [[828, 432, 1.3, 'b'], [842, 441, .9], [913, 440, .8, 'g'], [868, 444, .8, 'g']]); put(1, [[1014, 396, .9, 'm'], [1058, 396, .9, 'g']]); put(2.3, [[1122, 385, 1, 'g'], [1137, 372, .9, 'm'], [1203, 384, .9], [1212, 379, .8, 'g']]);
  put(H2, [[1330, 372, 1.3], [1342, 364, 1.2, 'g'], [1318, 377, .8, 'm'], [1301, 383, .9, 'g']]); put(4.1, [[1196, 318, 1.2, 'm'], [1212, 312, 1], [1230, 326, .9, 'g'], [1242, 322, .9]]); put(H3, [[1305, 299, .9], [1338, 303, 1], [1322, 311, .8, 'm'], [1410, 296, 1.7, 'm'], [1398, 291, 1, 'g'], [1428, 300, .9], [1452, 291, .9, 'g'], [1276, 290, .8, 'g']]);
  put(5, [[1046, 282, .9], [1115, 278, .8, 'g'], [1084, 289, .9, 'm'], [1056, 273, .8, 'g']]); put(4, [[1163, 224, .9, 'm'], [1218, 226, .9], [1200, 229, .7, 'g']]);
  put(H4, [[1277, 204, 1.2, 'g'], [1286, 214, 1, 'g'], [1318, 219, 1, 'g'], [1360, 214, 1.1, 'g'], [1302, 213, .9], [1375, 211, .9, 'm'], [1470, 214, 1.3, 'g'], [1481, 220, 1.1, 'g'], [1525, 222, 1.2, 'g'], [1541, 226, 1.2, 'g'], [1500, 268, 1.1, 'g'], [1519, 262, 1.2], [1548, 257, 1, 'g'], [1494, 260, .8], [1600, 236, 1.1, 'g'], [1625, 221, 1.1, 'g'], [1649, 210, 1, 'm'], [1558, 250, .8, 'g'], [1366, 226, .8]]);
  // the side the fixed camera never sees: clumps by position
  for (const [x, z, h, s, k] of [[69, -5.8, H4, 1.2, 'm'], [68.8, -2, H4, 1.1, 'g'], [69.2, 2.4, H4, 1.2, 'w'], [66, -6.2, H4, 1.1, 'g'], [61, -6, H4, 1.1, 'm'], [50.2, -4, 0, 1.1, 'g'], [48.5, 5, 0, 1.1, 'm'], [57, -2, H3, 1, 'g']]) I.put('clump-' + k, V(x, h, z), s, r() * 6);
  // vines over the rims: [rect, face, image x, height, length, leaf size]
  const vine = (q, face, px, h, len, s = .30, dens = 9) => { const p = slide(V(q[0], h, q[3]), face === 'r' ? AX : AZ, px), n = face === 'r' ? FR : LF; p.addScaledVector(n, .10); p.y -= .18; K.vine(p, n, len, px, { s: s * .62, dens: dens * 1.7, sway: .16 }); }, R = (k, i = 0) => L[k].rects[i], mid = R('mid', 1);
  const T = R('castle'); vine(T, 'r', 1545, H4, 3.3, .42, 10); vine(T, 'r', 1553, H4, 1.9, .40, 11); vine(T, 'r', 1534, H4, 1.5, .38, 10); vine(T, 'r', 1612, H4, 1.7, .38, 10); vine(T, 'r', 1619, H4, 1.0, .36, 10); vine(T, 'r', 1500, H4, 1.0, .34); vine(T, 'l', 1275, H4, 1.2, .34);
  const W = R('walk', 3); vine(W, 'l', 1404, H3, 1.9, .36, 10); vine(W, 'r', 1412, H3, 1.4, .34, 10); vine(W, 'r', 1450, H3, .9, .3); vine(R('walk', 2), 'l', 1300, H3, 1.3, .3);
  vine(mid, 'l', 962, 0, 1.7, .32, 10); vine(mid, 'l', 968, 0, 1.1, .3); vine(mid, 'l', 936, 0, 1.0, .28); vine(R('mid', 3), 'r', 1190, 0, 1.4, .32, 10); vine(R('mid', 3), 'r', 1184, 0, .9, .3); vine(R('mid', 5), 'l', 1262, 0, 1.4, .3); vine(R('mid', 5), 'r', 1332, 0, 1.6, .33, 10); vine(R('mid', 5), 'r', 1340, 0, 1.0, .3); vine(R('mid', 5), 'r', 1392, 0, 1.1, .3);
  vine(R('deck', 1), 'r', 706, 1.95, 1.8, .30, 10); vine(R('deck', 1), 'r', 716, 1.95, 1.3, .28, 9); vine(R('deck', 1), 'r', 693, 1.95, .8, .26); vine(R('lobes', 0), 'l', 424, 1.3, .8, .25); vine(R('fence'), 'r', 556, -1.5, 1.2, .28); vine(R('fence'), 'l', 440, -1.5, .9, .26); vine(R('low2'), 'r', 924, -.9, 1.3, .3, 10); vine(R('low2'), 'l', 852, -.9, .7, .26); vine(R('nw2R'), 'r', 722, .1, 1.0, .28); vine(R('west', 1), 'r', 908, .7, .9, .28); vine(R('ne', 1), 'r', 1125, 5, .9, .28); vine(R('land2'), 'r', 1330, H2, 1.0, .28); vine(R('land2'), 'l', 1284, H2, 1.2, .28); vine(R('ledge'), 'l', 1200, 4.1, 1.4, .3); vine(R('podium'), 'l', 1112, 2.3, .9, .26);
}
