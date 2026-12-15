# How the hike fits together

## A browser and a mountain

The main walk is a static WebGL 2 application. `fuji/build.js` joins the small shared utilities in `src/` with the route, scenery, weather, sound and interface modules in `fuji/`. The order in the builder matters. There is no runtime package loader.

- **Geography** lives in `fuji/route.json`, `grids.json` and four binary elevation grids. The local origin is 35.377° N, 138.74° E. X increases east and Z south, in metres. `trail.js` samples the path and builds the time curve. A fixed six-hour ascent is distributed along the terrain. The independent Gotemba descent has a separate curve.
- **Walking and the camera** use `motion.js` and `game.js`. The ordered route, free look and local summit movement have different state. `plaza.mjs` describes the walkable plaza. A map jump uses a temporary visit so it does not replace the saved trip.
- **Scenery and weather** use `ground.js`, `landscape.js`, `geology.js`, `celestial.js` and `weather.js`. The weather is simulated. A view link records a seed and time so another person can open a similar view. `footsteps.js` and `life.js` mix recorded steps, synthesized weather and hut ambience.
- **Progress** uses browser storage. `journey.js` handles scenic links and the souvenir certificate. Existing save and postcard keys are intentionally stable across the name change. A different origin has its own storage.

## Why the summit has a separate entry point

The main trail already streams scenery as the hiker moves. Keeping its entry independent lets the whole route run without loading the other renderer. The Babylon.js study in `fuji/babylon/` uses the same coordinate frame, shrine models, terrain sources, weather helpers and recordings. Its own renderer handles materials, shadows and the short camera path. The comparison viewer uses fixed captures with known view parameters. Several visual variables change at once, so it cannot measure engine quality in isolation.

Maintaining two renderers costs extra integration testing. A full migration would need equivalent long-route memory, mobile power, first load, controls, audio, save and accessibility checks. A quiet summit loop measures only part of that work.

## Static distribution and optional presence

The default build is self-contained. The game never requests a remote room on a normal static host. No service credentials, deployment account or separate server checkout are necessary. All textures, recordings and terrain files used by the browser ship with the build.

A host that implements the summit protocol can opt in with `node fuji/babylon/build.mjs --release --lobby`. This adds a marker to the main document. Only an HTTPS game at the summit can open the same-origin path `/summit/fuji` over WebSocket. The portable file and Babylon.js study always run solo. Room messages do not carry cairns, certificate names or save data.

| Direction | Example payload | Meaning |
| --- | --- | --- |
| Server → new visitor | `{"self":"a","peers":[]}` | Temporary visitor ID and initial peers |
| Hiker → server | `{"x":1.2,"z":0,"sit":false,"action":"wave"}` | Metres relative to the plaza, seated state and one optional gesture |
| Server → others | `{"id":"a","x":1.2,"z":0,"sit":false,"action":"wave"}` | Visible update tagged by the server |
| Server → others | `{"left":"a"}` | Visitor departed |

Initial peers have an ID, coordinates and seated state. Actions are an empty string, `wave` or `drink`. The host owns membership, origin checks, bounds, message rate and identifiers. On disconnect the hiker stays in the single-player scene. The client closes the connection on leaving the summit or hiding the tab.

An independent host should pin a reviewed game commit, build its own release and serve the resulting assets together. Keep hosting credentials and operations in the host project. Bring changes to shared terrain, rendering, accessibility and translations back to this repository so a fork keeps the entire offline hike.

## Another mountain

The existing generators, coordinate utilities and renderer are useful starting points. Stations, scenery rules, labels and summit geometry still assume Fuji. Before generalizing the loader, test a second small route with independent data attribution, local projection, path continuity, walking time and a repeatable camera position. See [Contributing](../CONTRIBUTING.md).
