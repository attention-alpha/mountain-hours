const { launch, open, sleep } = require('../tools/mobile/cdp');
const assert = require('node:assert/strict');
(async () => {
  const b = await launch({ port: 9497, args: ['--enable-unsafe-swiftshader'] });
  const p = await open(b);
  try {
    const url = new URL('/', process.argv[2]).href;
    const take = async (name) => {
      if (!process.argv[3]) return;
      await sleep(550);
      await p.shot(process.argv[3] + '/' + name + '.png');
    };
    await p.viewport(390, 844, 1, true);
    await p.go(url);
    await p.until('document.querySelector("#tour")?.disabled===false', 30000);
    console.log('Ready', await p.ev('document.title'));
    assert.equal(await p.ev('typeof window.trek'), 'undefined');
    await take('opening');
    assert.equal(await p.ev('document.documentElement.lang'), 'ja');
    assert.equal(await p.ev('document.querySelector(".brand span").textContent'), '山の時');
    assert.match(await p.ev('document.querySelector("#info").textContent'), /音源と素材.*クレジットとライセンス/s);
    const select = (lang) =>
      p.ev(
        'var langBox=document.querySelector(".language");langBox.value="' +
          lang +
          '";langBox.dispatchEvent(new Event("change"))',
      );
    await select('en');
    assert.equal(await p.ev('document.title'), 'Mountain Hours · Mount Fuji · Yoshida Trail');
    assert.match(await p.ev('document.querySelector("#info").textContent'), /Audio & textures.*Credits and licenses/s);
    await take('english');
    await p.go(url + '?reload=1');
    await p.until('document.querySelector("#tour")?.disabled===false', 30000);
    assert.equal(await p.ev('document.documentElement.lang'), 'en');
    await p.tapOn('#start');
    await p.tapOn('#mapButton');
    await take('english-map');
    assert.doesNotMatch((await p.ev('$("panel").innerText')).replace(/^(日本語|中文)$/gm, ''), /[一-龥]/);
    await p.ev('$("back").click()');
    await select('zh');
    await p.tapOn('#tour');
    await p.until('document.querySelector("#walk").textContent==="停下"');
    await p.until('$("hud").classList.contains("quiet")', 12000);
    await p.tap(180, 310);
    await p.tapOn('#mapButton');
    await p.tapOn('#warp summary');
    await p.ev('$("meterJump").value=5477;$("meterJump").dispatchEvent(new Event("input"))');
    await take('map-warp');
    await p.tapOn('#jump');
    await p.until('$("where").textContent.includes("穿梭")', 10000);
    await p.tapOn('#walk');
    await p.until('$("walk").textContent==="停下"');
    await p.tapOn('#mapButton');
    await p.tapOn('#returnTrip');
    await p.until('!$("where").textContent.includes("穿梭")');
    await p.viewport(1240, 740, 1, false);
    await p.go(url + '#view=0,6389,0,1,60,20802,1346,206,1,3300');
    await p.until('$("where").textContent.includes("穿梭") && $("clock").textContent.startsWith("22")', 20000);
    await take('starry');
    await p.go(url + '#view=0,5575,0,2,1100,20802,878,-193,0,2132');
    await p.until('$("clock").textContent.startsWith("14")', 10000);
    await take('clouds');
    await p.go(url + '#view=0,6614,0,4,1210,20802,-1059,215,0,2370');
    await p.until('$("clock").textContent.startsWith("18")', 10000);
    await take('sunset');
    assert.equal(await p.ev('$("world").getContext("webgl2").getError()'), 0);
    assert.deepEqual(p.errors, []);
    console.log('Public tour, touch warp / return, three postcards, WebGL OK');
  } finally {
    console.log(p.errors);
    p.close();
    b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
