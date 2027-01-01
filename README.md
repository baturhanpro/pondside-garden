# Pondside — 池畔

An explorable 3D pondside garden in late-afternoon light. Fourteen plant species are
modelled individually from scratch, scattered around an irregular pond, and can be
discovered by touching them. A field guide keeps what you have found, and a cinematic
tour walks the pond for you.

Nothing is downloaded at runtime and there is no build step — Three.js is vendored
into `vendor/`, so the garden runs offline.

## Running it

The garden uses ES modules and an import map, so it needs to be served over HTTP
(opening `index.html` from the file system will not work).

```bash
cd pondside-garden
node serve.mjs          # then open http://localhost:5173
```

`npm start` does the same thing. Any other static server works too
(`python -m http.server`, `npx serve`, …).

**Live:** <https://baturhanpro.github.io/pondside-garden/> (GitHub Pages, free —
a public repo on the free plan).

### Publishing

```bash
node stage.mjs           # copy only what the site needs into dist/
node publish-pages.mjs   # push dist/ to the gh-pages branch
```

The source lives on `main`; Pages serves the `gh-pages` branch. `stage.mjs` keeps
QA screenshots, the README and the dev server out of the published tree.

## What is in it

| | |
|---|---|
| **Fourteen species** | Water-lily, Sacred Lotus, Yellow Iris, Blue Flag Iris, Cattail, Common Reed, Bulrush, Water Mint, Arrowhead, Water Plantain, Hosta, Lady Fern, Wild Strawberry, Purple Loosestrife |
| **Free exploration** | Drag to orbit the pond, scroll or pinch to zoom, right-drag to pan. `V` switches to a first-person walk along the bank |
| **Plant discovery** | Tap or click any plant — the card tells you what it is and adds it to your guide |
| **Field guide** | All fourteen species with a rendered thumbnail, notes, family and habitat. Your finds persist between visits |
| **Cinematic tour** | A slow six-stop camera path with captions in your language |
| **Natural light** | Low sun, long shadows, sky-based image lighting, and a time-of-day slider from 06:00 to 20:00 |
| **English / 中文** | English on a first visit; switch at any time and the choice is remembered |

### Controls

| Desktop | |
|---|---|
| Drag | Orbit the pond |
| Scroll | Zoom |
| Right-drag | Pan |
| `V` | Toggle walk / orbit |
| `W A S D` / arrows | Walk |
| Drag | Look around (in walk mode) |
| `Shift` | Hurry |
| `T` | Start or stop the tour |
| `L` | Switch language |
| `G` | Open the field guide |
| `Esc` | Close the guide or the plant card |

On a phone, one finger orbits and two fingers zoom and pan; in walk mode a thumb stick
appears at the bottom left and dragging the right of the screen looks around.

## How it is put together

```
index.html            markup + import map
serve.mjs             zero-dependency static server
src/
  main.js             renderer, input, camera modes, frame loop
  core/sky.js         sky dome, sun rig, image-based lighting, fog
  core/walker.js      first-person walk along the bank
  world/terrain.js    the heightfield, the pond basin, the ground
  world/water.js      the pond surface shader
  world/scenery.js    willows, stones, a fallen log, meadow grass
  plants/geometry.js  the modelling toolkit (leaves, petals, tubes, pads)
  plants/species.js   the fourteen species and their bilingual metadata
  plants/scatter.js   placement, instancing, per-instance variation, wind
  sim/discovery.js    what has been found
  sim/tour.js         the cinematic camera path
  ui/i18n.js          every string, in English and Chinese
  ui/hud.js           the DOM interface
  ui/thumbs.js        field-guide thumbnails
  ui/styles.css       the interface styling
vendor/               Three.js r188 + OrbitControls (vendored, offline)
```

The height function in `world/terrain.js` is the single source of truth: the terrain
mesh, the water's depth map, plant placement and the walk camera all read from it, so
the shoreline agrees everywhere.

Plants are real geometry — every leaf has a midrib and a curl, petals are cupped
surfaces, stems are tapered tubes swept along curves. Each species is built as three
variants and drawn as an `InstancedMesh`, so roughly 500 individually modelled plants
still cost only a handful of draw calls.

## Notes on stability

- The shadow map is rendered on demand rather than every frame, and the sun only
  changes when you move the light slider.
- The water shader discards fragments above the shoreline and reads the terrain
  height map for depth, so there is no z-fighting at the waterline.
- Plant materials are opaque, so nothing is alpha-sorted and nothing pops.

A flicker check (freezing all animation and comparing consecutive frames) returns
bit-identical frames from every viewpoint tested, including grazing the waterline,
close-up foliage, straight into the sun and top-down over the pond.
