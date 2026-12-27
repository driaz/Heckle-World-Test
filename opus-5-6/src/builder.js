// Accumulates static geometry into one buffer per material.
import * as THREE from 'three';
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
// Detail level for everything built next: 1 is Image B's close-up detail, lower values suit distant scenes.
export const lod = { q: 1 };
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.d = []; this.i = []; this.fade = null; }
  get count() { return this.p.length / 3; }
  // d = (edge wear, dirt / special, haze, seed)
  v(x, y, z, nx, ny, nz, c, e = 0, m = 0, seed = 0, haze) {
    if (this.warp) [x, y, z] = this.warp(x, y, z); if (this.tint) c = this.tint(x, y, z, c);
    const hz = haze ?? (this.fade ? this.fade(x, y, z) : 0); if (this.off) { x += this.off.x; y += this.off.y; z += this.off.z; }
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r, c.g, c.b);
    this.d.push(e, m, hz, seed); return this.count - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geom(g, mat, color, { e = 0, m = 0, seed = 0, colorFn, edgeFn } = {}) {
    const P = g.attributes.position, N = g.attributes.normal, o = this.count; _nm.getNormalMatrix(mat);
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k); const c = colorFn ? colorFn(_v) : color, ee = edgeFn ? edgeFn(_v) : e; _v.applyMatrix4(mat); _n.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize();
      this.v(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, c, ee, m, seed);
    }
    const I = g.index; if (I) for (let k = 0; k < I.count; k++) this.i.push(o + I.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(o + k);
    return this;
  }
  build(material, { cast = true, receive = true } = {}) {
    const g = new THREE.BufferGeometry(), f = (a, s) => new THREE.BufferAttribute(new Float32Array(a), s);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aD', f(this.d, 4));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1));
    const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = receive; return m;
  }
}
export const col = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
export const jitter = (c, r, a = .08) => { const k = 1 + (r() - .5) * 2 * a; return new THREE.Color(c.r * k * (1 + (r() - .5) * a), c.g * k, c.b * k * (1 + (r() - .5) * a)); };
