// Image C: the full world. ?orbit frees the camera, ?fly flies it (W A S D, mouse), ?layout shows the simple-shape version.
import * as THREE from 'three';
import { C } from './calib.js';
import { stage } from './stage.js';
import { buildWorldC } from './world-c.js';
import { buildSkyC } from './sky-c.js';
const near = (px, dist, fov = 24) => { const t = C.un(...px); return { target: t, pos: t.clone().add(C.eye.clone().sub(t).setLength(dist)), fov }; }, V = (x, y, z) => new THREE.Vector3(x, y, z);
const cams = {
  launch: near([215, 660, 1], 44), castle: { target: V(62.5, 9.6, .6), pos: V(33, 20.5, 22), fov: 22 }, climb: near([1270, 370, 2], 44), flag: near([575, 540, 1], 40), mid: near([1070, 480, 0], 40), nw: near([590, 330, 0], 40), low: near([860, 580, -1], 30),
  gate: { target: V(63.2, 8.4, 0), pos: V(50, 11.5, 6.5), fov: 24 },
};
let face = () => {};
stage({
  calib: C, cams, fog: [90, 620], ao: { radius: .8 }, light: { sun: 5.0, sky: 1.15, env: .36, fade: [.66, .22, .34, .66], haze: [.50, .70, .91] },
  shadow: { target: V(33, 0, -10), dist: 90, normalBias: .045, box: { left: -44, right: 44, top: 34, bottom: -34, near: 10, far: 190 } },
  orbit: { target: V(37, 1, -4), min: 12, max: 125 }, fly: true,
  build: ({ bg, scene, far, M, q }) => { face = buildSkyC(bg); buildWorldC(scene, M, far, { simple: q.has('layout') }); },
  tick: cam => face(cam),
});
