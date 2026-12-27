# Report: Image C, the full world

![Reference beside the final frame](shots/c-compare.jpg)

| | |
|---|---|
| Time | about 33 minutes of a 2 hour budget (01:14 to 01:47 UTC, 27 Dec 2026). Stopped early because the full frame reads as the reference. |
| Triangles, fixed camera | 1,383,281 (cap 2,000,000) |
| Draw calls, fixed camera | 96 (cap 400) |
| With shadow and post passes | 3,885,704 triangles, 200 draw calls |
| Assets loaded | none; the page never loads the reference |

Counts are from the renderer for the fixed view. The four other views saved in `shots/` (two close-ups, two orbit views) were all lower.

## Run it

- `npm run dev`, then open `c.html`. Image B is still `index.html`.
- `c.html?orbit` frees the camera. `az`, `el` and `dist` choose a starting view (degrees and world units), and `orbit=auto` turns slowly.
- `c.html?fly` flies the camera freely, with no collision: click and move the mouse to look, W A S D to move, Q and E for down and up, Shift for faster, Esc to release the mouse, H to hide the hint. `at=x,y,z,yaw,pitch` picks another start (world units, degrees).
- `npm run standalone` builds the fly page as one file, `dist/fly/index.html`, that needs no server.
- `c.html?layout` shows the simple-shape version.
- `node scripts/capture.mjs name.jpg "" "ss=2" c.html` takes a picture. The second argument can be a close-up camera: `launch`, `castle`, `gate`, `climb`, `flag`, `mid`, `nw` or `low`.

## Fixed first, from critique round 1

- **Middle stairs:** three separate steps again. Each drops, comes forward and shifts right, with a dark joint and its own tint.
- **Ramp:** has its own wood material, with streaky grain running up the slope. It receives shadows again, at about half strength.

Both changes show in Image B (`shots/b-check.jpg`). Image B is 1,451,144 triangles and 53 draw calls. Compared with a capture from before this session, the average difference is 1.1 levels out of 255, and nearly all of it is at the stairs and the ramp.

## Reused

- The launch island and tower, the same code on both pages, placed in the same world position.
- Grass caps, brick walls, pines, bushes, coins, fences, launcher, orange blocks, flag, ramp, flowers, ivy, clouds, materials, and the light and post setup.
- To share them, `world.js` was split into `kit.js` (terraces, walls, paths), `prefabs.js` (launch island) and `stage.js` (renderer, light, post, orbit). `calib.js` now holds one camera per page.

## Built new

- **Castle** (`castle.js`): round towers laid as rings of curved blocks, battlements, arched gate with doors ajar, torches, lit windows, banners, keep and flag. It is closed at the back, with two small rear turrets.
- **Camera and layout** (`layout-c.js`): camera fitted to 37 block edges in the reference; every island placed through it.
- **Rope bridges** (four), long stone stairs, paved forecourt, and 12 instanced stepping islands.
- **Hanging undersides** that shrink course by course to a blunt point and fade into the sky.
- **Instancing** for pines, bushes, coins, stepping islands and flower clumps, plus a detail level for distant islands.
- **All-round sky:** clouds and hazed islands continue behind the camera, for orbiting.

## Biggest remaining differences, worst first

1. **Clouds.** The painting's are fluffier, with many small crisp puffs and soft wisps between them. Mine are smoother, and the lower right has less cloud. The small cloud in front of the launch island's lower left corner is missing; my attempt looked dirty, so I took it out.
2. **Grass edges.** The painting has chunky blocks in several greens with leaf texture. Mine are more even in colour, darker, and hang like fingers.
3. **Launch island is about 5% too large.** It touches the left edge of the frame, and its tower overlaps the first coin island. It is shared with Image B, so I did not resize it.
4. **Undersides are blunter.** The painting's come to clearer points with several tips, especially under the castle and the flag island, and are more slate blue.
5. **Coins are flatter.** The painted ones have a dark rim and bright white glints.
6. **Small-scale brickwork.** The painting's blocks are plumper with lighter edges. Mine are flatter, with some oversized blocks on the launch island.
7. **Castle details.** The left tower has less ivy, the torches are thinner, and the grass in front lacks the painting's warm yellow patches.
8. **Far islands** are simple stacked mounds. The painting's have small trees and broken rock.

When orbiting: seen from straight behind, the far side has fewer plants than the front. Seen from below, the sky is a plain deep blue.

## Flaws found by flying round it (27 Dec, not fixed)

From 42 close views. Worst first.

1. **See-through gap in the walkway wall.** On the back, between the bridge ledge and the castle, there is a slit of daylight under the walkway's top course of bricks.
2. **Bare panels.** The side of the stairs up to the middle island, and part of the wall behind the last flight to the castle, are plain flat slabs with no bricks.
3. **Floating pieces.** The fence on the small bush island (upper route) has two posts standing in mid-air beside the bridge. A few leaves and bare stems hang in the air beside the castle walkway, and a sprig floats off the launch island's left edge.
4. **Flowers face one way.** Clumps lean towards the fixed camera, so from behind or the side they look like tilted sticks.
5. **Plain backs.** The castle's rear wall, courtyard, and the back of the launch tower have no ivy, windows or props. The orange blocks have no rivets on their backs, tops or undersides.
6. **Rear castle turret overhangs.** One small back turret breaks through the grass rim of its island.
7. **Undersides are stepped boxes.** From below, the roots show flat dark ledges between courses, and the pale blue tips look like separate blocks, because the fade into the sky is painted on.
8. **Coin glow slides off.** The halo sits behind each coin as seen from the fixed camera, so from other sides it hangs beside the coin.
9. **Low detail up close.** Ivy leaves are large flat polygons, brick cracks turn into thin jagged lines, and shadows on bridge planks show dotted rows.
10. **Sky.** Straight up is one flat blue. Clouds are flat pictures that always turn to face you, and the far islands always draw behind everything, even if you fly past them.

## Pictures in `shots/`

`c-layout.jpg`, `c-final.jpg`, `c-compare.jpg`, `c-castle.jpg`, `c-launch.jpg`, `c-orbit-1.jpg` (low, from the front), `c-orbit-2.jpg` (from behind the castle), `b-check.jpg`.
