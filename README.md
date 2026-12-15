# Mountain Hours · 山の時

[日本語](README.ja.md) · **English** · [简体中文](README.zh-CN.md)

Walk Mount Fuji at your own pace, or let the trail unfold while you read.

[![Sunrise on the rim of Mount Fuji in the Babylon.js summit walk](fuji/babylon/compare/c-east.webp)](https://fuji.attention-alpha.com/summit/?lang=en#east)

[Hike the Yoshida Trail](https://fuji.attention-alpha.com/?lang=en) · [Walk from the shrine to the crater](https://fuji.attention-alpha.com/summit/?lang=en) · [Compare the views](https://fuji.attention-alpha.com/summit/compare/?lang=en)

These links open the hosted demo. Its branding and online features may differ from this build.

## Choose a walk

| Route | Time | What to expect |
| --- | --- | --- |
| Yoshida Trail | 24 min at 15×, 90 min at 4×, 6 h at 1× | The fifth station, tree line, mountain huts and Kusushi Shrine. Start partway up or earn a keepsake by finishing from the fifth station. |
| Gotemba descent | About 6 min at 15× | A separate stretch of volcanic sand on the Ōsunabashiri. |
| Summit walk | About 81 seconds, then stay as long as you like | A small Babylon.js scene with a free camera, shrine, shops and crater rim. |

Choose **Auto hike** to walk hands-free. In **Settings**, choose **Day & night** to watch the light change, then decide whether to stay or start again after arrival. Each day takes 16 minutes. Keep the tab visible alongside your book or work. The walk pauses when hidden.

Drag to look around, press **C** to face the trail, **Space** to pause or resume and **M** for the map. Use **W/S** to move and **A/D** to step sideways. At the summit, walk around, sit down or have a drink. The map lets you visit other spots without replacing your saved trip.

The scenery uses real elevation and path data. Weather, snow, walking times and parts of the terrain are simulated. Storm scenes contain flashes and thunder. Reduced motion suppresses flashes and head bob. This is a game. Please use official guidance for real hikes.

## Run locally

Use Node.js 22 or later and a WebGL 2 browser. Japanese is the default. Add `?lang=en` or `?lang=zh` to the URL, or use the language menu.

```sh
git clone https://github.com/attention-alpha/mountain-hours.git
cd mountain-hours
npm start
```

Open [the local trail](http://127.0.0.1:8281/?lang=en). The main hike has no package installation step. Progress stays in this browser. The static build needs no account, keys, backend or connection to the hosted demo.

**Take it offline** with `npm run build`. Open `dist/fuji/Fuji.html` directly. It includes the hike, elevation, route, textures, recordings and credits. Browser storage for local files varies. Link sharing and the separate summit study require the HTTP version.

**Include the summit study** by stopping the server and running the following commands.

```sh
npm run setup:summit
npm run build:all
npm run serve
```

Open [the summit](http://127.0.0.1:8281/summit/?lang=en) or [the comparison viewer](http://127.0.0.1:8281/summit/compare/?lang=en). Use `npm run build:release` to generate a complete static site in `dist/fuji-public/` with local test controls removed. Preview with `npm run serve:release`.

## Make a contribution

Field notes, licensed sounds, translations and fixes for low-power devices are welcome. See [Contributing](CONTRIBUTING.md), [how the two renderers share the mountain](docs/architecture.md) and the [test guide](docs/testing.md).

```sh
npm test
```

## Credits

Game code is available under the [MIT license](LICENSE), with thanks to Huisky. The terrain is derived from [GSI elevation tiles](https://maps.gsi.go.jp/development/ichiran.html#dem). The [route database](fuji/route.json) is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under ODbL 1.0. See [full credits](CREDITS.md) for materials, recordings and third-party licenses.
