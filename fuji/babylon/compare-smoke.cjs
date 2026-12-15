// node fuji/babylon/compare-smoke.cjs https://…/ [screenshot-directory]
const {launch, open} = require('../../tools/mobile/cdp');
const assert = require('node:assert/strict');
const path = require('node:path');

async function run() {
  const {compareViews, views, viewFragment} = await import('./traverse.js');
  const root = new URL(process.argv[2]);
  const b = await launch({port:9561,args:['--enable-unsafe-swiftshader']});
  const p = await open(b);
  const ready = () => p.until('document.querySelector("#frame:not(.busy)") && document.querySelector("#la").naturalWidth===1280 && document.querySelector("#rb").naturalWidth===1280',18000);
  async function capture(id) {
    if (process.argv[3]) await p.shot(path.join(process.argv[3],id+'.png'));
  }
  try {
    for (const [w,h,lang] of [[390,844,'ja'],[375,680,'en'],[320,568,'zh'],[844,390,'zh'],[1440,900,'zh']]) {
      await p.viewport(w,h,1,w<h);
      await p.go(new URL('summit/compare/?lang='+lang,root).href);
      await ready();
      assert.equal(await p.ev('document.documentElement.lang'),lang);
      assert.ok(await p.ev('document.body.scrollWidth<=innerWidth+1'));
      await capture('width-'+w);
      if (w===390) {
        const k=await p.rect('#split');
        await p.slide(1,k.x,k.y,k.x+129,k.y);
        await p.lift(1);
        assert.ok(+(await p.ev('document.getElementById("split").value'))>69);
      }
      await p.ev('document.querySelector("#two").click()');
      assert.equal(await p.ev('document.querySelector("#frame").dataset.full'),'right');
      await p.ev('document.querySelector("#both").click()');
    }
    for (const id of compareViews) {
      await p.ev('document.getElementById("show-'+id+'").click()');
      await p.until('document.getElementById("show-'+id+'").getAttribute("aria-pressed")==="true"');
      for (const pair of ['ac','ab','bc']) {
        await p.ev('document.getElementById("pair").value="'+pair+'";document.getElementById("pair").onchange()');
        await ready();
        for (const [n,slot] of ['la','rb'].entries()) {
          assert.ok(await p.ev('document.getElementById("'+slot+'").src.endsWith("/'+pair[n]+'-'+id+'.webp")'));
        }
      }
      assert.equal(await p.ev('document.getElementById("play").href'),new URL('summit/?lang=zh#'+id,root).href);
      assert.equal(await p.ev('document.getElementById("hike").href'),new URL('?lang=zh'+viewFragment(views[id]),root).href);
    }
    await capture('winter');
    // Follow the actual winter link from the slider and return to the same place.
    const save = JSON.stringify({time:7301,pace:4,muted:true});
    await p.ev('localStorage.setItem("fuji.yoshida.1",'+JSON.stringify(save)+');localStorage.setItem("fuji.lang","ja")');
    await p.go(await p.ev('document.getElementById("play").href'));
    await p.until('document.body.classList.contains("ready")',35000);
    assert.equal(await p.ev('document.documentElement.lang'),'zh');
    await p.ev('document.getElementById("menu").click()');
    const link=await p.ev('document.getElementById("standard").href');
    assert.deepEqual(new URL(link).hash.split(',').slice(-2),['-520','-35']);
    await p.go(link);
    await p.until('document.getElementById("where")?.textContent==="火山口"',36000);
    await p.ev('document.getElementById("mapButton").click()');
    await p.until('document.getElementById("time").textContent==="不计入登顶"');
    await capture("winter-in-hike");
    assert.equal(await p.ev('document.documentElement.lang'),'zh-Hans');
    assert.equal(await p.ev('localStorage.getItem("fuji.lang")'),'ja');
    assert.equal(await p.ev('localStorage.getItem("fuji.yoshida.1")'),save);
    assert.equal(await p.ev('localStorage.getItem("fuji.summit.1")'),null);
    assert.equal(await p.ev('document.getElementById("summitStudy").href'),new URL('summit/?lang=zh',root).href);
    assert.deepEqual(p.errors,[]);
    console.log('21 comparison images, 5 sizes, touch, language, winter links, hike save and certificate OK');
  } finally {p.close();b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
