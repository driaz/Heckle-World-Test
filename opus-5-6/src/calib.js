// Camera solved from the vanishing points of the reference (see REPORT.md).
// un(px,py,h) maps an image pixel to the world point at height h, so the world
// can be laid out by reading pixel positions off the picture.
import * as THREE from 'three';
export const W = 1672, H = 941, F = 2010, CX = 836, CY = 470.5;
const pitch = THREE.MathUtils.degToRad(15.6), yaw = THREE.MathUtils.degToRad(38);
const fh = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
export const forward = fh.clone().multiplyScalar(Math.cos(pitch)).add(new THREE.Vector3(0, -Math.sin(pitch), 0));
export const right = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
export const upv = new THREE.Vector3().crossVectors(right, forward);
export const ray = (x, y) => forward.clone().addScaledVector(right, (x - CX) / F).addScaledVector(upv, -(y - CY) / F);
export const eye = ray(522, 722).multiplyScalar(-26);
export const fov = 2 * THREE.MathUtils.radToDeg(Math.atan(H / 2 / F));
export function un(px, py, h) { const r = ray(px, py); return r.multiplyScalar((h - eye.y) / r.y).add(eye); }
export function atDepth(px, py, d) { return ray(px, py).multiplyScalar(d).add(eye); }
export function pxPerUnit(p) { return F / p.clone().sub(eye).dot(forward); }
