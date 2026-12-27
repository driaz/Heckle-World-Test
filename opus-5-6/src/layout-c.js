// Image C: where everything stands. Rects are [x0, x1, z0, z1] in world units, read off the reference through the C camera.
import * as THREE from 'three';
import { C } from './calib.js';
const { un, right, forward, eye, F, CX } = C;
// point on the line P + t*axis whose image x is px
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const slide = (p, ax, px) => { const k = (px - CX) / F, q = p.clone().sub(eye), g = v => v.dot(right) - k * v.dot(forward); return p.clone().addScaledVector(ax, -g(q) / g(ax)); };
const AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1), r2 = v => Math.round(v * 100) / 100;
// rect from its near corner (px) and the image x of its left and right corners, at height h
export const rect = (fx, fy, lx, rx, h) => { const f = un(fx, fy, h), l = slide(f, AZ, lx), r = slide(f, AX, rx); return [f.x, r.x, l.z, f.z].map(r2); };

// Heights of the castle climb. Every other island sits close to the launch island's level.
export const H1 = 1.8, H2 = 2.85, H3 = 5.1, H4 = 6.5;
const grow = (r, a, b, c, d) => [r[0] + a, r[1] + b, r[2] + c, r[3] + d].map(r2);
export const L = {
  coinA: { top: -.6, rects: [rect(405, 653, 369, 447, -.6)] },
  ramp: { top: -1.6, rects: [rect(537, 696, 452, 608, -1.6)] },
  fence: { top: -1.5, rects: [rect(534, 834, 412, 622, -1.5)] },
  coinB: { top: -1.5, rects: [rect(702, 705, 647, 745, -1.5)] },
  low1: { top: -1, rects: [rect(768, 621, 736, 806, -1)] },
  low2: { top: -.9, rects: [grow(rect(889, 594, 836, 945, -.9), 0, 0, -.3, 0)] },
  coinC: { top: 0, rects: [rect(794, 535, 764, 821, 0)] },
  coinD: { top: 0, rects: [rect(711, 461, 684, 739, 0)] },
  nw2L: { top: .4, rects: [rect(554, 380, 509, 600, .4)] },
  nw2R: { top: .1, rects: [rect(684, 361, 641, 740, .1)] },
  nw1: { top: 0, rects: [rect(485, 268, 443, 524, 0), rect(520, 259, 484, 559, 0)] },
  mcoin: { top: 1, rects: [rect(1030, 403, 1004, 1070, 1)] },
  west: { top: .7, rects: [rect(858, 446, 815, 890, .7), rect(890, 448, 850, 929, .7)] },
  islet: { top: 0, rects: [rect(972, 454, 936, 1012, 0)] },
  // flag island: two low lobes, the deck behind them, the block the ramp leans on, a summit and two side steps
  lobes: { top: 1.3, rects: [rect(469, 577, 410, 540, 1.3), rect(530, 582, 470, 600, 1.3)] },
  deck: { top: 1.95, rects: [rect(588, 548, 473, 640, 1.95), rect(683, 572, 600, 731, 1.95)] },
  summit: { top: 4.05, rects: [rect(609, 483, 551, 652, 4.05)] },
  side1: { top: 2.95, rects: [rect(638, 516, 600, 663, 2.95)] },
  side2: { top: 2.4, rects: [rect(650, 536, 610, 672, 2.4)] },
  // middle island and the climb, tidied by hand from the traced corners so that the parts join up
  mid: { top: 0, rects: [[32.66, 41.84, -3.79, -1.0], [33.47, 51.3, -3.79, 3.6], [41.5, 50.6, -4.75, 0], [35.96, 39.5, 1, 6.26], [39.3, 44, 1, 5.15], [42.97, 49.33, 1, 7.84]] },
  podium: { top: 2.3, rects: [[44.52, 46.74, -4.46, .30]] },
  ledge: { top: 4.1, rects: [[47.35, 49.2, -2.92, .03]] },
  land2: { top: H2, rects: [[47.45, 51.5, 2.62, 4.19], [49.25, 51.5, 1.1, 4.0]] },
  walk: { top: H3, rects: [[49.2, 53.4, -2.75, -.62], [51.25, 53.4, -2.75, 1.76], [53.2, 58, -2.35, 1.2], [53.75, 58, 0, 3.99]] },
  castle: { top: H4, rects: [[57.65, 69.9, -6.75, 7.07]] },
  ne: { top: 5.0, rects: [[46.93, 48.59, -10.58, -7.71], [47.9, 49.5, -9.3, -7.34]] },
  coinE: { top: 4, rects: [rect(1193, 230, 1151, 1229, 4)] },
  rcoin: { top: -1, rects: [rect(1378, 651, 1296, 1433, -1)] },
  lowstep: { top: -1.7, rects: [rect(998, 602, 967, 1043, -1.7)] },
};
// The castle stands on its own turned frame: the front faces back towards the path
export const CASTLE = { pos: V(63.75, H4, -.35), yaw: THREE.MathUtils.degToRad(-58.5) };
// little floating steps: [near corner px, left px, right px, height]
export const STEPPERS = [[581, 268, 564, 593, 0], [606, 287, 592, 621, 0], [632, 308, 619, 649, .1], [744, 409, 726, 760, .2], [779, 378, 759, 799, .3], [824, 348, 803, 851, .4], [906, 327, 883, 928, .6], [933, 308, 918, 945, .8], [1190, 614, 1166, 1211, -1], [1233, 630, 1214, 1254, -1.2], [1276, 644, 1256, 1294, -1.2], [1240, 585, 1215, 1264, -.8]]
  .map(([x, y, l, r, h]) => ({ top: h, rects: [rect(x, y, l, r, h)] }));
