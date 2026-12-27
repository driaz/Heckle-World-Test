// ?fly: a free camera with no collision, for looking at the world from any distance and any side.
// Starts on the fixed view. at=x,y,z,yaw,pitch (world units, degrees) picks another start.
import * as THREE from 'three';
const LOOK = .0021, SPEED = 7, FAST = 4, WIDE = 55, D = Math.PI / 180;
const KEYS = { KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 1, 0], KeyQ: [0, -1, 0] };
const CSS = `#fly{position:fixed;left:14px;bottom:14px;padding:10px 13px;border-radius:9px;background:rgba(12,30,52,.74);color:#fff;font:13px/1.5 system-ui,sans-serif;pointer-events:none;user-select:none}
#fly b{display:block;font-weight:600;margin-bottom:3px}#fly dl{display:grid;grid-template-columns:auto auto;gap:0 12px;margin:0}#fly dt{font-weight:600}#fly dd{margin:0}#fly[hidden]{display:none}`;

// draw() renders a frame, setFov() changes the lens, setScale() trades sharpness for speed (1 is full)
export function fly({ cam, el, at, draw, setFov, setScale }) {
  const eul = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ'), held = new Set(), vel = new THREE.Vector3(), want = new THREE.Vector3(), step = new THREE.Vector3(), fov0 = cam.fov;
  let widen = 0, wide = false, dirty = true, dragging = false, everLocked = false, refused = false, last = 0, scale = 1, sharp = true, slow = 0, still = 0;
  const locked = () => document.pointerLockElement === el, aim = () => { cam.quaternion.setFromEuler(eul); dirty = true; };
  const place = (x, y, z, yaw, pitch) => { cam.position.set(x, y, z); eul.set(pitch * D, yaw * D, 0); wide = true; widen = 1; setFov(Math.max(WIDE, fov0)); aim(); };

  // ---- controls hint
  document.head.appendChild(document.createElement('style')).textContent = CSS;
  const hint = document.body.appendChild(document.createElement('div')); hint.id = 'fly';
  hint.innerHTML = '<b></b><dl>' + [['W A S D', 'move'], ['Q / E', 'down / up'], ['Shift', 'faster'], ['Esc', 'release the mouse'], ['H', 'hide or show this']].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('') + '</dl>';
  const say = () => { hint.firstChild.textContent = locked() ? 'Move the mouse to look around' : refused && !everLocked ? 'Hold the mouse button and drag to look around' : 'Click to look around'; };
  say();

  // ---- mouse: pointer lock where the browser allows it, otherwise drag
  el.tabIndex = 0; el.style.outline = 'none';
  const refuse = () => { refused = true; say(); };
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    el.focus(); wide = true; if (locked()) return;
    dragging = true; try { el.setPointerCapture(e.pointerId); } catch {}
    try { el.requestPointerLock?.()?.catch?.(refuse); if (!el.requestPointerLock) refuse(); } catch { refuse(); }
  });
  const drop = () => { dragging = false; }; for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, drop);
  document.addEventListener('pointerlockchange', () => { if (locked()) everLocked = true; else held.clear(); dragging = false; say(); });
  document.addEventListener('pointerlockerror', refuse);
  document.addEventListener('mousemove', e => {
    if (!locked() && !dragging) return;
    const c = v => Math.max(-250, Math.min(250, v)), k = LOOK * Math.min(1, cam.fov / WIDE); // browsers sometimes report one huge jump
    eul.y -= c(e.movementX) * k; eul.x = Math.max(-89 * D, Math.min(89 * D, eul.x - c(e.movementY) * k)); aim();
  });

  // ---- keys, by position on the keyboard so that other layouts work too
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') { drop(); document.exitPointerLock?.(); }
    if (e.code === 'KeyH' && !e.repeat) hint.hidden = !hint.hidden;
    if (KEYS[e.code]) { held.add(e.code); wide = true; e.preventDefault(); } if (e.key === 'Shift') held.add('Shift');
  });
  addEventListener('keyup', e => { held.delete(e.code); if (e.key === 'Shift') held.delete('Shift'); });
  addEventListener('blur', () => held.clear());

  const frame = t => {
    const gap = t - last, dt = Math.min(.1, gap / 1000); last = t;
    // the fixed view is a long lens, too narrow to fly with: it opens up on the first click or key
    if (wide && widen < 1) { widen = Math.min(1, widen + dt / .8); const s = widen * widen * (3 - 2 * widen); setFov(fov0 + (Math.max(WIDE, fov0) - fov0) * s); dirty = true; }
    want.set(0, 0, 0); for (const k of held) if (KEYS[k]) { const [x, y, z] = KEYS[k]; want.x += x; want.y += y; want.z += z; }
    if (want.lengthSq()) want.normalize().multiplyScalar(SPEED * (held.has('Shift') ? FAST : 1));
    vel.lerp(want, 1 - Math.exp(-dt * 12)); if (vel.lengthSq() < 1e-4 && !want.lengthSq()) vel.set(0, 0, 0);
    if (vel.lengthSq()) { step.set(vel.x, 0, -vel.z).applyQuaternion(cam.quaternion); step.y += vel.y; cam.position.addScaledVector(step, dt); dirty = true; }
    if (dirty) { // on a slow machine draw smaller while moving, then once more at full size when still
      if (!still && gap > 36) slow++; else slow = Math.max(0, slow - 1);
      if (slow > 12 && scale > .4) { scale = Math.max(.4, scale * .75); slow = 0; sharp = true; }
      if (sharp && scale < 1) { setScale(scale); sharp = false; }
      dirty = false; still = 0; draw();
    } else if (++still === 8 && !sharp) { sharp = true; setScale(1); draw(); }
  };
  if (at) place(...at);
  return { frame, place, draw, pose: () => [...cam.position.toArray(), eul.y / D, eul.x / D, cam.fov].map(v => +v.toFixed(2)) };
}
