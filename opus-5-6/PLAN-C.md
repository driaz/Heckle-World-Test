# Plan: Image C, the full world

Written before any scene code. Started 01:14 UTC, 27 Dec 2026. Budget 2 hours, so stop by 03:14.

## How I read the image

**Camera.** I measured 37 block edges on 19 islands and fitted a camera to them. The painting is loose (single edges are off by up to 15 degrees), but one perspective camera explains it:

| | Image B | Image C |
|---|---|---|
| Focal length, px | 2010 | about 2600 (20.5 degrees vertical) |
| Pitch | 15.6 | 19 |
| Yaw | 38 | 43.5 |
| Pixels per world unit at the launcher | 77 | 33 |

Prop sizes agree with it. The launch pad is 33 px per unit, the middle launcher 24, the far top-left island 17. Those are the scales you get if **almost every island sits near one ground plane**. Only the castle route climbs, to about 8 units above the launch island.

**World axes.** +X goes right and away, +Z goes right and towards the viewer. Everything is axis-aligned except the castle, whose front wall is nearly level on screen, so it is turned to face back down the path.

**Islands and routes**

1. *Launch* (lower left): path, launcher, pine, two bushes, fence, and the four-terrace tower behind. Seen from almost the same local angle as in B.
2. *Flag route*: orange blocks, coin island, ramp island, arrow ramp, flag island. The fence island hangs below it.
3. *Upper route*: from the flag island up through two bridged islands (bush, pine), three stepping islands, and the top-left coin island. A second arc of five stepping islands and five coins curves right to three orange blocks.
4. *Lower route*: coin island, small island, rope bridge, fenced island, stone landing, stairs up to the middle island.
5. *Middle island*: big dirt court with the second launcher, a side island over a rope bridge, a pine islet behind, a ramp to a podium, and the start of the castle stairs.
6. *Castle climb*: flight +X, landing, flight +X, landing, flight -Z, long grass walkway, last flight +X, castle forecourt. A third rope bridge joins the small pine island to the ledge beside the stairs.
7. *Castle*: two round towers, crenellated wall, arched gate with doors ajar, banners, torches, lit windows, keep block with the flag, forecourt paving, gate posts.
8. *Side islands*: right-hand coin island with four stepping islands, coin island above the walkway.
9. *Backdrop*: ten hazed islands, cumulus banks, and one cloud in front of the launch island's base.

**What repeats from B:** launch island, tower, ramp, flag island, coin islands, fence island, orange blocks, pines, bushes, fences, coins, launcher, flowers, ivy.

**What is new:** castle, rope bridges, long stone stairs, stepping islands, inverted-pyramid undersides that are now visible all the way down, paved forecourt, an all-round sky.

## What I will reuse and how

- `calib.js` becomes a small camera factory. B keeps its numbers; C gets its own.
- `world.js` is split. The terrace, wall, scatter and slab helpers move to a shared `kit.js`. The launch island and tower become a prefab that both pages call.
- `builder.js`, `terrain.js`, `props.js` and `materials.js` are shared. They gain a detail setting (B stays at full detail) and support for instancing.
- `sky.js` keeps the cloud baker. C passes its own cloud list, placed in the round so orbiting works.
- The renderer setup and post passes in `main.js` move to a shared `stage.js`.

## Order of work

1. Fix the B regressions first: the middle stairs and the ramp.
2. Layout: simple boxes, checked by drawing the projected outlines over the reference. Commit.
3. Terrain detail on every island. Commit.
4. Castle. Commit.
5. Props, bridges, plants, backdrop, colour. Commit.
6. Orbit mode (`c.html?orbit`), budget check, captures, report.

## Budget: 2 million triangles, 400 draw calls

| Part | Triangles, planned |
|---|---|
| Launch island and tower | 350k |
| Flag island, ramp and fence islands | 300k |
| Middle island and castle climb | 400k |
| Castle and its island | 400k |
| Other islands and steppers | 250k |
| Trees, bushes, coins, flowers (instanced) | 250k |

Bricks drop from 300 to about 90 triangles and lose their hidden back face. That is invisible here, because C is drawn at less than half of B's scale.

## Risks

- The painting's walkway to the castle is flatter than any single camera allows. I will match horizontal positions and let some heights drift by a few pixels.
- The castle has to hold up from behind, so its back wall, tower tops and keep are modelled, not faked.
