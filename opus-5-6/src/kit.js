// Shared building kit: terraces with grass caps and brick walls, slabs, stairs, dirt paths and scattered plants.
// Both pages build with it. A kit owns one Builder per material and flushes its terraces island by island.
import * as THREE from 'three';
import { Builder, col, jitter, lod } from './builder.js';
import { grassCap, wall, rbox, inset, GREYS, BRICKS } from './terrain.js';
import { rng, n2 } from './noise.js';
import * as P from './props.js';
const { WHITE, YEL } = P;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const segD = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
export const either = (...f) => (x, z) => Math.max(...f.map(g => g(x, z)));
export const TAN = [col(190, 148, 100), col(178, 134, 88), col(168, 124, 80)];
const KINDS = ['grass', 'stone', 'wood', 'leaf', 'vine', 'blade', 'petal', 'paint', 'gold', 'metal', 'decal', 'cloth', 'ramp', 'glow'];
const newSet = () => { const S = {}; for (const k of KINDS) S[k] = new Builder(); return S; };

export function makeKit(calib, { simple = false, pal, def = {} } = {}) { // def: terrace options used unless an island overrides them
  const { un } = calib, S = newSet(); let solids = [], caps = [], seed = 1;
  const K = { S, un, simple, calib };
  K.setFade = f => { for (const k in S) S[k].fade = f; };
  // soft dirt field: 0.5 at radius r (world units) around a poly-line given in image pixels
  K.pathW = (r, p) => (x, z) => { let d = 99; if (p.length === 1) d = Math.hypot(x - p[0].x, z - p[0].z); for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segD(x, z, p[i], p[i + 1])); return Math.max(0, Math.min(1, .5 + (r - d) * .8)); };
  K.path = (h, r, ...px) => K.pathW(r, px.map(q => un(q[0], q[1], h)));
  K.terrace = (rects, top, bottom, o = {}) => { o = { ...def, ...o }; const s = { rects, top: top - .1, bottom }; caps.push({ rects, top, o, s }); solids.push(s); return s; };
  // lean the masonry in towards the middle of the island as it goes down
  const taper = (c, y0, k) => { const f = (a, i, m) => m(...c.rects.map(r => r[i])), cx = (f(0, 0, Math.min) + f(0, 1, Math.max)) / 2, cz = (f(0, 2, Math.min) + f(0, 3, Math.max)) / 2; return (x, y, z) => { const q = 1 - k * Math.max(0, y0 - .25 - y); return [cx + (x - cx) * q, y, cz + (z - cz) * q]; }; };
  K.flush = () => { // build walls once every neighbour is known, so buried bricks are skipped
    for (const c of caps) { const o = c.o, others = solids.filter(s => s !== c.s); seed++; K.setFade(o.fade);
      if (!o.noGrass) (simple ? plainCap : grassCap)(S.grass, c.rects, c.top, { dirt: o.dirt, hem: o.hem ?? .52, r: o.r ?? .30, seed, blk: o.blk, cleft: o.cleft });
      let y = c.top - (o.hem ?? .52) * .66; const y0 = y; (o.tiers ?? [[0, c.top - c.s.bottom]]).forEach(([k, h, chh], i) => { const pl = i ? (o.pal2 ?? o.pal ?? pal) : o.pal ?? pal; S.stone.warp = o.taper ? taper(c, y0, o.taper) : null; if (simple) plainWall(S.stone, k ? inset(c.rects, k) : c.rects, y, y - h); else wall(S.stone, k ? inset(c.rects, k) : c.rects, y, y - h, { seed: seed * 9 + i, solids: others, ch: chh ?? o.ch, bw: i ? (o.bw2 ?? 1.7) : o.bw, pal: pl, moss: i ? 0 : o.moss ?? .55, bev: o.bev ?? (i ? .12 : .05) }); y -= h - .02; }); S.stone.warp = null;
      if (!o.noTufts && !simple) scatter(c, others); }
    solids = []; caps = [];
  };
  const inside = (rs, x, z, k = 0) => rs.some(r => x > r[0] + k && x < r[1] - k && z > r[2] + k && z < r[3] - k);
  const scatter = (c, others) => { const r = rng(seed * 7), dirt = c.o.dirt ?? (() => 0); for (const q of c.rects) { const N = (q[1] - q[0]) * (q[3] - q[2]) * (c.o.dens ?? 26); for (let i = 0; i < N; i++) {
    const x = q[0] + r() * (q[1] - q[0]), z = q[2] + r() * (q[3] - q[2]), d = dirt(x, z) + (n2(x * 2, z * 2) - .5) * .35; if (d > .50 || !inside(c.rects, x, z, .06) || others.some(s => s.top > c.top - .3 && s.bottom < c.top && inside(s.rects, x, z, -.04)) || c.o.keep?.(x, z)) continue;
    const near = d > .30, wallNear = others.some(s => s.top > c.top + .3 && s.bottom < c.top && inside(s.rects, x, z, -.28)), cl = n2(x * 1.3 + 5, z * 1.3); if (!near && !wallNear && r() > cl * 1.1) continue;
    if (r() < .035 && !near) { P.blossom(S, V(x, c.top + .05, z), V(0, 1, 0), .045 + r() * .03, WHITE, YEL, r); continue; }
    P.tuft(S, V(x, c.top - .02, z), wallNear ? .18 + r() * .16 : near ? .10 + r() * .07 : (r() < .06 ? .24 : .07 + r() * .08), r, col(76, 122, 22), col(168, 184, 40), Math.ceil((near ? 6 : 4) * (lod.q < 1 ? .75 : 1))); } } };
  K.slab = (B, x0, x1, y0, y1, z0, z1, c, o = {}) => rbox(S.stone, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], .05, c, { wob: .015, seed: x0 * 3 + z0, ...o });
  // plants, flowers and coins placed from their pixel in the image
  K.fl = (h, list) => list.forEach(([x, y, hh, s, c, cc]) => { const g = un(x, y, h); g.y -= .02; P.flower(S, g, hh, s, c, (x * 7 + y) | 0, cc); });
  K.pl = (x, y, h, s, i, o) => P.plant(S, un(x, y, h), s, i, o);
  // the same kit reading pixels through another page's camera
  K.through = c => { const T = { ...K, un: c.un }; T.path = (h, r, ...px) => K.pathW(r, px.map(q => c.un(q[0], q[1], h))); T.fl = (h, list) => list.forEach(([x, y, hh, s, col, cc]) => { const g = c.un(x, y, h); g.y -= .02; P.flower(S, g, hh, s, col, (x * 7 + y) | 0, cc); }); T.pl = (x, y, h, s, i, o) => P.plant(S, c.un(x, y, h), s, i, o); return T; };
  // props that a page may swap for instanced copies
  K.tree = (p, h, sd) => P.tree(S, p, h, sd); K.bush = (p, R, sd, o) => P.bush(S, p, R, sd, o); K.coin = (p, R, yaw) => P.coin(S, p, R, yaw);
  K.fence = (posts, o) => P.fence(S, posts, o); K.vine = (...a) => P.vine(S, ...a); K.rbox = rbox; K.grassCap = grassCap;
  K.emit = (to, M, tag = '') => { for (const k in S) if (S[k].count) { const m = S[k].build(M[k], { cast: k !== 'decal' && k !== 'glow', receive: k !== 'decal' }); m.name = tag + k; to.add(m); } };
  K.reset = () => { for (const k in S) S[k] = new Builder(); };
  return K;
}
// layout stand-ins: a green slab with its dirt painted on, and plain tiers
const box = (B, r, y0, y1, c) => rbox(B, [(r[0] + r[1]) / 2, (y0 + y1) / 2, (r[2] + r[3]) / 2], [r[1] - r[0], y1 - y0, r[3] - r[2]], .04, c, { wob: 0, wear: 0 });
const plainCap = (B, rects, y, { hem }) => { for (const r of rects) box(B, r, y - hem, y, new THREE.Color(1, 1, 1)); };
const plainWall = (B, rects, y1, y0) => { for (const r of rects) box(B, r, y0, y1, BRICKS[0]); };
