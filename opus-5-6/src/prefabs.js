// The launch island and its tower, shared by both pages. Positions are pixels of Image B, read through B's camera,
// so the island lands in the same world place whichever page builds it.
import * as THREE from 'three';
import { col, jitter } from './builder.js';
import { un } from './calib.js';
import { grassCap, rbox, GREYS } from './terrain.js';
import { rng } from './noise.js';
import { V, ss, TAN } from './kit.js';
import * as P from './props.js';
const { WHITE, YEL, BLUE, PINK, ORNG, TEAL } = P, STEPDK = col(112, 98, 82);

export function launchFades() { return { fMain: (x, y) => ss(-.6, -4.4, y) * (x < -3.6 ? .66 : .16), fT: (x, y, z) => ss(2.7, -1.0, y) * .86 * (1 - ss(2.9, 3.4, x) * .95) * (.25 + .75 * ss(-5.0, -7.4, z ?? -9)) }; }
export function launchTerrain(K, { front = 0, under = null, fades = launchFades() } = {}) {
  const { S, terrace, slab, setFade } = K, { fMain, fT } = fades;
  // ------------------------------------------------------------------ launch island
  const mainR = [[-4.1, 1.95, -8.0, 3.0 + front], [1.2, 4.25, -8.0, 1.95 + front]];
  const mainDirt = K.path(0, .92, [452, 852], [425, 815], [385, 765], [365, 700], [430, 645], [530, 610]);
  terrace(mainR, 0, -6, { fade: fMain, dirt: mainDirt, hem: .62, bw: 1.35, ch: .66, ...under?.main });
  if (!under) terrace([[1.55, 2.55, 1.7, 2.75]], -2.1, -4, { fade: fMain, noTufts: true });
  // ------------------------------------------------------------------ tower: four terraces and the stair that winds up them
  terrace([[3.1, 8.05, -11.4, -8.2]], 4.7, -5, { ...under?.tower, fade: fT, dirt: K.path(4.7, .45, [580, 238], [560, 224]), hem: .50 });
  terrace([[2.7, 5.55, -9, -6.1]], 2.65, -4, { fade: fT });
  terrace([[2.75, 4.85, -7, -5.1]], 1.75, -4, { fade: fT, dirt: K.path(1.75, .38, [578, 449]) });
  terrace([[3.9, 5.35, -8.6, -1.9], [5.1, 7.45, -8.6, -3.1]], 1.25, -5, { fade: fT, dirt: K.path(1.25, .72, [668, 482], [712, 487], [640, 510]) });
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

  return { mainDirt };
}
export function launchProps(K, { mainDirt }, { fades = launchFades(), bloom = 1 } = {}) {
  const { S, setFade, fl, pl } = K, { fMain, fT } = fades;
  setFade(fMain);
  P.launcher(S, un(522, 722, 0), -.32);
  K.tree(un(205, 612, 0), 4.35, 3);
  K.bush(un(108, 630, 0), .64, 1, { flowers: 6 * bloom }); K.bush(un(143, 706, 0), .56, 2, { flowers: 9 * bloom, tone: 'pale' });
  { const a = un(329, 592, 0), b = un(436, 574, 0); b.z = a.z; K.fence([a, b]); }
  const grey = col(182, 166, 140); { const p = un(343, 826, 0); rbox(S.stone, [p.x, .03, p.z], [1.05, .26, .95], .09, grey, { wob: .05, seed: 3, rot: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(.12)) }); }
  { const p = un(645, 772, 0); rbox(S.stone, [p.x, -.03, p.z], [.66, .24, .60], .10, col(136, 114, 84), { wob: .11, seed: 8, rot: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(.7)) }); }
  [[310, 722, .16], [440, 794, .15], [462, 820, .18], [330, 690, .1], [400, 700, .08], [415, 745, .07], [350, 650, .09], [470, 870, .1], [520, 840, .07]].forEach(([x, y, s], i) => P.pebble(S, un(x, y, 0), s * .85, i, col(176, 126, 74)));
  { const r = rng(77); for (let i = 0; i < 70; i++) { const x = 300 + r() * 220, y = 640 + r() * 220, q = un(x, y, 0); if (mainDirt(q.x, q.z) > .62) P.pebble(S, q, .035 + r() * r() * .10, 100 + i, jitter(col(188, 138, 80), r, .18)); } }
  fl(0, [[186, 668, .26, .17, BLUE], [80, 680, .22, .15, TEAL, WHITE], [218, 690, .30, .22, WHITE], [236, 676, .30, .15, WHITE], [243, 662, .28, .13, WHITE], [264, 700, .24, .16, ORNG], [194, 742, .26, .20, WHITE], [228, 790, .16, .10, WHITE], [676, 733, .26, .21, WHITE], [712, 745, .20, .14, WHITE], [568, 818, .20, .13, WHITE], [611, 834, .18, .11, WHITE], [318, 898, .20, .13, YEL, ORNG], [345, 915, .22, .16, BLUE], [373, 898, .20, .13, BLUE], [401, 914, .18, .13, YEL, ORNG], [781, 655, .40, .17, PINK], [788, 712, .22, .17, PINK]]);
  fl(0, [[676, 625, .55, .17, BLUE, PINK]]);
  P.plant(S, un(676, 640, 0), .72, 5, { n: 13 }); P.plant(S, un(785, 690, 0), .95, 6, { n: 18, w: .08 }); P.plant(S, un(484, 577, 0), .72, 7, { n: 11, c1: col(60, 130, 40), c2: col(130, 176, 44) });
  [[275, 588, .34], [300, 598, .3], [350, 600, .3], [398, 588, .34], [445, 585, .32], [262, 760, .26], [280, 815, .26], [512, 875, .3], [440, 925, .28], [292, 926, .26], [150, 740, .3], [55, 760, .1], [250, 718, .28], [725, 735, .2], [690, 700, .16]].forEach(([x, y, h], i) => P.plant(S, un(x, y, 0), h, 30 + i, { n: 11, w: .07, c1: col(96, 150, 28), c2: col(190, 206, 60), lean: 1.2 }));
  const cont = () => {
  setFade(fT);
  K.bush(un(420, 226, 4.7), .70, 7, { flowers: 5 * bloom, tone: 'olive', big: true, fs: bloom > 1 ? 1.4 : 1 });
  const Y = { n: 11, w: .09, c1: col(110, 160, 30), c2: col(206, 206, 60) };
  pl(484, 222, 4.7, .42, 51, Y); fl(4.7, [[478, 222, .34, .11, PINK], [437, 229, .16, .12, TEAL], [500, 218, .22, .07, YEL]]);
  fl(2.65, [[482, 366, .85, .16, BLUE], [405, 372, .55, .17, BLUE], [437, 383, .20, .14, WHITE]]); pl(482, 368, 2.65, .55, 52); pl(405, 374, 2.65, .42, 53, { c1: col(40, 130, 90), c2: col(70, 160, 90) }); pl(458, 368, 2.65, .4, 54);
  pl(500, 460, 1.75, .85, 55, { ...Y, n: 10, w: .13 });
  fl(1.25, [[632, 440, .62, .17, BLUE], [667, 432, .68, .17, WHITE], [680, 440, .36, .16, ORNG], [742, 452, .36, .10, YEL], [752, 450, .4, .09, YEL], [790, 484, .22, .19, ORNG, WHITE]]);
  pl(636, 440, 1.25, .5, 56, { c1: col(50, 140, 80), c2: col(120, 180, 60) }); pl(660, 434, 1.25, .45, 57); pl(696, 440, 1.25, .5, 58); pl(745, 460, 1.25, .36, 59, Y); pl(780, 462, 1.25, .28, 60); pl(610, 438, 1.25, .35, 61);
  const FR = V(0, 0, 1), LF = V(-1, 0, 0);
  [[V(4.55, .95, -1.9), FR, 1.15, 1], [V(4.9, .9, -1.9), FR, .75, 2], [V(5.25, .95, -1.9), FR, 1.5, 3, { dens: 11 }], [V(3.9, .8, -2.2), LF, .5, 4], [V(7.25, 3.6, -8.2), FR, 1.7, 5, { dens: 11 }], [V(6.9, 2.6, -8.2), FR, .7, 6], [V(2.7, 2.5, -8.6), LF, 1.3, 7, { dens: 9, s: .24, sway: .5 }], [V(2.7, 2.6, -8.2), LF, 1.6, 8, { dens: 7, s: .22 }], [V(2.7, 2.2, -6.9), LF, 1.2, 9], [V(2.75, 1.5, -5.7), LF, 1.4, 10, { dens: 10 }], [V(3.0, 4.3, -9.5), LF, 1.5, 11, { dens: 7, s: .13 }], [V(3.35, 4.2, -8.2), FR, 1.2, 12, { dens: 7, s: .12 }]].forEach(a => K.vine(...a));

  };
  return cont;
}
