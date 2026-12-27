// Image C: where everything stands. Rects are [x0, x1, z0, z1] in world units, read off the reference through the C camera.
import * as THREE from 'three';
import { C } from './calib.js';
const { un, right, forward, eye, F, CX } = C;
// point on the line P + t*axis whose image x is px
const slide = (p, ax, px) => { const k = (px - CX) / F, q = p.clone().sub(eye), g = v => v.dot(right) - k * v.dot(forward); return p.clone().addScaledVector(ax, -g(q) / g(ax)); };
const AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1), r2 = v => Math.round(v * 100) / 100;
// rect from its near corner (px) and the image x of its left and right corners, at height h
export const rect = (fx, fy, lx, rx, h) => { const f = un(fx, fy, h), l = slide(f, AZ, lx), r = slide(f, AX, rx); return [f.x, r.x, l.z, f.z].map(r2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// the flag island group keeps the shape it has in Image B; only its place changes
export const FLAG_AT = un(683, 569, 1.95).sub(V(25.0, 1.95, -3.4));
export const RAMP_H = -2;
export const L = {
  coinA: { top: -.6, rects: [rect(405, 651, 369, 447, -.6)] },
  ramp: { top: -2, rects: [rect(537, 693, 452, 608, -2)] },
  fence: { top: -1.5, rects: [rect(534, 830, 412, 622, -1.5)] },
  coinB: { top: -1.5, rects: [rect(702, 702, 647, 745, -1.5)] },
  low1: { top: -1.2, rects: [rect(768, 619, 736, 806, -1.2)] },
  low2: { top: -.6, rects: [rect(889, 592, 836, 945, -.6)] },
  coinC: { top: 0, rects: [rect(794, 533, 764, 821, 0)] },
  coinD: { top: 0, rects: [rect(711, 459, 684, 739, 0)] },
  nw2L: { top: 0, rects: [rect(554, 377, 509, 600, 0)] },
  nw2R: { top: .5, rects: [rect(684, 358, 641, 740, .5)] },
  nw1: { top: 0, rects: [rect(485, 266, 443, 524, 0), rect(520, 257, 484, 559, 0)] },
  mcoin: { top: 1, rects: [rect(1030, 401, 1004, 1070, 1)] },
  west: { top: .7, rects: [rect(858, 444, 815, 890, .7), rect(890, 446, 850, 929, .7)] },
  islet: { top: 0, rects: [rect(972, 452, 936, 1012, 0)] },
  mid: { top: 0, rects: [rect(965, 507, 914, 1120, 0), rect(1068, 532, 990, 1126, 0), rect(1165, 534, 1110, 1224, 0), rect(1312, 501, 1240, 1407, 0)] },
  podium: { top: 2.4, rects: [rect(1188, 393, 1101, 1224, 2.4)] },
  ledge: { top: 5.0, rects: [rect(1229, 338, 1174, 1256, 5.0)] },
  land2: { top: 3.3, rects: [rect(1306, 389, 1282, 1350, 3.3)] },
  walk: { top: 6.2, rects: [rect(1300, 312, 1228, 1350, 6.2), rect(1400, 305, 1340, 1467, 6.2)] },
  castle: { top: 8.2, rects: [rect(1518, 270, 1262, 1662, 8.2)] },
  ne: { top: 6.0, rects: [rect(1083, 284, 1034, 1108, 6.0), rect(1110, 280, 1080, 1124, 6.0)] },
  coinE: { top: 5, rects: [rect(1193, 228, 1151, 1229, 5)] },
  rcoin: { top: -1, rects: [rect(1378, 649, 1296, 1433, -1)] },
  lowstep: { top: -2.8, rects: [rect(998, 600, 967, 1043, -2.8)] },
};
// little floating steps: [near corner px, left px, right px, height]
export const STEPPERS = [[581, 267, 564, 593, 0], [606, 286, 592, 621, .2], [632, 307, 619, 649, .4], [744, 408, 726, 760, .2], [779, 377, 759, 799, .3], [824, 347, 803, 851, .4], [906, 326, 883, 928, .6], [933, 307, 918, 945, .8], [1190, 613, 1166, 1211, -1], [1233, 629, 1214, 1254, -1.2], [1276, 643, 1256, 1294, -1.2], [1240, 584, 1215, 1264, -.8]]
  .map(([x, y, l, r, h]) => ({ top: h, rects: [rect(x, y, l, r, h)] }));
