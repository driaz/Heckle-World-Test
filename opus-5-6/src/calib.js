// A solved camera. un(px,py,h) maps an image pixel to the world point at height h, so a
// world can be laid out by reading pixel positions off the picture.
import * as THREE from 'three';
export const W = 1672, H = 941;
// anchor: [px, py, distance]; that pixel, at that distance along its ray, lands on the world origin
export function makeCalib({ F, pitch, yaw, anchor, CX = W / 2, CY = H / 2 }) {
  pitch = THREE.MathUtils.degToRad(pitch); yaw = THREE.MathUtils.degToRad(yaw);
  const fh = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
  const forward = fh.clone().multiplyScalar(Math.cos(pitch)).add(new THREE.Vector3(0, -Math.sin(pitch), 0));
  const right = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), upv = new THREE.Vector3().crossVectors(right, forward);
  const ray = (x, y) => forward.clone().addScaledVector(right, (x - CX) / F).addScaledVector(upv, -(y - CY) / F);
  const eye = ray(anchor[0], anchor[1]).multiplyScalar(-anchor[2]), fov = 2 * THREE.MathUtils.radToDeg(Math.atan(H / 2 / F));
  const un = (px, py, h) => { const r = ray(px, py); return r.multiplyScalar((h - eye.y) / r.y).add(eye); };
  const atDepth = (px, py, d) => ray(px, py).multiplyScalar(d).add(eye);
  const pxPerUnit = p => F / p.clone().sub(eye).dot(forward);
  const project = p => { const q = p.clone().sub(eye), d = q.dot(forward); return [CX + F * q.dot(right) / d, CY - F * q.dot(upv) / d, d]; };
  return { W, H, F, CX, CY, forward, right, upv, ray, eye, fov, un, atDepth, pxPerUnit, project };
}
// Image B: solved from the vanishing points of blockfield_direction.png (see REPORT.md)
export const B = makeCalib({ F: 2010, pitch: 15.6, yaw: 38, anchor: [522, 722, 26] });
export const { F, CX, CY, forward, right, upv, ray, eye, fov, un, atDepth, pxPerUnit } = B;
// Image C: fitted to 37 block edges and the known size of the launchers (see PLAN-C.md)
export const C = makeCalib({ F: 2600, pitch: 19, yaw: 43.5, anchor: [242, 769, 78.8] });
