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

## Critique round 1

![reference, before, after](shots/b-critique-1-compare.jpg)

A fresh judge saw only the reference and `b-final.jpg` and ranked 16 differences ([CRITIQUE-1.md](CRITIQUE-1.md)). I worked that list from the top. The sections above and below describe `b-final.jpg`; this one describes `b-critique-1.jpg`.

The judge agreed with my own list on bricks, clouds, far islands, pines, ramp and metal. It added three things I had missed or underrated: the grass rim (its #2), the island undersides (#3) and the bushes and stairs (#8, #9). Camera and island layout were judged fine and were not touched.

| | Before (`b-final`) | After (`b-critique-1`) |
|---|---|---|
| Time for the round | | about 17 minutes of the 1 hour budget |
| Triangles in the scene | 1,566,218 | 1,445,298 |
| Draw calls in the scene | 85 | 53 |
| Whole frame, triangles | 4,695,400 | 4,270,838 |
| Whole frame, draw calls | 126 | 98 |
| Mean pixel error against the reference (0 to 255) | 28.4 | 25.1 |

Pixel error is only a rough check, because small position shifts dominate it. The verdict comes from comparing crops by eye.

**Fixed or clearly closer**

- **Bricks (#1).** Mixed block sizes, some two courses tall, thin seams, one brown family, soft chips and warm lit edges in place of cracks and grain.
- **Grass rim (#2).** Flat-fronted slabs with rounded lobes, broken highlights along the top edge, no sawtooth fringe and no near-black band.
- **Undersides (#3).** Three or four thick tapering tiers of large blocks, with no loose planks. The big right-hand one now falls to cool slate.
- **Clouds and sky (#4, #16).** Each cloud is built from domes placed where the reference has them, with blue-lavender undersides. The sky is a truer azure and the lower-left wall stays dark.
- **Far islands (#5).** New rocky shapes with round trees and a boulder, drawn into a softly blurred backdrop.
- **Finish (#6).** Speckle and dotted seams are gone from grass and stone. Textures are now blended from three directions and bumps are smoothed.
- **Trees and bushes (#7, #8).** Four separate flared tiers with thick petals, a blunt tip and a thicker trunk. Bushes are overlapping leaves.
- **Upper stairs (#9).** One stone set into each mossy step.
- **Smaller props (#10 to #15).** Ramp borders with nails and a flat side, squat arrows, dark launcher well with separate coils, crisper red cap, thicker coins with a bold "?", larger ivy leaves, slimmer plants, pebbles in the dirt.

**Still off, worst first**

1. **Painted detail.** The reference has tiny leaves, tufts and flecks spilling over every grass edge. Mine is smoother and reads more like moulded plastic.
2. **Bricks.** Still more rectangular and evenly lit than the reference, with less grime and fewer rounded corners.
3. **Goal island.** The ledge left of the ramp still has bare blocks and a green lump where the reference has wide grassy steps.
4. **Clouds.** Edges are crisper than the reference, and the lower-right one is whiter and sits further right.
5. **Far islands.** The grass tops look like flat plates, and the one behind the orange blocks looks like a hat.
6. **Launcher and coins.** Better shapes, but still without the sharp mirror streaks of the painting.
7. **Bushes.** Too regular, a little like artichokes. The reference mixes one big cap with loose leaves.
8. **Coin shadows on the small islands.** Still broken smudges, not clean ovals. Not worked on.

**Got worse**

- **Middle stairs.** The slabs below the second terrace now run together into one stone column. They were more distinct before.
- **Ramp.** The side is a flat, bright orange with almost no grain. The ramp also no longer receives shadows. That was deliberate, because a hard shadow cut across it, but it sits a little less firmly in the scene.
- **Fence island.** The underside tapers faster than the reference near the bottom of the frame, so it looks narrower there.
- **Front grass edge.** The sampled patch on the front rim drifted further from the reference (average channel error 8 to 15).
- **Smaller colour drifts.** Ramp planks (1 to 5), the middle of the big tree (4 to 8), the lower terrace wall (13 to 15) and one patch of low sky (1 to 4).

## Run it

```sh
cd opus-5-6
npm install
npm run dev        # open the printed URL
npm run capture -- my-frame.jpg          # saves shots/my-frame.jpg, refuses to overwrite
npm run capture -- close.jpg tower       # launcher, tower, tree, ramp, summit, fence, lip, small, under
```

The capture script needs Playwright with Chromium. It uses a local install if there is one, otherwise this container's global copy. The scene is static, with a fixed camera; `?cam=tower` and the other names open the close cameras.
