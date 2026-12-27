// Image B: the launch corner, seen through its own fixed camera.
import * as THREE from 'three';
import { B, un, eye } from './calib.js';
import { stage } from './stage.js';
import { buildWorld } from './world.js';
import { buildSky } from './sky.js';
const near = (px, dist) => { const t = un(...px); return { target: t, pos: t.clone().add(eye.clone().sub(t).setLength(dist)) }; };
const CAMS = { launcher: [[522, 700, 0], 9], tower: [[540, 420, 2], 13], tree: [[190, 600, 1.5], 13], ramp: [[1260, 440, -1], 13], summit: [[1330, 230, 3], 16], fence: [[1160, 760, -2], 13], lip: [[700, 820, 0], 7], small: [[1530, 600, -3], 11], under: [[960, 860, -4], 8] };
stage({
  calib: B, cams: Object.fromEntries(Object.entries(CAMS).map(([k, v]) => [k, near(...v)])), fog: [36, 230],
  shadow: { target: new THREE.Vector3(11, 0, -4), dist: 60, box: { left: -26, right: 26, top: 20, bottom: -20, near: 10, far: 110 } },
  build: ({ bg, scene, far, M }) => { buildSky(bg); buildWorld(scene, M, far); },
});
