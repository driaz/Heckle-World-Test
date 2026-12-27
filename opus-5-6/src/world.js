import * as THREE from 'three';
import { Builder, col, jitter } from './builder.js';
import { un, atDepth, right, eye, forward, F } from './calib.js';
import { grassCap, wall, rbox, inset, GREYS, BRICKS } from './terrain.js';
import { rng, n2 } from './noise.js';
import * as P from './props.js';
const { WHITE, YEL, BLUE, PINK, ORNG, TEAL } = P, V = (x, y, z) => new THREE.Vector3(x, y, z);
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const segD = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
// soft dirt field: 0.5 at radius r (world units) around a poly-line given in image pixels
const path = (h, r, ...px) => { const p = px.map(q => un(q[0], q[1], h)); return (x, z) => { let d = 99; if (p.length === 1) d = Math.hypot(x - p[0].x, z - p[0].z); for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segD(x, z, p[i], p[i + 1])); return Math.max(0, Math.min(1, .5 + (r - d) * .8)); }; };
const either = (...f) => (x, z) => Math.max(...f.map(g => g(x, z)));
const STEPDK = col(112, 98, 82), TAN = [col(190, 148, 100), col(178, 134, 88), col(168, 124, 80)], SHADE = [col(136, 112, 98), col(120, 96, 84), col(148, 116, 92), col(130, 92, 68)];

export function buildWorld(scene, M, far) {
  const S = {}; for (const k of ['grass', 'stone', 'wood', 'leaf', 'vine', 'blade', 'petal', 'paint', 'gold', 'metal', 'decal', 'cloth', 'ramp']) S[k] = new Builder();
  const solids = [], caps = []; let seed = 1; const setFade = f => { for (const k in S) S[k].fade = f; };
  const terrace = (rects, top, bottom, o = {}) => { const s = { rects, top: top - .1, bottom }; caps.push({ rects, top, o, s }); solids.push(s); return s; };
  // lean the masonry in towards the middle of the island as it goes down
  const taper = (c, y0, k) => { const f = (a, i, m) => m(...c.rects.map(r => r[i])), cx = (f(0, 0, Math.min) + f(0, 1, Math.max)) / 2, cz = (f(0, 2, Math.min) + f(0, 3, Math.max)) / 2; return (x, y, z) => { const q = 1 - k * Math.max(0, y0 - .25 - y); return [cx + (x - cx) * q, y, cz + (z - cz) * q]; }; };
  const flush = () => { // build walls once every neighbour is known, so buried bricks are skipped
    for (const c of caps) { const o = c.o, others = solids.filter(s => s !== c.s); seed++; setFade(o.fade);
      if (!o.noGrass) grassCap(S.grass, c.rects, c.top, { dirt: o.dirt, hem: o.hem ?? .52, r: o.r ?? .30, seed });
      let y = c.top - (o.hem ?? .52) * .66; const y0 = y; (o.tiers ?? [[0, c.top - c.s.bottom]]).forEach(([k, h, chh], i) => { const pal = i ? (o.pal2 ?? o.pal) : o.pal; S.stone.warp = o.taper ? taper(c, y0, o.taper) : null; wall(S.stone, k ? inset(c.rects, k) : c.rects, y, y - h, { seed: seed * 9 + i, solids: others, ch: chh ?? o.ch, bw: i ? 1.7 : o.bw, pal, moss: i ? 0 : .55, bev: i ? .12 : .05 }); y -= h - .02; }); S.stone.warp = null;
      if (!o.noTufts) scatter(c, others); }
  };
  const inside = (rs, x, z, k = 0) => rs.some(r => x > r[0] + k && x < r[1] - k && z > r[2] + k && z < r[3] - k);
  const scatter = (c, others) => { const r = rng(seed * 7), dirt = c.o.dirt ?? (() => 0); for (const q of c.rects) { const N = (q[1] - q[0]) * (q[3] - q[2]) * (c.o.dens ?? 26); for (let i = 0; i < N; i++) {
    const x = q[0] + r() * (q[1] - q[0]), z = q[2] + r() * (q[3] - q[2]), d = dirt(x, z) + (n2(x * 2, z * 2) - .5) * .35; if (d > .50 || !inside(c.rects, x, z, .06) || others.some(s => s.top > c.top - .3 && s.bottom < c.top && inside(s.rects, x, z, -.04))) continue;
    const near = d > .30, wallNear = others.some(s => s.top > c.top + .3 && s.bottom < c.top && inside(s.rects, x, z, -.28)), cl = n2(x * 1.3 + 5, z * 1.3); if (!near && !wallNear && r() > cl * 1.1) continue;
    if (r() < .035 && !near) { P.blossom(S, V(x, c.top + .05, z), V(0, 1, 0), .045 + r() * .03, WHITE, YEL, r); continue; }
    P.tuft(S, V(x, c.top - .02, z), wallNear ? .18 + r() * .16 : near ? .10 + r() * .07 : (r() < .06 ? .24 : .07 + r() * .08), r, col(76, 122, 22), col(168, 184, 40), near ? 6 : 4); } } };

  // ------------------------------------------------------------------ launch island
  const fMain = (x, y) => ss(-.6, -4.4, y) * (x < -3.6 ? .66 : .16);
  const mainR = [[-4.1, 1.95, -8.0, 3.0], [1.2, 4.25, -8.0, 1.95]];
  const mainDirt = path(0, .92, [452, 852], [425, 815], [385, 765], [365, 700], [430, 645], [530, 610]);
  terrace(mainR, 0, -6, { fade: fMain, dirt: mainDirt, hem: .62, bw: 1.35, ch: .66 });
  terrace([[1.55, 2.55, 1.7, 2.75]], -2.1, -4, { fade: fMain, noTufts: true });
  // ------------------------------------------------------------------ tower: four terraces and the stair that winds up them
  const fT = (x, y, z) => ss(2.7, -1.0, y) * .86 * (1 - ss(2.9, 3.4, x) * .95) * (.25 + .75 * ss(-5.0, -7.4, z ?? -9));
  terrace([[3.1, 8.05, -11.4, -8.2]], 4.7, -5, { fade: fT, dirt: path(4.7, .45, [580, 238], [560, 224]), hem: .50 });
  terrace([[2.7, 5.55, -9, -6.1]], 2.65, -4, { fade: fT });
  terrace([[2.75, 4.85, -7, -5.1]], 1.75, -4, { fade: fT, dirt: path(1.75, .38, [578, 449]) });
  terrace([[3.9, 5.35, -8.6, -1.9], [5.1, 7.45, -8.6, -3.1]], 1.25, -5, { fade: fT, dirt: path(1.25, .72, [668, 482], [712, 487], [640, 510]) });
  const slab = (B, x0, x1, y0, y1, z0, z1, c, o = {}) => rbox(S.stone, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], .05, c, { wob: .015, seed: x0 * 3 + z0, ...o });
  setFade(fT); const rs = rng(4), pick = a => jitter(a[(rs() * a.length) | 0], rs, .05);
  // lower flight, climbing +X
  for (let i = 0; i < 2; i++) { const x0 = 3.0 + i * .46, y1 = .42 * (i + 1); slab(0, x0, 4.0, -.2, y1, -4.25, -3.15, pick(TAN)); slab(0, x0 + .02, 4.0, -.2, y1 - .01, -3.13, -2.05, pick(TAN)); grassCap(S.grass, [[x0 - .02, 4.1, -4.95, -4.25]], y1 + .03, { hem: .34, r: .15, seed: 40 + i }); }
  slab(0, 3.86, 4.75, .7, 1.31, -3.75, -2.75, GREYS[0]);
  // middle flight, climbing -Z
  // three separate steps: each drops, comes forward and shifts right, with a dark joint and its own tint
  [[3.24, 4.12, 2.66, -6.7, -5.90, GREYS[2]], [3.44, 4.34, 2.33, -6.2, -5.56, GREYS[3]], [3.66, 4.54, 2.00, -5.9, -5.22, GREYS[0]]].forEach(([x0, x1, y, z0, z1, c], i) => {
    slab(0, x0 + .05, x1 - .05, 1.5, y - .20, z0, z1 - .06, STEPDK, { wob: .01 }); slab(0, x0, x1, y - .24, y, z0, z1, c, { wob: .025 });
    grassCap(S.grass, [[x1 - .04, x1 + .55 - i * .12, z0 + .25, z1 - .12]], y - .06, { hem: .30, r: .13, seed: 44 + i });
  });
  slab(0, 3.24, 4.12, 1.6, 2.70, -7.5, -6.74, GREYS[1]); slab(0, 3.3, 4.18, 2.2, 2.70, -8.2, -7.54, GREYS[3]); slab(0, 4.2, 4.95, 2.2, 2.70, -8.1, -7.2, GREYS[0]);
  // upper flight against the tower face
  const STEP = [[526, 612, 3.15, 347], [547, 657, 3.68, 318], [570, 642, 4.20, 288]];
  STEP.forEach(([a, b, h, py], i) => {
    const x0 = [4.25, 4.95, 5.55][i], x1 = [5.75, 6.85, 6.8][i], z1 = [-7.25, -7.5, -7.8][i]; const sx0 = x0 + [.20, .26, .06][i], sx1 = sx0 + [.80, .88, .98][i];
    terrace([[x0, x1, -8.6, z1]], h, h - .75, { hem: .36, r: .15, fade: fT, noTufts: true, bw: .8, ch: .4 }); slab(0, sx0, sx1, h - .34, h + .035, -8.3, z1 + .13, GREYS[i], { wob: .03 });
  });
  slab(0, 5.62, 6.62, 4.40, 4.735, -8.85, -8.04, GREYS[0], { wob: .03 }); slab(0, 5.5, 6.45, 4.4, 4.74, -9.7, -9.0, GREYS[3]);

  // ------------------------------------------------------------------ floating islands
  const under = (top, d, k) => (x, y) => ss(top - d * .45, top - d, y) * k;
  const T3 = [[0, .84], [.12, .86, .86], [.36, .82, .82]];
  terrace([[13.25, 15.95, -10.8, -8.0]], -1, -3, { fade: under(-1, 2.9, .30), dirt: path(-1, .72, [915, 464]), tiers: [[0, .72], [.12, .72, .72], [.32, .66, .66]], ch: .72, taper: .07 });
  terrace([[21.2, 24.7, -1.6, 1.4]], -3, -5, { fade: under(-3, 3.2, .24), dirt: path(-3, .80, [1548, 580]), tiers: T3, ch: .5, taper: .075 });
  terrace([[18, 22.8, -8.65, -4.1]], -2, -5, { fade: under(-2, 3, .24), dirt: path(-2, .80, [1215, 486], [1255, 492]), tiers: [[0, .98], [.18, 1.05, 1.05], [.52, .95, .95]], ch: .5, taper: .065 });
  terrace([[7.42, 11.2, -1.4, 5.3], [7.08, 8.5, 1.7, 5.3]], -2, -8, { fade: (x, y) => ss(-2.9, -5.9, y) * (.50 + .26 * ss(10.6, 8.2, x)), tiers: [[0, 1.15], [.34, 1.05, 1.05], [.66, 1.05, 1.05], [.98, 1.2, 1.2], [1.30, 1.1, 1.1]], ch: .60, bw: 1.4, dens: 34, taper: .105 });
  // ------------------------------------------------------------------ goal island
  const fB = (x, y, z) => ss(.6, -2.3, y) * (x < 23.2 ? .26 : .52);
  const lowT = [[0, .95], [.16, .80, .80], [.72, .70, .70]];
  terrace([[16.9, 19.6, -12.5, -8.25], [18.9, 22.3, -13.2, -6.2], [18.9, 25.2, -13.2, -7.55]], 1.3, -2, { fade: fB, dirt: path(1.3, 1.0, [1060, 317], [1150, 318], [1265, 324]), tiers: lowT, ch: .5 });
  const upD = either(path(1.9, .4, [1165, 258], [1200, 262]), path(1.9, .4, [1330, 282]));
  terrace([[23.45, 29.3, -14.0, -7.32], [25.0, 29.3, -8, -3.4]], 1.95, -2.6, { fade: fB, dirt: upD, tiers: [[0, 2.1], [.16, 1.15, 1.15], [.70, 1.0, 1.0]], ch: .60, bw: 1.2, taper: .02 });
  terrace([[26.25, 29.3, -11.1, -8.2]], 4.05, 1.5, { fade: fB, hem: .46, pal: [...BRICKS, col(168, 146, 116), col(150, 128, 104)] });
  terrace([[27.35, 29.9, -9, -7.3]], 2.95, 1.5, { fade: fB, hem: .26, r: .18, noTufts: true, ch: .4, bw: .7 }); terrace([[28.4, 30.0, -8, -6.5]], 2.4, 1.5, { fade: fB, hem: .18, r: .16, noTufts: true, ch: .35, bw: .6 });
  setFade(fB); slab(0, 26.10, 26.8, 3.66, 4.09, -10.1, -9.3, GREYS[1]); slab(0, 27.55, 28.4, 3.8, 4.09, -8.6, -8.06, GREYS[0]); slab(0, 29.0, 29.48, 3.75, 4.08, -9.9, -9.2, TAN[0]);
  slab(0, 23.33, 24.3, 1.5, 2.0, -9.2, -8.1, GREYS[0]); slab(0, 22.85, 23.6, 1.1, 1.66, -9.4, -8.0, TAN[1]); slab(0, 24.2, 25.0, 1.5, 1.99, -7.9, -7.1, GREYS[1]); slab(0, 25.05, 26, 1.7, 2.0, -7.3, -6.2, GREYS[2]);
  flush();

  // ------------------------------------------------------------------ props, placed from their pixel in the image
  setFade(fMain);
  P.launcher(S, un(522, 722, 0), -.32);
  P.tree(S, un(205, 612, 0), 4.35, 3);
  P.bush(S, un(108, 630, 0), .64, 1, { flowers: 6 }); P.bush(S, un(143, 706, 0), .56, 2, { flowers: 9, tone: 'pale' });
  { const a = un(329, 592, 0), b = un(436, 574, 0); b.z = a.z; P.fence(S, [a, b]); }
  const grey = col(182, 166, 140); { const p = un(343, 826, 0); rbox(S.stone, [p.x, .03, p.z], [1.05, .26, .95], .09, grey, { wob: .05, seed: 3, rot: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(.12)) }); }
  { const p = un(645, 772, 0); rbox(S.stone, [p.x, -.03, p.z], [.66, .24, .60], .10, col(136, 114, 84), { wob: .11, seed: 8, rot: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(.7)) }); }
  [[310, 722, .16], [440, 794, .15], [462, 820, .18], [330, 690, .1], [400, 700, .08], [415, 745, .07], [350, 650, .09], [470, 870, .1], [520, 840, .07]].forEach(([x, y, s], i) => P.pebble(S, un(x, y, 0), s * .85, i, col(176, 126, 74)));
  { const r = rng(77); for (let i = 0; i < 70; i++) { const x = 300 + r() * 220, y = 640 + r() * 220, q = un(x, y, 0); if (mainDirt(q.x, q.z) > .62) P.pebble(S, q, .035 + r() * r() * .10, 100 + i, jitter(col(188, 138, 80), r, .18)); } }
  const fl = (h, list) => list.forEach(([x, y, hh, s, c, cc], i) => { const g = un(x, y, h); g.y -= .02; P.flower(S, g, hh, s, c, (x * 7 + y) | 0, cc); });
  fl(0, [[186, 668, .26, .17, BLUE], [80, 680, .22, .15, TEAL, WHITE], [218, 690, .30, .22, WHITE], [236, 676, .30, .15, WHITE], [243, 662, .28, .13, WHITE], [264, 700, .24, .16, ORNG], [194, 742, .26, .20, WHITE], [228, 790, .16, .10, WHITE], [676, 733, .26, .21, WHITE], [712, 745, .20, .14, WHITE], [568, 818, .20, .13, WHITE], [611, 834, .18, .11, WHITE], [318, 898, .20, .13, YEL, ORNG], [345, 915, .22, .16, BLUE], [373, 898, .20, .13, BLUE], [401, 914, .18, .13, YEL, ORNG], [781, 655, .40, .17, PINK], [788, 712, .22, .17, PINK]]);
  fl(0, [[676, 625, .55, .17, BLUE, PINK]]);
  P.plant(S, un(676, 640, 0), .72, 5, { n: 13 }); P.plant(S, un(785, 690, 0), .95, 6, { n: 18, w: .08 }); P.plant(S, un(484, 577, 0), .72, 7, { n: 11, c1: col(60, 130, 40), c2: col(130, 176, 44) });
  [[275, 588, .34], [300, 598, .3], [350, 600, .3], [398, 588, .34], [445, 585, .32], [262, 760, .26], [280, 815, .26], [512, 875, .3], [440, 925, .28], [292, 926, .26], [150, 740, .3], [55, 760, .1], [250, 718, .28], [725, 735, .2], [690, 700, .16]].forEach(([x, y, h], i) => P.plant(S, un(x, y, 0), h, 30 + i, { n: 11, w: .07, c1: col(96, 150, 28), c2: col(190, 206, 60), lean: 1.2 }));
  const cn = (x, y, h, up, yaw, R = .47) => { const p = un(x, y, h); p.y = h + up; P.coin(S, p, R, yaw); }; // yaw 0 faces +Z
  const faceCam = -Math.atan2(forward.x, -forward.z);
  cn(712, 682, 0, .56, faceCam - .84); cn(912, 463, -1, .78, faceCam - .72); cn(1537, 574, -3, .92, faceCam + .18, .52);
  [[516, 167], [573, 168], [625, 172]].forEach(([x, y]) => { const p = un(x, 236, 4.7); const q = atDepth(x, y, p.clone().sub(eye).dot(forward)); P.coin(S, q, .50, faceCam - .94); });
  setFade(() => 0); { const p = un(757, 306, 2.7); for (let i = 0; i < 3; i++) P.qblock(S, V(p.x + .52 + (i - 0) * 1.04 - .0, 2.2, p.z - .5), 1.0, i); }

  setFade(fT);
  P.bush(S, un(420, 226, 4.7), .70, 7, { flowers: 5, tone: 'olive', big: true });
  const pl = (x, y, h, s, i, o) => P.plant(S, un(x, y, h), s, i, o); const Y = { n: 11, w: .09, c1: col(110, 160, 30), c2: col(206, 206, 60) };
  pl(484, 222, 4.7, .42, 51, Y); fl(4.7, [[478, 222, .34, .11, PINK], [437, 229, .16, .12, TEAL], [500, 218, .22, .07, YEL]]);
  fl(2.65, [[482, 366, .85, .16, BLUE], [405, 372, .55, .17, BLUE], [437, 383, .20, .14, WHITE]]); pl(482, 368, 2.65, .55, 52); pl(405, 374, 2.65, .42, 53, { c1: col(40, 130, 90), c2: col(70, 160, 90) }); pl(458, 368, 2.65, .4, 54);
  pl(500, 460, 1.75, .85, 55, { ...Y, n: 10, w: .13 });
  fl(1.25, [[632, 440, .62, .17, BLUE], [667, 432, .68, .17, WHITE], [680, 440, .36, .16, ORNG], [742, 452, .36, .10, YEL], [752, 450, .4, .09, YEL], [790, 484, .22, .19, ORNG, WHITE]]);
  pl(636, 440, 1.25, .5, 56, { c1: col(50, 140, 80), c2: col(120, 180, 60) }); pl(660, 434, 1.25, .45, 57); pl(696, 440, 1.25, .5, 58); pl(745, 460, 1.25, .36, 59, Y); pl(780, 462, 1.25, .28, 60); pl(610, 438, 1.25, .35, 61);
  const FR = V(0, 0, 1), LF = V(-1, 0, 0);
  [[V(4.55, .95, -1.9), FR, 1.15, 1], [V(4.9, .9, -1.9), FR, .75, 2], [V(5.25, .95, -1.9), FR, 1.5, 3, { dens: 11 }], [V(3.9, .8, -2.2), LF, .5, 4], [V(7.25, 3.6, -8.2), FR, 1.7, 5, { dens: 11 }], [V(6.9, 2.6, -8.2), FR, .7, 6], [V(2.7, 2.5, -8.6), LF, 1.3, 7, { dens: 9, s: .24, sway: .5 }], [V(2.7, 2.6, -8.2), LF, 1.6, 8, { dens: 7, s: .22 }], [V(2.7, 2.2, -6.9), LF, 1.2, 9], [V(2.75, 1.5, -5.7), LF, 1.4, 10, { dens: 10 }], [V(3.0, 4.3, -9.5), LF, 1.5, 11, { dens: 7, s: .13 }], [V(3.35, 4.2, -8.2), FR, 1.2, 12, { dens: 7, s: .12 }]].forEach(a => P.vine(S, ...a));

  setFade(() => 0);
  fl(-1, [[944, 452, .42, .14, PINK, BLUE], [868, 458, .14, .09, WHITE], [975, 470, .12, .09, WHITE]]); pl(972, 455, -1, .25, 70, Y);
  fl(-3, [[1500, 570, .55, .13, PINK], [1470, 592, .14, .09, WHITE]]); pl(1490, 574, -3, .5, 71, Y); pl(1462, 588, -3, .28, 72, { c1: col(60, 150, 100), c2: col(120, 190, 90) });
  { const p = un(1580, 584, -3); P.blade(S.blade, p, V(.6, 0, .8), .72, .3, .035, col(90, 160, 40), 5, 0); const q = p.clone().add(V(.08, .68, .1)); for (const [a, s] of [[2.6, .55], [-.4, .55], [1.1, .42], [4.2, .42]]) P.blade(S.blade, q, V(Math.cos(a), 0, Math.sin(a)), s, 2.7, .11, col(110, 180, 40), 5); P.blossom(S, q.clone().add(V(0, .05, 0)), V(0, 1, 0), .15, YEL, ORNG, rng(3)); }
  // ramp island
  P.ramp({ ...S, wood: S.ramp }, 21.75, -2.02, 24.95, 2.12, -7.25, -5.1);
  pl(1192, 480, -2, .85, 73, { n: 13, w: .13, c1: col(70, 150, 30) }); pl(1328, 494, -2, .62, 74, { n: 11, w: .12 });
  { const p = un(1086, 486, -2); pl(1080, 488, -2, .55, 110, { n: 15, w: .13, c1: col(40, 140, 100), c2: col(110, 190, 100) }); pl(1096, 490, -2, .45, 111, { n: 13, w: .13, c1: col(40, 140, 90), c2: col(120, 190, 100) }); fl(-2, [[1072, 486, .4, .13, TEAL, WHITE], [1090, 484, .5, .14, BLUE], [1100, 490, .3, .13, PINK], [1080, 492, .22, .13, TEAL, PINK], [1175, 508, .24, .17, WHITE], [1190, 508, .36, .11, BLUE], [1206, 516, .42, .12, BLUE], [1216, 522, .28, .10, BLUE]]); pl(1206, 522, -2, .42, 75, { c1: col(70, 150, 90) }); }
  // fence island
  { const a = un(1014, 752, -2), b = un(1108, 802, -2), m = (a.x + b.x) / 2; a.x = b.x = m; P.fence(S, [a, b], { ph: 1.05, pw: .42, lo: .32, hi: .55 }); const c = un(1287, 802, -2), d = un(1353, 772, -2); c.z = d.z = (c.z + d.z) / 2; P.fence(S, [c, d], { ph: 1.12, pw: .42, lo: .50, hi: .34 }); }
  P.bush(S, un(1203, 797, -2), .66, 12, { flowers: 6, tone: 'fresh', big: true });
  fl(-2, [[1017, 690, .32, .19, BLUE], [956, 716, .24, .15, WHITE], [970, 702, .24, .17, YEL], [936, 706, .22, .16, WHITE], [1201, 848, .26, .17, WHITE], [1150, 726, .12, .09, WHITE], [1165, 738, .12, .09, WHITE], [1120, 740, .12, .08, WHITE]]);
  pl(1201, 852, -2, .42, 76, Y); [[1050, 672], [1140, 690], [1158, 684], [948, 690], [1230, 726], [1262, 750], [1090, 668]].forEach(([x, y], i) => pl(x, y, -2, .24, 80 + i, Y));
  // goal island
  P.tree(S, un(1131, 243, 1.95), 3.35, 5); P.tree(S, un(1499, 304, 1.95), 2.98, 8); P.bush(S, un(1542, 296, 1.95), .60, 15, { flowers: 9 });
  { const a = un(953, 298, 1.3), b = un(995, 295, 1.3), c = un(1037, 291, 1.3); a.z = b.z = c.z = b.z; P.fence(S, [a, b, c], { ph: 1.0, pw: .40, lo: .32, hi: .35 }); const d = un(1188, 241, 1.95), e = d.clone(); e.x += 2.0; P.fence(S, [d, e], { ph: .95, pw: .40, lo: .35, hi: .1 }); }
  P.flag(S, un(1322, 160, 4.05), 2.88, right);
  const TL = { n: 12, w: .10, c1: col(50, 150, 100), c2: col(130, 200, 90) };
  pl(1254, 163, 4.05, .36, 90, Y); pl(1392, 166, 4.05, .42, 91, TL); fl(4.05, [[1250, 163, .3, .1, YEL], [1262, 164, .26, .1, TEAL], [1384, 166, .3, .11, BLUE], [1396, 168, .34, .11, YEL], [1402, 166, .26, .1, TEAL]]);
  pl(1392, 222, 2.95, .4, 92, TL); fl(2.95, [[1384, 220, .34, .12, BLUE], [1396, 221, .4, .12, BLUE], [1404, 224, .28, .11, TEAL]]); pl(1348, 222, 2.95, .4, 93, Y);
  pl(1382, 274, 1.95, .5, 94, TL); fl(1.95, [[1380, 272, .62, .09, WHITE], [1100, 246, .3, .09, YEL], [1158, 242, .34, .1, YEL], [1472, 306, .2, .12, TEAL]]); pl(1104, 246, 1.95, .4, 95, Y); pl(1160, 244, 1.95, .45, 96, Y); pl(1480, 306, 1.95, .42, 97, TL); pl(1226, 236, 1.95, .55, 98, { c1: col(46, 130, 40), c2: col(90, 160, 50) }); pl(1272, 250, 1.95, .5, 99, { c1: col(90, 150, 30) });
  pl(1118, 288, 1.3, .6, 100); pl(1140, 292, 1.3, .4, 101, Y); pl(1198, 298, 1.3, .4, 102, Y); fl(1.3, [[1198, 296, .5, .12, WHITE], [995, 324, .12, .14, WHITE], [1005, 326, .1, .1, WHITE]]); pl(962, 308, 1.3, .36, 103); pl(1215, 300, 1.3, .3, 104);
  [[V(27.1, 1.6, -3.4), FR, 1.9, 20, { dens: 12, s: .19 }], [V(28.2, 1.6, -3.4), FR, 1.6, 21, { dens: 12, s: .19 }], [V(27.6, .2, -3.4), FR, .9, 22, { dens: 12 }], [V(25.0, 1.2, -4.2), LF, .8, 23], [V(25.0, -.4, -4.6), LF, .8, 24], [V(28.8, 1.6, -3.4), FR, .9, 25]].forEach(a => P.vine(S, ...a));

  M.vine = M.leaf;
  const emit = (to, tag) => { for (const k in S) if (S[k].count) { const m = S[k].build(M[k], { cast: k !== 'decal', receive: k !== 'decal' }); m.name = tag + k; to.add(m); } };
  emit(scene, '');
  // ------------------------------------------------------------------ far islands: rocky, round-topped, dissolved in haze and drawn into the blurred backdrop
  for (const k in S) S[k] = new Builder();
  // [centre px, top px, width px, haze, underside height px, crown lobes [dx, up, r] in half-widths, boulder]
  [[62, 325, 92, .36, 60, [[-.10, .62, .44], [-.20, .98, .34], [-.06, 1.24, .24], [.58, .20, .22]]],
   [913, 212, 78, .44, 66, [[-.50, .10, .42], [.0, .30, .55], [.52, .12, .40], [.02, .80, .30], [.0, 1.08, .20]]],
   [1645, 272, 44, .62, 42, [[0, .5, .5], [-.1, 1.0, .34], [.6, .2, .3]]],
   [36, 522, 84, .40, 74, [[-.62, .34, .40], [-.18, .46, .40], [-.40, .72, .28]], 1],
   [1652, 436, 50, .84, 46, [[0, .3, .5], [.4, .3, .4]]]].forEach(([x, y, w, k, uh, crown, rock], i) => {
    setFade(() => 1 + k); P.farIsland(S, atDepth(x, y, 95), w / 2 * 95 / F, uh * 95 / F, crown, 50 + i, rock);
  });
  emit(far, 'far-');
}
