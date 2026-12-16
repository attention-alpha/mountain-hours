# Mountain Hours · 山の時

## Source code and models

Mountain Hours grew out of the Mount Fuji work in YANG KUN’s Cold Smoke ski project.
The game code, generators, shaders and utilities retain the MIT notice, copyright © 2026 YANG KUN.
Keep the full [MIT license](https://github.com/attention-alpha/mountain-hours/blob/main/LICENSE) with copies or substantial portions of the software.
The model generators in `fuji/rocks.py` and `fuji/sculpt.py` create the rock and guardian meshes.
The shrine, huts, vegetation, props and hikers are modeled in code.
The comparison images in `fuji/babylon/compare/` are game captures. They include the data and materials credited below.
Photographs in hiking guides were visual references only.

The optional summit walk bundles [Babylon.js](https://github.com/BabylonJS/Babylon.js) under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
The build copies the upstream license and NOTICE into the summit directory.
Real sunrise, sunset, Moon and sidereal time come from [astronomy-engine](https://github.com/cosinekitty/astronomy) 2.1.19 by Don Cross, under the MIT License (© 2019-2023 Don Cross).
The unmodified bundle and its [license](https://github.com/attention-alpha/mountain-hours/blob/main/fuji/vendor/astronomy-engine/LICENSE) are in `fuji/vendor/astronomy-engine/`; the notice also stays in the bundle's header inside the built page.
The MIT grant for source code does not replace the terms of geodata, third-party software or assets.

## Geography

- **Elevation** — 出典：国土地理院。地理院タイル（標高）を加工して作成。
  The [GSI elevation tiles](https://maps.gsi.go.jp/development/ichiran.html#dem) were decoded, resampled on local grids and quantized to decimetres.
  The files `dem10.bin`, `dem12.bin`, `dem15.bin`, `demEast.bin` and `grids.json` contain this derived surface.
  See [GSI terms](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) and [tile specification](https://maps.gsi.go.jp/development/demtile.html).
- **Paths and buildings** — © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
  The derived database `route.json` is separately available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  It is distributed in full in this repository under `fuji/` and alongside the hosted game at `/route.json`.
  The route generator filters, projects and joins features from the [Kawaguchiko](https://www.openstreetmap.org/relation/223095) and [Yoshida](https://www.openstreetmap.org/relation/19354640) routes, and an [Ōsunabashiri section](https://www.openstreetmap.org/way/148863455).
  Building footprints, names and way identifiers are part of this database.

## Recordings

The following recordings are [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
They are examples of sounds from other places, edited for this simulation.

- [Fantozzi, Grass/Sand & Stone](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) — shoe impacts.
- [TinyWorlds, Different Steps](https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) — wood, leaves, stone and gravel.
- [Corsica_S and qubodup, 42 Snow and Gravel Footsteps](https://opengameart.org/content/42-snow-and-gravel-footsteps) — snow and grit.
- [facemusic, sound 62166](https://freesound.org/people/facemusic/sounds/62166/) — restaurant ambience recorded in France, trimmed, filtered and looped for the huts.

The footstep library was edited, resampled and mixed into `steps.wav`. The hut track is `hut.mp3`.
Wind, rain and thunder are synthesized in the browser.

## Textures and sky

These [Poly Haven assets are CC0](https://polyhaven.com/license).
The game uses processed textures, packed material maps and detail from the upper hemisphere of the sky.

- [Rock Ground](https://polyhaven.com/a/rock_ground) — Rob Tuytel.
- [Rock Face](https://polyhaven.com/a/rock_face) — Dario Barresi and Greg Zaal.
- [Weathered Planks](https://polyhaven.com/a/weathered_planks) — Dario Barresi and Dimitrios Savva.
- [Qwantani Sunset PureSky](https://polyhaven.com/a/qwantani_sunset_puresky) and [Kloofendal 38d Partly Cloudy PureSky](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) — Greg Zaal and Jarod Guest.
