# Checking a build

Use Node.js 22 or later. Run commands from the repository root. No API keys are needed.

| Command | What it checks |
| --- | --- |
| `npm test` | Route length, terrain, speed, camera turns, summit bounds, audio samples, postcard compatibility, offline packaging and optional room behavior. No dependencies to install. |
| `npm run setup:summit` | Installs the pinned Babylon.js, build and material tools in the summit subdirectory. |
| `npm run test:browser` | After setup, builds the file, development site and release. Exercises seven opening sizes in three languages, touch, keyboard, maps, cairns, assisted completion, the comparison viewer and a full summit walk. |
| `npm run build:release` | Builds both walks into `dist/fuji-public/`. Serve the whole directory as the root of a static site. |
| `npm run test:hike` | After a release build, walks the full Yoshida route at the default 15× pace without overriding the simulation clock. Checks a saved certificate and the next departure. Allow about 25 minutes. |
| `npm run test:endurance` | After a release build, watches the summit for three minutes. For a three-hour run, use `npm run test:endurance -- 10800`. |

Browser checks need Chrome or Chromium. If it is installed elsewhere, set `CHROME` to the executable path. They serve local files on loopback and use temporary browser profiles. Keep the machine awake and run one suite at a time. Test screenshots and samples go under the ignored `reports/` directory for endurance runs. If a test fails, the command exits with a non-zero status.

The long summit check samples visible draw activity, WebGL status, audio context state where available, JavaScript heap and document counters. The runner alternates walking, resting and visiting the shops, and toggles snow periodically. The renderer intentionally draws less often while still. Measured render intervals include the observer. JavaScript heap and array buffers are only part of the browser's memory use.

Headless Chrome is muted. A running audio context cannot tell you how loud a step feels in headphones. Separately listen for clicks and fatigue on gravel, wood, sand and snow, including transitions. For device testing, compare the same route at the same pace and note hardware, screen resolution, heat and battery use. Check tab hiding and resuming, screen lock, reduced motion and low-power mode on the target device. A visible desktop run does not cover those cases.

## Release checklist

- Start from a clean checkout. Run the unit suite and both builds. Confirm the game opens in Japanese and remains playable in English and Chinese.
- Serve the entire release. Check the main route, `/summit/` and `/summit/compare/`. Verify that credits, the route database, the MIT license and Babylon notices are present.
- Open `dist/fuji/Fuji.html` without a server after `npm run build`. Check the map and audio after a click. Keep this file separate from the release directory.
- Use a versioned snapshot for the whole static site. To roll back, restore the previous snapshot as a unit so the HTML and hashed summit script agree.
