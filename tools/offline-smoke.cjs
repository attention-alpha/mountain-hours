const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { launch, open, sleep } = require('./mobile/cdp');

async function run() {
  const browser = await launch({ port: 9623, args: ['--enable-unsafe-swiftshader'] });
  let page;
  try {
    page = await open(browser);
    const requests = [];
    await page.c.send('Network.enable');
    page.c.on(({ method, params }) => {
      if (method === 'Network.requestWillBeSent' && /^https?:/.test(params.request.url))
        requests.push(params.request.url);
      if (method === 'Network.webSocketCreated') requests.push(params.url);
    });
    await page.viewport(320, 568, 1, true);
    await page.go(pathToFileURL(path.resolve('dist/fuji/Fuji.html')).href);
    await page.until('document.querySelector("#tour")?.disabled===false', 35000);
    assert.equal(await page.ev('document.documentElement.lang'), 'ja');
    assert.match(await page.ev('document.querySelector("#source").href'), /^blob:/);
    for (const [w, h] of [
      [320, 568],
      [358, 640],
      [390, 844],
      [461, 800],
      [568, 320],
      [844, 390],
      [1440, 900],
    ]) {
      await page.viewport(w, h, 1, w < 900);
      for (const [lang, title] of [
        ['ja', '山の時'],
        ['en', 'Mountain Hours'],
        ['zh', '山时'],
      ]) {
        await page.ev(
          'var box=document.querySelector(".language");box.value="' +
            lang +
            '";box.dispatchEvent(new Event("change"))',
        );
        await sleep(90);
        assert.equal(await page.ev('document.querySelector(".brand span").textContent'), title);
        assert.equal(await page.ev('document.title.split(" · ")[0]'), title);
        const brand = await page.rect('.brand'),
          controls = await page.rect('#homeTools');
        const label = w + '×' + h + ' ' + lang + ' ' + JSON.stringify({ brand, controls });
        assert.ok(brand && controls && brand.l >= 0 && controls.l + controls.w <= w + 1, label);
        assert.ok(
          brand.l + brand.w <= controls.l || brand.t + brand.h <= controls.t || controls.t + controls.h <= brand.t,
          label,
        );
        if (process.argv[2]) await page.shot(path.join(process.argv[2], w + '-' + lang + '.png'));
      }
    }
    await page.ev('document.querySelector("#tour").click()');
    await page.until(
      'document.querySelector("#home").hidden || getComputedStyle(document.querySelector("#home")).display==="none"',
      7000,
    );
    await sleep(1200);
    assert.equal(await page.ev('document.querySelector("#world").getContext("webgl2").getError()'), 0);
    assert.deepEqual(requests, []);
    assert.deepEqual(page.errors, []);
    console.log('Offline file, translated brand, 7 viewports, WebGL and no network requests OK');
  } finally {
    page?.close();
    browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
