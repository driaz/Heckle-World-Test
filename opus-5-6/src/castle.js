// The castle: built block by block around its own origin (middle of the gate, ground level, front towards +Z),
// then turned to face back down the path. It is closed on every side so it holds up when orbited.
import * as THREE from 'three';
import { col, jitter } from './builder.js';
import { rbox } from './terrain.js';
import { rng } from './noise.js';
import { V } from './kit.js';
import * as P from './props.js';
const STONE = [col(196, 182, 162), col(184, 170, 152), col(206, 192, 172), col(174, 162, 146), col(192, 174, 150), col(182, 172, 158)];
const PALE = [col(214, 202, 184), col(204, 192, 174), col(220, 208, 190), col(198, 186, 168)];
const WARM = [col(166, 134, 100), col(152, 120, 88), col(176, 144, 108), col(144, 114, 84), col(170, 142, 112)];
const DARK = col(70, 60, 52), FLOOR = col(168, 154, 134);
const TAU = Math.PI * 2;
export const DIM = { tx: 4.72, tz: -1.25, tr: 1.52, shaft: 4.85, wallTop: 3.55, back: -3.75, arch: .98, archOut: 1.50, spring: 1.58, keepTop: 5.15, keepZ: -2.15 };

const lift = a => a.forEach(c => { c.r *= 1.28; c.g *= 1.19; c.b *= 1.16; }); lift(STONE); lift(PALE); lift(WARM); // the front faces away from the sun, so its stone is mixed lighter and warmer
export function castle(S) {
  const r = rng(91), D = DIM, pick = p => p[(r() * p.length) | 0], box = (x0, x1, y0, y1, z0, z1, c, o = {}) => rbox(S.stone, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], .05, c, { wob: .022, seed: r() * 40, ...o });
  // torchlight baked into the masonry: warm falloff around each flame
  const LIGHTS = [[-1.76, 1.75, .5, 1.6], [1.76, 1.75, .5, 1.6], [0, .5, -.1, .8]], warm = col(255, 170, 62), tmp = new THREE.Color();
  const lit = (x, y, z, c) => { let g = 0; for (const [a, b, d, R] of LIGHTS) g += Math.exp(-((x - a) ** 2 + (y - b) ** 2 + (z - d) ** 2) / (R * R * .42)); return g < .01 ? c : tmp.copy(c).lerp(warm, Math.min(.62, g * .62)).multiplyScalar(1 + g * .55); };
  S.stone.tint = lit; S.wood.tint = lit;

  // ---- round masonry: a ring of blocks bent round an axis
  const ring = (cx, cz, r0, r1, y0, y1, n, { pal = STONE, ph = 0, gap = .016, fill = 1, only = null, bev = .055, uneven = .22, wob = .022, back = true } = {}) => {
    const cuts = Array.from({ length: n + 1 }, (_, i) => (i + (i && i < n ? (r() - .5) * uneven : 0)) / n * TAU + ph);
    for (let i = 0; i < n; i++) { const a0 = cuts[i], a1 = a0 + (cuts[i + 1] - a0) * fill, am = (a0 + a1) / 2; if (only && !only(am)) continue;
      const w = (a1 - a0) * r1 - gap; rbox(S.stone, [0, (y0 + y1) / 2, (r0 + r1) / 2], [w, y1 - y0 - gap, r1 - r0], bev, jitter(pick(pal), r, .05), { wob, seed: r() * 40, split: 0, skip: back ? [2, -1] : null,
        map: (p, q) => { const a = am + p.x / r1, s = Math.sin(a), c = Math.cos(a), R = p.z, nx = q.x, nz = q.z; p.x = cx + s * R; p.z = cz + c * R; q.set(nx * c + nz * s, q.y, -nx * s + nz * c); } }); }
  };
  const drum = (cx, cz, R, y0, y1, c) => S.stone.geom(new THREE.CylinderGeometry(R, R, y1 - y0, 20), new THREE.Matrix4().makeTranslation(cx, (y0 + y1) / 2, cz), c);
  const tower = (cx, cz, R, H, { n = 8, merlons = 10, phase = 0, window = true, k = 1 } = {}) => {
    drum(cx, cz, R - .12, -.4, H, DARK);
    const nc = Math.round(H / .80), h = H / nc; for (let i = 0; i < nc; i++) ring(cx, cz, R - .4, R + (r() - .5) * .03 + (i === 0 ? .06 : 0), i * h - (i ? 0 : .3), (i + 1) * h, n, { ph: i * .41 + phase });
    // corbels, crown band, floor and merlons
    const cb = .34 * k, bd = .62 * k; ring(cx, cz, R - .2, R + .20 * k, H - .06, H + cb - .06, 14, { fill: .52, pal: [...STONE, col(176, 146, 104)], ph: phase, bev: .04, uneven: 0 });
    ring(cx, cz, R - .32, R + .32 * k, H + cb - .08, H + cb + bd, 12, { pal: PALE, ph: phase + .2, back: false }); const y = H + cb + bd;
    drum(cx, cz, R - .1, H + .1, y - .30, FLOOR);
    ring(cx, cz, R - .14, R + .33 * k, y - .03, y + .50 * k, merlons, { fill: .60, pal: PALE, ph: phase - .18, back: false, uneven: 0, bev: .07, wob: .03 });
    if (window) arrow(cx, cz + R, H * .74);
    return y;
  };
  // arched window with a lit niche, on the front of a tower
  const arrow = (x, z, y) => {
    const w = .27, sp = .22; const sh = new THREE.Shape(); sh.moveTo(-w, -.42); sh.lineTo(w, -.42); sh.lineTo(w, sp); sh.quadraticCurveTo(w, sp + .24, 0, sp + .38); sh.quadraticCurveTo(-w, sp + .24, -w, sp); sh.closePath();
    const g = new THREE.ShapeGeometry(sh, 8), m = new THREE.Matrix4().makeTranslation(x, y, z + .075); S.glow.geom(g, m, WHITE1, { colorFn: v => { const q = Math.exp(-((v.x / .17) ** 2 + ((v.y + .10) / .26) ** 2)); return new THREE.Color(.10 + 1.1 * q, .032 + .40 * q, .008 + .05 * q); } });
    flame(x, y - .10, z + .13, .95);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) box(x + s * (w + .08) - .085, x + s * (w + .08) + .085, y - .46 + i * .36, y - .11 + i * .36, z - .18, z + .16, jitter(pick(PALE), r, .05), { wob: .008 });
    for (let i = 0; i < 5; i++) { const a = (i - 2) * .56, c = V(x + Math.sin(a) * (w + .09), y + sp + Math.cos(a) * (w + .14), z - .01); rbox(S.stone, [c.x, c.y, c.z], [.21, .17, .34], .03, jitter(pick(PALE), r, .05), { rot: rotZ(-a), wob: .008, seed: r() * 9 }); }
    box(x - w - .2, x + w + .2, y - .58, y - .44, z - .18, z + .22, pick(PALE), { wob: .008 });
  };
  const rotZ = a => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationZ(a)), WHITE1 = new THREE.Color(1, 1, 1);
  function flame(x, y, z, k) { for (const [R, h, c, dy, dz] of [[.12, .30, [2.8, .95, .08], 0, 0], [.085, .19, [5.0, 3.4, 1.0], -.05, .055]]) S.glow.geom(new THREE.LatheGeometry([[0, -.5], [.62, -.36], [1, -.05], [.78, .22], [.36, .55], [0, 1]].map(q => new THREE.Vector2(q[0] * R * k, q[1] * h * k)), 9), new THREE.Matrix4().makeTranslation(x, y + dy * k, z + dz * k), new THREE.Color(...c)); }

  // ---- straight walls in running bond, with an optional arched opening
  const wall = (x0, x1, y0, y1, z, dir, { pal = WARM, ch = .60, bw = 1.05, hole = null, th = .5 } = {}) => { // dir: +1 faces +Z, -1 faces -Z; axis x
    const n = Math.round((y1 - y0) / ch), h = (y1 - y0) / n; for (let i = 0; i < n; i++) { const a = y0 + i * h, b = a + h, ym = (a + b) / 2; let spans = [[x0, x1]]; if (hole) { const q = hole(ym); if (q > 0) spans = [[x0, -q], [q, x1]]; }
      for (const [s, e] of spans) { let x = s, first = i % 2; while (x < e - .02) { let w = bw * (first ? .55 : .72 + r() * .6); first = 0; if (e - x - w < .32) w = e - x; box(x + .008, x + w - .008, a + .008, b - .008, dir > 0 ? z - th : z, dir > 0 ? z + (r() - .5) * .04 : z + th + (r() - .5) * .04, jitter(pick(pal), r, .07), { skip: [2, -dir] }); x += w; } } }
  };
  const crenel = (x0, x1, z0, z1, y, n, { pal = PALE, corbel = 0 } = {}) => { // band, corbels and merlons along X
    let x = x0; while (x < x1 - .02) { let w = .85 + r() * .5; if (x1 - x - w < .5) w = x1 - x; box(x + .008, x + w - .008, y, y + .56, z0, z1, jitter(pick(pal), r, .05)); x += w; }
    const p = (x1 - x0) / n; for (let i = 0; i < n; i++) { const c = x0 + (i + .5) * p; box(c - p * .32, c + p * .32, y + .53, y + 1.02, z0 + .03, z1 - .03, jitter(pick(pal), r, .06), { wob: .03 }); }
    if (corbel) { const m = Math.round((x1 - x0) / .82), q = (x1 - x0) / m; for (let i = 0; i < m; i++) { const c = x0 + (i + .5) * q, h = .30 + (i % 2) * .14; box(c - .20, c + .20, y - h, y + .02, corbel > 0 ? z1 - .32 : z0 + .02, corbel > 0 ? z1 - .02 : z0 + .32, jitter(i % 3 ? pick(STONE) : col(188, 160, 104), r, .06)); } }
  };
  const xw = D.tx - 1.15, wt = D.wallTop, L = D.archOut;
  const hole = y => y < D.spring ? L - .22 : y < D.spring + L ? Math.sqrt(Math.max(0, (L - .16) ** 2 - (y - D.spring) ** 2)) : 0;
  wall(-xw, xw, -.2, wt, 0, 1, { hole }); wall(-xw, xw, -.2, wt, -.95, -1, { hole, pal: STONE, th: .45 });
  crenel(-xw, xw, -.55, .22, wt, 6, { corbel: 1 });
  box(-xw, xw, wt - .35, wt + .10, -1.10, -.50, FLOOR); // wall walk
  // rear and side walls between the small back turrets
  const bx = D.tx - .35, bz = D.back; wall(-bx, bx, -.2, wt - .1, bz, -1, { pal: STONE }); wall(-bx, bx, -.2, wt - .1, bz + .5, 1, { pal: STONE, th: .25 }); crenel(-bx + .4, bx - .4, bz - .20, bz + .55, wt - .1, 8, { corbel: -1 });
  { // side walls: the same bond turned through 90 degrees
    const o = S.stone.warp; for (const sg of [-1, 1]) { let y = -.2; for (let i = 0; i < 6; i++) { const h = (wt - .1 + .2) / 6; let z = bz + .3; let f = i % 2; while (z < D.tz - .02) { let w = f ? .5 : .75 + r() * .4; f = 0; if (D.tz - z - w < .3) w = D.tz - z; box(sg * bx - .3, sg * bx + .3, y + .008, y + h - .008, z + .008, z + w - .008, jitter(pick(STONE), r, .06)); z += w; } y += h; }
      for (let k = 0; k < 2; k++) box(sg * bx - .32, sg * bx + .32, wt - .12, wt + .42, bz + .8 + k * .85, bz + 1.4 + k * .85, jitter(pick(PALE), r, .05)); } S.stone.warp = o; }
  box(-bx, bx, -.1, .04, bz + .3, -.5, col(196, 178, 146), { wob: 0, wear: 0 }); // courtyard

  for (const sg of [-1, 1]) tower(sg * D.tx, D.tz, D.tr, D.shaft, { phase: sg * .23 });
  for (const sg of [-1, 1]) tower(sg * (D.tx - .25), bz, .92, 3.95, { n: 6, merlons: 7, window: false, k: .8, phase: sg * .4 });

  // ---- keep: a square block behind the gate, open at the front, carrying the flag
  { const z = D.keepZ, w = .98, d = .92, t = D.keepTop, top = 1.17; for (let i = 0; i < 6; i++) { const y0 = i * .74 - .1, y1 = y0 + .74, door = i > 3; for (const s of [-1, 1]) { box(s > 0 ? w - .5 : -w, s > 0 ? w : -w + .5, y0, y1 - .012, z - d + .012, z - .02, jitter(pick(STONE), r, .06)); box(s > 0 ? w - .5 : -w, s > 0 ? w : -w + .5, y0, y1 - .012, z + .02, z + d, jitter(pick(STONE), r, .06)); }
      if (!door) box(-w + .5, w - .5, y0, y1 - .012, z + .3, z + d - .03, jitter(pick(STONE), r, .06)); box(-w + .5, w - .5, y0, y1 - .012, z - d + .03, z - .3, jitter(pick(STONE), r, .06)); }
    box(-w + .45, w - .45, 2.8, t - .75, z - .32, z + .2, col(44, 34, 28), { wob: 0, wear: 0 });
    for (const [a, b] of [[-top, -.42], [-.40, .36], [.38, top]]) { box(a, b, t - .78, t, z + .02, z + top - .05, jitter(pick(PALE), r, .05)); box(a, b, t - .78, t, z - top + .05, z, jitter(pick(PALE), r, .05)); }
    box(-.62, .62, t - .04, t + .13, z - .62, z + .62, PALE[2]); }

  // ---- gate: piers, voussoirs, doors ajar with light behind them
  for (const s of [-1, 1]) { const a = D.arch, b = L; box(s > 0 ? a - .10 : -b - .12, s > 0 ? b + .12 : -a + .10, -.12, .46, -.25, .42, PALE[1], { wob: .03 }); for (let i = 0; i < 2; i++) { const h = (D.spring - .44) / 2; box(s > 0 ? a : -b, s > 0 ? b : -a, .45 + i * h, .45 + (i + 1) * h - .012, -.25, .30, jitter(pick(PALE), r, .05)); } }
  { const n = 9, rm = (D.arch + L) / 2, dr = L - D.arch; for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI - Math.PI / 2, key = i === 4, R = rm + (key ? .05 : 0), w = Math.PI * L / n - .02;
      rbox(S.stone, [0, 0, .02], [w, dr + (key ? .16 : 0), key ? .72 : .58], .05, jitter(pick(PALE), r, .06), { wob: .014, seed: r() * 40, map: (p, q) => { const x = p.x * (1 + (p.y / rm) * .78), y = p.y + R, s = Math.sin(a), c = Math.cos(a), nx = q.x, ny = q.y; p.x = x * c + y * s; p.y = D.spring - x * s + y * c; p.z += .0; q.set(nx * c + ny * s, -nx * s + ny * c, q.z); } }); } }
  const wd = [col(150, 96, 52), col(134, 84, 44), col(162, 106, 58)], doorT = S.wood.warp;
  for (const s of [-1, 1]) { const yaw = s * .20, hx = s * D.arch, hz = -.18, co = Math.cos(yaw), sn = Math.sin(yaw), np = 4, pw = (D.arch - .02) / np; // hinged at the pier, swung inwards
    S.wood.warp = (x, y, z) => { const u = x - hx; return [hx + u * co, y, hz + z - Math.abs(u) * Math.abs(sn)]; };
    for (let i = 0; i < np; i++) { const x = s * (D.arch - (i + .5) * pw), h = D.spring + Math.sqrt(Math.max(.02, D.arch ** 2 - (Math.abs(x) + .02) ** 2)); rbox(S.wood, [x, h / 2, 0], [pw - .015, h, .11], .02, jitter(wd[i % 3], r, .07), { m: 1, seed: r() * 9, wob: .006 }); }
    for (const y of [.55, 1.65]) rbox(S.wood, [s * D.arch * .5, y, .075], [D.arch * .92, .13, .05], .015, col(92, 58, 34), { m: 0, seed: 2, wob: 0 });
    S.wood.warp = doorT; }
  { const g = new THREE.PlaneGeometry(1.9, 2.5, 10, 12), m = new THREE.Matrix4().makeTranslation(0, 1.2, -.93); S.glow.geom(g, m, WHITE1, { colorFn: v => { const q = Math.exp(-((v.x / .42) ** 2 + ((v.y + .75) / .75) ** 2)); return new THREE.Color(.10 + 2.2 * q, .045 + 1.15 * q, .02 + .32 * q); } }); }
  box(-D.arch, D.arch, -.1, .05, -1.0, .3, col(206, 186, 156), { wob: 0 });

  // ---- torches
  for (const s of [-1, 1]) { const x = s * 1.76, z = .44, m = (y, zz) => new THREE.Matrix4().makeTranslation(x, y, zz); S.metal.geom(new THREE.CylinderGeometry(.15, .07, .30, 8), m(1.52, z), col(96, 72, 46)); S.metal.geom(new THREE.CylinderGeometry(.17, .17, .05, 8), m(1.66, z), col(186, 140, 70)); S.metal.geom(new THREE.CylinderGeometry(.03, .03, .42, 6), m(1.22, z), col(70, 54, 40)); S.metal.geom(new THREE.BoxGeometry(.07, .3, .3), m(1.42, z - .15), col(70, 54, 40)); flame(x, 1.90, z, 1.7); }

  // ---- banners with gold trim, a star, and a rod
  for (const s of [-1, 1]) { const x = s * 2.78, top = 3.86, w = .60, h = 2.0, tip = .52, z = s < 0 ? .46 : .46, wave = (u, v) => Math.sin(v * 4.2 + s) * .035 * v + Math.cos(u * 3) * .02;
    const panel = (B, k, dz, C) => { const NU = 8, NV = 14, o = B.count; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = i / NU * 2 - 1, v = j / NV, W = w + k, y = top - v * (h + k + (tip) * (1 - Math.abs(u))); B.v(x + u * W, y, z + dz + wave(u, v), 0, .05, 1, C(u, v)); } for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const q = o + j * (NU + 1) + i; B.quad(q, q + NU + 1, q + NU + 2, q + 1); } };
    panel(S.petal, .10, 0, () => col(236, 168, 40)); panel(S.cloth, 0, .03, (u, v) => col(196, 30, 28).lerp(col(224, 48, 40), .5 + .5 * Math.sin(u * 3 + v * 2)));
    const g = P.star(.44, .20, .03, .012); S.petal.geom(g, new THREE.Matrix4().makeTranslation(x, top - 1.12, z + .07), col(255, 250, 238).multiplyScalar(1.6));
    const rod = new THREE.CylinderGeometry(.055, .055, 1.72, 10); rod.rotateZ(Math.PI / 2); S.gold.geom(rod, new THREE.Matrix4().makeTranslation(x, top + .02, z + .02), col(240, 170, 40)); for (const e of [-1, 1]) S.gold.geom(P.ballG, new THREE.Matrix4().makeScale(.10, .10, .10).setPosition(x + e * .88, top + .02, z + .02), col(255, 196, 50)); }

  // ---- ivy, planters and fallen stones round the foot
  const leafRow = (cx, cz, R, pts, n, k = 1) => { const cv = new THREE.CatmullRomCurve3(pts.map(([a, y]) => V(a, y, 0))); for (let i = 0; i < n; i++) { const q = cv.getPoint((i + r()) / n), a = q.x + (r() - .5) * .22, y = q.y + (r() - .5) * .34, nn = V(Math.sin(a), .35, Math.cos(a)).normalize(); P.leaf(S, V(cx + Math.sin(a) * (R + .07), y, cz + Math.cos(a) * (R + .07)), nn, .30 * k * (.7 + r() * .7), col(56, 108, 24).lerp(col(134, 166, 40), r() ** 1.6), Math.PI + (r() - .5) * 2); } };
  leafRow(-D.tx, D.tz, D.tr, [[-.75, 2.25], [-.3, 2.05], [.1, 2.35], [.55, 2.2], [1.1, 2.5]], 46); leafRow(-D.tx, D.tz, D.tr, [[-.1, 2.2], [.0, 1.6], [.08, 1.1]], 18); leafRow(-D.tx, D.tz, D.tr, [[-1.2, 4.4], [-1.1, 3.4], [-1.3, 2.6]], 22, .8);
  leafRow(D.tx, D.tz, D.tr, [[.85, 2.3], [1.0, 1.6], [.85, .8]], 34, 1.0); leafRow(D.tx, D.tz, D.tr, [[1.05, 4.0], [1.0, 3.2]], 10, .8); leafRow(-D.tx, D.tz, D.tr, [[3.0, 3.9], [3.2, 2.4], [2.9, 1.2]], 26);
  for (const [x, z, a, b, h] of [[-2.55, .75, .95, .62, .62], [2.75, .85, .95, .62, .72], [-3.4, .55, .5, .5, .4], [3.65, .95, 1.15, .5, .40]]) { box(x - a / 2, x + a / 2, -.05, h * .55, z - b / 2, z + b / 2, pick(PALE), { wob: .05 }); box(x - a / 2 + .06, x + a / 2 + .05, h * .54, h, z - b / 2, z + b / 2 - .05, pick(STONE), { wob: .05 }); }
  for (const [x, z, s, h] of [[6.55, -.7, .95, .55], [6.65, -.75, .85, 1.12], [6.3, .1, .7, .38], [7.2, -.3, .6, .4]]) box(x - s / 2, x + s / 2, h - .58, h, z - s * .42, z + s * .42, jitter(pick(STONE), r, .06), { wob: .05 });
  S.stone.tint = null; S.wood.tint = null;
  // where the glow halos go: [x, y, z, size, r, g, b]
  return { halos: [[-1.76, 1.95, .6, 2.9, 1.3, .74, .22], [1.76, 1.95, .6, 2.9, 1.3, .74, .22], [-D.tx, 3.65, D.tz + D.tr + .2, 1.2, 1, .5, .14], [D.tx, 3.65, D.tz + D.tr + .2, 1.2, 1, .5, .14], [0, .55, -.35, 1.7, 1, .72, .36]], flagBase: V(0, D.keepTop + .08, D.keepZ) };
}
