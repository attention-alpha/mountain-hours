# astronomy-engine 2.1.19 (vendored)

- Upstream: https://github.com/cosinekitty/astronomy · npm `astronomy-engine@2.1.19`
- File: `astronomy.browser.min.js`, copied unchanged from the npm tarball
  (npm integrity `sha512-8yWKNf7UeNbH458h3sAJ6ZgAjE5jTXp/mNNRFoC20j2SHwZIjAQeEsBB2Q3uCFRaTCCJRv33K2XhkhZQMXoX6w==`).
- SHA-256 of the file: `f41139a87941ea017ab902b954c9389fa27ea72083d7fab4971756d7769d14e6` (checked by `test/sky-astro.test.cjs`).
- License: MIT, © 2019-2023 Don Cross. See `LICENSE` next to this file. The minified file keeps the notice in its header,
  so the offline `Fuji.html` carries it too.

Vendored instead of installed so `npm test` and the offline build keep working with no dependencies.
To update: `npm pack astronomy-engine@<version>`, copy `package/astronomy.browser.min.js` here, update the hash in the test and this file.
