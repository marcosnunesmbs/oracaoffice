# Modern Restaurant Cafe kit

**Building with this? Read `API.md` (one paragraph: the whole API of kit.mjs, stage.mjs and clips.mjs) and stop.**
Three lines build the place: `import { buildKit } from './kit.mjs'; const place = await buildKit({ folder: './' }); scene.add(place.group);`. The rest of this file is reference.

https://polyfork.dev/kit/modern-restaurant-cafe-01ea4c

60 of 60 parts, packed 2026-12-11.
Kits fill up over time: if this says fewer parts than the site does, re-download.

## What is in this folder

Every part twice: `<part>.glb` for any engine, `<part>.mjs` as a drop-in three.js
module with its options. `scene.glb` is the composed kit scene, the whole thing
arranged as one file.

BUILD THE WHOLE PLACE IN ONE CALL. `kit.mjs` in this folder does it:

```js
import { buildKit } from './kit.mjs';          // serve this folder over http
const place = await buildKit({ folder: './' });   // all 1158 placements, merged to a few draw calls
scene.add(place.group);                        // then place.tick(elapsedSeconds) in your loop
```

You get `place.bounds`, `place.boxes()` (a Box3 per placement tall enough to walk into),
`place.of(key)`, `place.terrain` with `place.groundAt(x, z)`, and the placed people idling.
LIGHT IT WITH `stage.mjs`, not with ACES tone mapping at exposure 1: these colours are authored for
no tone mapping under a hemisphere, a warm key and a cool rim, and the usual tutorial rig turns them
muddy. `const look = stage(renderer, scene, { time: 'day' }); look.shadows(place.group);
look.ground(place); await place.surround(); look.follow(player);` then `look.update()` each frame.
`look.setTime(0..1)` runs day to night. `place.surround()` scatters the kit's own trees past its edge.

`clips.mjs` makes any of the humanoids walk: `const anim = await animate(character);
anim.locomotion(metresPerSecond)`. The page needs an import map for `three` and `three/addons/`.

`LAYOUT.json` is the composition: 1158 placements of 57 parts, the arrangement
every picture of this kit was taken in. Each row is a part key, a position in
metres (`x`,`y`,`z`, Y up), rotations in degrees (`ry` about Y, and `rx`/`rz` where
present, applied in XYZ order: an upright turn can be written rx = rz = 180 with ry),
an optional scale `s`, and `params` — the knob values
that placement was built with, where they differ from the part's defaults.

```js
for (const p of LAYOUT) {
  const o = createAsset({ THREE, ...(p.params || {}) });   // from `${p.part}.mjs`
  o.position.set(p.x, p.y, p.z);
  const D = Math.PI / 180;   // all three, XYZ order (three.js's default): some upright rows say rx = rz = 180
  o.rotation.set((p.rx || 0) * D, (p.ry || 0) * D, (p.rz || 0) * D);
  if (p.s) o.scale.setScalar(p.s);
  scene.add(o);
}
```

The row whose part is `_terrain` is the ground rather than a model: it carries a
`module` and the knobs `terrain.mjs` was generated with.

## Using them together

The kit agrees on the knobs below. Knobs not listed here are local to one part, vary them freely.

- **`colorway`** (57 of 60 parts): 55 different option sets. Every part has this knob and its values are curated for that part, so a
  value from one part is not valid on another. Each `.mjs` lists its own in the header.

Snap positions to the 2m grid and rotate in 90 degree steps: tiles are whole 2m modules with flush edges, so copies butt seamlessly. The floor and ground tiles sit ON y=0 and their walkable top is at y=0.05 m (their own thickness), so stand what goes on them at y=0.05, and at y=0 where there is no tile. The scene editor at https://polyfork.dev/editor snaps to this automatically.

**Scale.** One shared metric scale on a 2m grid: all floor and terrace tiles are exactly 2x2m and 0.05m thick, buildings state footprints in whole 2m multiples with dead-flat side walls at the footprint edge so copies butt into rows, storey height is exactly 3.2m with the roof line at N x 3.2m, doors are 2.1m tall, counters 0.95m, tables 0.75m, seats 0.45m.

**Palette.** `#F8F5EF`, `#F3EEE6`, `#D9CBB6`, `#C9B79A`, `#A98F6F`, `#8A6E4E`, `#6B5137`, `#4A3825`, `#3B2C1E`, `#C97B4A`, `#A85436`, `#7D3A24`, `#E0A96D`, `#7E8F6B`, `#5C6E52`, `#3F4C39`, `#9FB89A`, `#2E3330`, `#1C1F1E`, `#4A4F52`, `#7A8285`, `#DADEDF`, `#ECEFF0`, `#FFFFFF`, `#C9A227`, `#A8862F`, `#E4C98A`, `#B33A3A`, `#E86A5C`, `#4E7FA8`, `#9BD5E0`, `#F8F1E7`

## Parts

60 parts. `PARTS.json` beside this file lists each one on one line: file, size, knobs with their options and defaults, colour zones, rig nodes, lit zones. `grep '"<key>"' PARTS.json` rather than opening its `.mjs`.

Every part also has its own page with renders and live options:
https://polyfork.dev/kit/modern-restaurant-cafe-01ea4c

## Building this with an AI agent?

Point it at https://polyfork.dev/prompt.txt. The same assembly contract above is
machine-readable at https://polyfork.dev/api/kits/modern-restaurant-cafe-01ea4c (the `usage` field), and it
updates as the kit fills up, which this file does not.
