# Real sky (L1): `fuji/sky-astro.js`

The module turns a UTC instant and a place into the real Sun, Moon and star rotation.
It is pure and renderer-free: no clock, DOM, WebGL or Babylon types. Directions are local
`{ east, north, up }` unit vectors. In the hike's frame (`route.json`: X east, Z south, Y up)
a direction maps to `[east, up, -north]`.

```js
const sky = makeSkyAstro(Astronomy); // page build; in Node: require('./fuji/sky-astro.js')
const t = Date.UTC(2026, 11, 15, 21, 40); // 06:40 JST
sky.sun(t, sky.FUJI_SUMMIT); // { azimuth, altitude, direction }
sky.sunEvents(t, sky.FUJI_SUMMIT); // { civilDawn, sunrise, sunset, civilDusk, dip } in UTC ms
sky.moon(t, sky.FUJI_SUMMIT); // + { phase, illumination, age }
sky.stars(t, sky.FUJI_SUMMIT); // { lst, rotation, matrix } equatorial-of-date -> [east, north, up]
```

`sunEvents` uses the local calendar day for a fixed UTC offset (default +9, Japan has no DST).

## Horizon dip at the summit

A place is `{ lat, lon, height, horizon }`. `horizon` is the height of the far horizon line and
defaults to `height`, meaning flat ground and no dip. `FUJI_SUMMIT` sets `horizon: 0`: from 3,776 m
the far horizon is the sea, about 220 km away. astronomy-engine's `SearchRiseSet(..., metersAboveGround)`
then lowers the rise/set altitude by the dip and the longer refracted path. The apparent dip is
√(2h(1−k)/R) ≈ 1.8° with k = 0.13 (`horizonDip`). The Sun therefore rises about 12 minutes earlier and
sets about 12 minutes later than at sea level.

There are no measured summit times to compare with, so this part is a model, not a validated result.
Terrain on the far horizon, haze and unusual refraction over cold air are ignored. Civil twilight
stays the standard definition (centre of the Sun at −6°) and does not move with the dip.

## The constants in `weather.js`

`conditions()` hard-codes `dawn = winter ? 6.78 : 4.84` and `sunset = winter ? 16.85 : 18.85`.
For comparison (JST, from this module):

| | `weather.js` | Summit, 3,776 m, sea horizon | Fujiyoshida at 0 m (NAOJ table convention) |
| --- | --- | --- | --- |
| 2026-12-16 sunrise / sunset | 06:47 / 16:51 | 06:35 / 16:45 | 06:46 / 16:33 |
| 2026-12-22 (winter solstice) | 06:47 / 16:51 | 06:38 / 16:48 | 06:50 / 16:35 |
| 2026-06-21 (summer solstice) | 04:50 / 18:51 | 04:18 / 19:15 | 04:29 / 19:03 |

The winter dawn of 6.78 matches sea-level sunrise, not the summit.

## Connecting it later (not done in this change)

The behaviour of `weather.js` is unchanged. A later change can do this:

1. In the page, create one `sky = makeSkyAstro(Astronomy)` next to the weather state. It has no state of its own.
2. Give `conditions()` an optional real-time input, for example `conditions(scene, winter, u, seconds, preview, seed, real)`
   with `real = { utc, place }`. Without it, L0 stays exactly as it is now.
3. With `real`, take `dawn` and `sunset` as JST hours from `sky.sunEvents(real.utc, real.place)`
   (the scene windows stay relative to them). Replace the hand-built `sun` vector with
   `sky.sun(utc, place).direction` mapped to `[east, up, -north]`. `night` keeps using `sun[1]`.
4. Use the player's position for `place`: convert trail x/z back with the `route.json` origin
   (35.377, 138.74) and use the trail height. At the summit use `FUJI_SUMMIT`. On the trail, use a horizon
   of 0 on open eastern slopes, or the place's own height to stay conservative.
5. For the night sky, `celestial.js` rotates the dome with `rotation`. That can become `stars(...).rotation`,
   or the full `matrix` once the star field is real. The moon in `nocturne()` can take `moon(...).direction`
   and use `illumination` for its disc.
6. The Babylon summit (`fuji/babylon/build.mjs`) lists its shared files separately. Add the vendor bundle and
   `sky-astro.js` there when the summit starts to use the real sky.

## Size

Measured with `npm run build` before and after this change (`gzip -9` for the compressed size):

| File | Raw | gzip |
| --- | --- | --- |
| `Fuji.html` (offline) | +122,469 B (+1.4%) | +49,593 B |
| `index.html` (hosted) | +121,893 B | +49,337 B |

Almost all of it is the minified astronomy-engine bundle; `Fuji.html` also carries the longer CREDITS.md.
