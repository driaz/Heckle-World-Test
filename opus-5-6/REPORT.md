# Blockfield, built from `reference/blockfield_direction.png`

![final](shots/b-final.jpg)

## How I read the image

I worked this out from the image and a camera solve before writing the scene code. This write-up was made at the end.

**Layout.** One perspective view of blocky, axis-aligned islands floating over a sea of cloud. The block edges converge to two horizontal vanishing points. They give a focal length of about 2010 px (26.4° vertical field of view), a pitch of 15.6° and a yaw of 38°. Unprojecting the corners of every platform through that camera gave near-square, axis-aligned islands, so it is one consistent space:

- Foreground left: launch island with path, spring launcher, pine, two bushes and a fence.
- Behind it: a tower of four grass terraces. A stair climbs +X, then -Z, then winds up the tower face.
- Middle: three floating orange blocks, two coin islands, and a small island at the foot of the ramp.
- Lower middle: the fence island.
- Upper right: the goal island, with two low lobes, an upper deck, a stepped summit and a flag. The arrow ramp climbs to it.
- Far away: five hazed islands, then clouds.

**What repeats.** Moss-capped terraces with block seams, running-bond brick with quoined corners, stepped undersides, stone slabs, layered pines, lumpy bushes, post-and-rail fences, "?" coins, five-petal flowers, blade clumps and ivy.

| Geometry | Surface | Lighting |
|---|---|---|
| Rounded grass lip, hanging ragged hem, seams | Mottled grass, dirt path and its broken edge | Warm sun, high from the right and front |
| Every brick, with bevel and wobble | Cracks, moss stain, worn light edges | Cool blue fill on left faces |
| Tree tiers and lobes, bush lumps | Wood grain, paint and metal variation | Contact shade in seams and under lips |
| Coin emboss, rivets, planks, star | Arrow paint | Undersides falling to slate, then sky haze |

## What I built

Vite 8 and Three.js 0.180 with WebGL. Everything is code: no external models, textures or generators, and the reference is never loaded by the page.

- `calib.js`: the solved camera, plus `un(px, py, h)`, which turns an image pixel into a world point. Most props are placed this way.
- `terrain.js`: traces platform outlines, sweeps the moss lip and hem around them, and lays individually shaped bricks. Mostly buried bricks are skipped.
- `props.js`: trees, bushes, coins, launcher, ramp, fences, flag, flowers, plants and vines.
- `materials.js`: standard PBR materials with procedural colour, bump and roughness, all driven by one generated noise texture.
- `sky.js`: gradient dome and clouds. Each cloud is a heap of shaded puffs baked to a texture in JavaScript.
- `main.js`: 4096 px shadow map, GTAO, light bloom and a final grade.

Three.js is pinned to 0.180.0 because the newest release (0.188) no longer ships `GTAOPass`.

## Numbers

| | |
|---|---|
| Time | about 29 minutes of the 2 hour budget |
| Triangles in the scene, fixed camera | 1,566,218 |
| Draw calls in the scene, fixed camera | 85 (mostly cloud billboards) |
| Whole frame with shadow, AO and post passes | 4,695,400 triangles, 126 draw calls |

Captures are 1672 x 941, rendered at 2x internally. `b-30min.jpg` was taken at about 25 minutes. Speed on a real GPU was not measured; this machine only has software rendering.

## Biggest remaining differences

1. **Painterly finish.** The reference has hand-placed highlights, wet glints and soft edges. Mine is cleaner, more even and more like a 3D render.
2. **Brick character.** The reference mixes block sizes more freely, with darker grime. Mine is more regular, and the sunlit front bricks are brighter and more orange.
3. **Pines.** The reference tiers are crisper cones with a deep gap under each. Mine overlap more and read heavier.
4. **Far islands.** The reference ones are soft, out of focus and rocky. Mine are sharper, with visible steps.
5. **Clouds.** Similar mass and placement, but different shapes, with less blue modelling inside.
6. **Ramp.** The reference ramp faces the viewer more and looks flatter and wider.
7. **Coins and launcher ring.** Reflections are softer than the bright metal streaks in the painting.

## Run it

```sh
cd opus-5-6
npm install
npm run dev        # open the printed URL
npm run capture -- my-frame.jpg          # saves shots/my-frame.jpg, refuses to overwrite
npm run capture -- close.jpg tower       # launcher, tower, tree, ramp, summit, fence, lip, small, under
```

The capture script needs Playwright with Chromium. It uses a local install if there is one, otherwise this container's global copy. The scene is static, with a fixed camera; `?cam=tower` and the other names open the close cameras.
