# Contributing to Mountain Hours

You can write in Japanese, English or Chinese. A description of a single bend in the trail, a five-second sound or a reproducible camera issue makes a useful contribution.

## Start small

1. Open the [trail locally](README.md#run-locally). Find a station and use the map to jump to the spot. Copy a view link from the cairn menu if it helps someone else reproduce the scene.
2. Describe what you saw or heard, where it happened, the season, pace, language and device. For visual changes, compare the same direction, time of day and weather before and after. For motion, try a switchback at 1× and 15×.
3. Change a single thing on a branch. Run `npm test` and the relevant [browser checks](docs/testing.md). Include the commands and any device you could not test in your pull request.

## Bring a piece of a mountain

- **Field notes** can include a public trail name, approximate distance from a station, direction of view, month, surface and a short description. Separate direct observations from estimates. Leave home coordinates and other personal details out.
- **Photos, sounds and models** need permission to redistribute and adapt. Send your own work with an explicit license or link the source, author and license. Document edits, units and scale. Remove location metadata unrelated to the trail and avoid identifiable bystanders or conversations. Guide sites and reviews can be linked as references. Their images need separate redistribution rights.
- **Elevation and trails** need source, date, coverage, coordinate convention, processing steps, attribution and terms. Keep data separable from code. See [CREDITS.md](CREDITS.md) before mixing datasets.
- **Translations** live in `fuji/locale.js`, `fuji/babylon/i18n.js` and the comparison page. Keep postcard indices and saved IDs stable. Check narrow screens and the language switch while walking.

For a new mountain, start with an issue that describes one short playable route and the available data. The current loaders are Fuji-specific. A useful first proposal is a small data sample, its rights and one repeatable view. The game does not load executable code from public uploads.

## Keep the walk quiet

Try the change with automatic walking, reduced motion and muted footsteps. Preserve the ability to run the main hike offline. Changes to the default game should work without an account, host service or paid API. Keep private deployment details, personal payment images, logs and raw caches out of patches.

By submitting code, please make sure you can share it under the project's [MIT terms](LICENSE). Record asset licenses separately in [CREDITS.md](CREDITS.md).
