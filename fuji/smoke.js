// node fuji/smoke.js http://127.0.0.1:8281/ [optional screenshot directory]
const { launch, open, sleep } = require('../tools/mobile/cdp');
const assert = require('node:assert/strict');
const path = require('node:path');
async function main() {
  const url = new URL(process.argv[2]);
  url.searchParams.set('test', '1');
  const b = await launch({ port: 9498, args: ['--enable-unsafe-swiftshader'] });
  const p = await open(b);
  try {
    const shot = async (name) => {
      if (process.argv[3]) {
        await sleep(250);
        await p.shot(path.join(process.argv[3], name + '.png'));
      }
    };
    const load = async () => {
      await p.go(url.href);
      await p.until('!!window.trek', 18000);
    };
    const state = () => p.ev('trek.state');
    await p.viewport(390, 844, 1, true);
    await load();
    await shot('mobile');
    assert.equal(await p.ev('document.documentElement.lang'), 'ja');
    const select = (lang) =>
      p.ev(
        'var langBox=document.querySelector(".language");langBox.value="' +
          lang +
          '";langBox.dispatchEvent(new Event("change"))',
      );
    await select('en');
    assert.equal(await p.ev('document.title'), 'Mountain Hours · Mount Fuji · Yoshida Trail');
    await shot('english');
    await p.tapOn('#summary');
    await shot('english-settings');
    assert.doesNotMatch(await p.ev('$("trip").innerText'), /[一-龥]/);
    await p.ev('$("trip").close()');
    await select('zh');
    await p.tapOn('#start');
    await p.until('!$("hud").hidden');
    await p.tapOn('#walk');
    await p.until('trek.state.time>0', 6000);
    await p.tapOn('#walk');
    const before = await state();
    assert.ok(!before.auto);
    await p.finger(1, 240, 410);
    await p.finger(1, 93, 450);
    await p.lift(1);
    await sleep(220);
    assert.equal((await state()).time, before.time);
    assert.notEqual(await p.ev('$("arrow").style.transform'), 'rotate(0rad)');
    assert.ok((await state()).freeLook);
    await p.tapOn('#compass');
    assert.equal((await state()).freeLook, false);
    await p.tapOn('#mark');
    await p.tapOn('#phrases button');
    assert.equal((await state()).marks.length, 1);
    await p.ev('$("mark").click();$("stackStone").click();$("stackStone").click();$("notes").close()');
    assert.equal((await state()).marks[0].count, 3);
    await p.tapOn('#mapButton');
    await shot('mobile-map');
    await p.ev('$("speed").value=1;$("speed").dispatchEvent(new Event("change"))');
    await p.tapOn('#back');
    await load();
    await p.tapOn('#start');
    const after = await state();
    assert.equal(after.pace, 1);
    assert.equal(after.time, before.time);
    assert.equal(after.marks.length, 1);
    assert.equal(after.marks[0].count, 3);
    await p.ev('trek.run(50)');
    assert.equal((await state()).time, before.time + 50);
    await p.tapOn('#mapButton');
    await p.tapOn('#back');
    await p.tapOn('#reset');
    assert.equal((await state()).time, 0);
    await p.ev('trek.run(' + before.time + ')');
    assert.ok((await p.ev('$("notice").textContent')).includes('石塔'));
    console.log('Touch, look, pause, map, pace change, resume, cairn OK');
    // Warp must never replace the main save or issue its certificate.
    await p.ev('$("mapButton").click();$("warp").open=true;$("meterJump").value=6683;$("jump").click();trek.run(45)');
    assert.ok((await state()).checkpoint);
    assert.ok(!(await state()).certificate);
    assert.deepEqual(await p.ev('trek.reachable()'), [true, true, true]);
    assert.ok((await state()).edgeBlocked);
    await p.ev('$("sit").click()');
    await p.until('trek.state.sitBlend>.8');
    const pad = await p.rect('#pad');
    await p.finger(1, pad.x + 27, pad.y - 17);
    await sleep(440);
    assert.equal((await state()).walker.x, 0);
    await p.lift(1);
    await p.tapOn('#sit');
    await p.finger(1, pad.x + 27, pad.y - 17);
    await p.until('Math.hypot(trek.state.walker.x,trek.state.walker.z)>.24', 12000);
    await p.lift(1);
    await p.tapOn('#drink');
    await shot('summit-mobile');
    assert.equal((await state()).time, 21600);
    await p.ev('$("mapButton").click();$("shop").click()');
    assert.ok((await state()).walker.z > 21);
    await p.ev('$("mapButton").click();$("rim").click()');
    assert.ok((await state()).walker.x < -20);
    await shot('rim');
    await p.ev('$("mark").click();for(let j=0;j<13;j++)$("stackStone").click();$("notes").close()');
    assert.equal((await state()).marks.at(-1).count, 10);
    await p.ev('$("mapButton").click();$("returnTrip").click()');
    assert.equal((await state()).time, before.time);
    await p.ev(
      '$("mapButton").click();$("skyMode").value="cycle";$("skyMode").dispatchEvent(new Event("change"));$("resume").click();trek.sky(355)',
    );
    assert.ok((await state()).weather.night > 0.99);
    await p.ev('trek.sky(780)');
    assert.ok((await state()).weather.night < 0.01);
    await p.ev('$("walk").click();trek.look(.5);trek.skip(21601)');
    assert.ok((await state()).restartAt > 0);
    assert.ok((await state()).certificate.alt > 3700);
    await p.ev('trek.skip(61)');
    assert.ok((await state()).auto && (await state()).time < 100);
    await p.ev(
      '$("mapButton").click();$("diploma").click();$("traveler").value="山行者";$("traveler").dispatchEvent(new Event("input"))',
    );
    assert.ok(await p.ev('$("paper").toDataURL().length>25000'));
    await shot('certificate-mobile');
    await p.ev(
      '$("award").close();$("back").click();$("reset").click();trek.run(' +
        before.time +
        ');$("mark").click();$("phrases").children[2].click();$("mark").click()',
    );
    if (url.protocol !== 'file:') {
      await p.ev('$("share").click()');
      const postcard = await p.ev('$("link").value');
      assert.ok(postcard.includes('#view='));
      const saved = (await state()).time;
      await p.ev('location.hash=' + JSON.stringify(new URL(postcard).hash));
      await p.until('trek.state.checkpoint');
      assert.equal((await state()).marks[0].text, '风很大，山顶见。');
      assert.equal((await state()).marks[0].count, 4);
      assert.equal((await state()).marks[0].x, undefined);
      await p.ev('$("mapButton").click();$("returnTrip").click()');
      assert.equal((await state()).time, saved);
      assert.ok(!(await state()).checkpoint);
    } else await p.ev('$("notes").close()');
    await p.ev(
      '$("mapButton").click();$("back").click();$("reset").click();trek.run(' +
        before.time +
        ');$("mapButton").click();$("back").click()',
    );
    console.log('Warp, resume, cycle, altitude certificate and postcard controls OK');
    await p.viewport(1180, 700, 1, false);
    await shot('resume');
    for (const rate of [1, 4, 15]) {
      await p.ev('$("pace").value=' + rate + ';$("pace").dispatchEvent(new Event("change"));$("reset").click()');
      const run = async (sec) => p.ev('trek.run(' + sec + ')');
      await run(5400 / rate);
      assert.equal((await state()).time, 5400);
      if (rate === 15) await shot('trail');
      await run(16200 / rate - 1);
      assert.ok((await state()).p.i < (await state()).end);
      await run(1);
      const s = await state();
      assert.equal(s.time, 21600);
      assert.equal(s.p.i, s.end);
      assert.ok(!s.auto);
      // Reaching the summit must leave the shrine in view.
      assert.ok(Math.cos(s.gaze + 2.145) > .999 && Math.abs(s.elevation + .052) < .01);
      await p.ev('$("walk").click()');
      assert.match(await p.ev('$("panelTitle").textContent'), /抵达/);
      await p.ev('$("back").click()');
      console.log('Finish OK at ' + rate + 'x');
    }
    await p.ev('$("arrival").value="stay";$("reset").click();$("walk").click();trek.skip(21700)');
    assert.ok(!(await state()).restartAt && (await state()).watching);
    await p.ev('$("mapButton").click()');
    assert.equal((await state()).watching, false);
    await p.ev('$("back").click();$("arrival").value="loop";$("start").click()');
    for (const type of ['keyDown', 'keyUp']) {
      await p.c.send('Input.dispatchKeyEvent', { type, key: 'w', code: 'KeyW' });
      if (type === 'keyDown') await p.until('trek.state.time>0', 6000);
    }
    const paused = await state();
    await sleep(400);
    assert.equal(paused.time, (await state()).time);
    assert.equal(await p.ev('$("world").getContext("webgl2").getError()'), 0);
    assert.deepEqual(p.errors, []);
    const key = async (code, type = 'keyDown') =>
      p.c.send('Input.dispatchKeyEvent', { type, code, key: code.slice(-1).toLowerCase() });
    const press = async (code) => {
      await key(code);
      await key(code, 'keyUp');
    };
    await key('KeyD');
    await p.until('trek.state.lateral>.15');
    await key('KeyD', 'keyUp');
    await key('KeyA');
    await p.until('trek.state.lateral<-.05');
    await key('KeyA', 'keyUp');
    await key('ArrowRight');
    await p.until('trek.state.freeLook && Math.abs(trek.state.gaze-trek.state.yaw)>.15', 6000);
    await key('ArrowRight', 'keyUp');
    await press('KeyI');
    await press('KeyC');
    await p.until('!trek.state.freeLook && Math.cos(trek.state.gaze-trek.state.yaw)>.9999', 6000);
    await press('KeyR');
    await p.until('Math.cos(trek.state.gaze-trek.state.yaw)<-.9999', 7000);
    const behind = await state();
    await p.ev('trek.run(320)');
    const bend = await state();
    assert.ok(Math.cos(behind.yaw - bend.yaw) < 0.97);
    assert.ok(bend.freeLook && Math.cos(bend.gaze - behind.gaze) > 0.999);
    await p.ev('$("compass").click()');
    await p.until('Math.cos(trek.state.gaze-trek.state.yaw)>.999', 15000);
    console.log('Keyboard, GL, reverse view, world bearing on bends and recenter OK');
    await p.ev('$("mapButton").click();$("back").click()');
    await p.viewport(390, 844, 1, true);
    await p.tapOn('#winter');
    await p.tapOn('#summary');
    await p.ev('$("origin").value="6261";$("origin").dispatchEvent(new Event("change"));$("scene").value="sunrise"');
    await shot('trip');
    await p.tapOn('#apply');
    await shot('winter-home');
    await p.tapOn('#tour');
    await p.until('trek.state.auto&&trek.state.p.i>6261');
    await p.until('trek.state.audio.steps?.material==="snow"', 7000);
    const start = await state();
    assert.ok(start.winter && start.origin === '6261' && start.scene === 'sunrise');
    await p.until('$("hud").classList.contains("quiet")', 10000);
    await shot('auto');
    await p.tap(180, 330);
    await p.until('!$("hud").classList.contains("quiet")');
    await p.tapOn('#mapButton');
    const pausedAt = await state();
    assert.ok(!pausedAt.auto && pausedAt.time > start.time);
    await p.ev('$("skyMode").value="storm";$("skyMode").dispatchEvent(new Event("change"))');
    await p.tapOn('#resume');
    await p.ev('trek.sky(4.01)');
    assert.ok((await state()).weather.flash > 0.7);
    await p.until('trek.state.audio.rolls>0&&trek.state.audio.rms>0.0001', 8000);
    console.log('Storm audio', (await state()).audio);
    await p.tapOn('#sound');
    await p.until('trek.state.audio.rms<0.0001', 5000);
    await p.tapOn('#sound');
    await load();
    assert.equal((await state()).time, pausedAt.time);
    assert.equal((await state()).scene, 'storm');
    await p.tapOn('#summary');
    await p.ev('$("origin").value="sand";$("scene").value="change"');
    await p.tapOn('#apply');
    await p.tapOn('#summer');
    await p.tapOn('#tour');
    await p.until('trek.state.origin==="sand"&&trek.state.auto');
    const sand = await state();
    assert.equal(sand.marks.length, 0);
    assert.equal(sand.duration, 5400);
    await p.ev('trek.run(150)');
    assert.ok((await state()).weather.storm > 0.8);
    assert.equal((await state()).audio.steps.material, 'sand');
    await p.ev('trek.run(360)');
    assert.ok((await state()).p.y < sand.p.y - 1000);
    assert.equal((await state()).weather.storm, 0);
    await p.tapOn('#mapButton');
    await shot('sand-map');
    assert.match(await p.ev('$("panelTitle").textContent'), /大砂走/);
    await p.tapOn('#back');
    await p.tapOn('#summary');
    await p.ev('$("origin").value="0";$("apply").click()');
    assert.equal((await state()).marks.length, 1);
    assert.equal(await p.ev('$("world").getContext("webgl2").getError()'), 0);
    assert.deepEqual(p.errors, []);
    await p.ev('$("summary").click();$("origin").value="969";$("apply").click();$("start").click();trek.run(1)');
    assert.equal((await state()).audio.steps.material, 'grass');
    await p.ev('trek.run(7)');
    assert.equal((await state()).audio.steps.material, 'earth');
    console.log('Season, stage saves, weather, audio, auto, descent and switching OK');
  } finally {
    if (p.errors.length) console.error(p.errors);
    p.close();
    b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
