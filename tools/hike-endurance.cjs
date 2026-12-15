// Test the shipping game at its default 15x pace. No clock override is used.
const { launch, open, sleep } = require('./mobile/cdp');
const path = require('node:path');
const { createServer } = require('./serve.cjs');
const server = createServer(path.resolve(__dirname, '../dist/fuji-public'));
const fs = require('node:fs'),
  assert = require('node:assert/strict');
(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const b = await launch({ port: 9563, args: ['--enable-unsafe-swiftshader'] });
  const out = path.resolve(__dirname, '../reports/hike-' + Date.now());
  let p;
  try {
    console.log('Report:', out);
    p = await open(b);
    const network = [];
    await p.c.send('Network.enable');
    p.c.on(({ method, params }) => {
      if (method === 'Network.webSocketCreated') network.push(params.url);
      if (
        method === 'Network.requestWillBeSent' &&
        /^https?:/.test(params.request.url) &&
        new URL(params.request.url).hostname !== '127.0.0.1'
      )
        network.push(params.request.url);
    });
    await p.viewport(1280, 720, 1, false);
    await p.go('http://127.0.0.1:' + server.address().port + '/');
    await p.until('document.getElementById("tour")?.disabled===false', 40000);
    assert.equal(await p.ev('document.documentElement.lang'), 'ja');
    assert.equal(await p.ev('typeof window.trek'), 'undefined');
    assert.equal(await p.ev('localStorage.getItem("fuji.summit.1")'), null);
    assert.equal(await p.ev('document.getElementById("pace").value'), '15');
    assert.equal(await p.ev('document.getElementById("arrival").value'), 'loop');
    await p.shot(out + '/start.png');
    await p.ev('document.getElementById("tour").click()');
    const t = Date.now(),
      samples = [];
    await p.ev(
      'window.trackLive=true;window.rafTimes=[];window.lastFrame=performance.now();requestAnimationFrame(function next(now){if(now>lastFrame)rafTimes.push(now-lastFrame);lastFrame=now;if(trackLive)requestAnimationFrame(next)})',
    );
    let last = -1,
      top = false,
      restarted = false,
      at;
    for (let i = 0; i < 261; i++) {
      const wall = +((Date.now() - t) / 1000).toFixed(2);
      const row = await p.ev(`(()=>{
       const text=id=>document.getElementById(id).textContent;
       return {progress:JSON.parse(localStorage.getItem('fuji.yoshida.1'))?.time,
       altitude:text('alt'),place:text('where'),sky:text('clock'),quiet:document.getElementById('hud').classList.contains('quiet'),
       gl:document.getElementById('world').getContext('webgl2').getError(),peak:!document.getElementById('summit').hidden,
       cert:JSON.parse(localStorage.getItem('fuji.summit.1'))?.record?.alt||0};
     })()`);
      const mem = await p.c.send('Runtime.getHeapUsage');
      row.heap = Math.round(mem.usedSize / 1048576);
      row.wall = wall;
      samples.push(row);
      console.log(JSON.stringify(row));
      assert.equal(row.gl, 0);
      assert.deepEqual(p.errors, []);
      assert.deepEqual(network, []);
      fs.appendFileSync(path.join(out, 'data.jsonl'), JSON.stringify(row) + '\n');
      if (row.peak && !top) {
        top = true;
        at = wall;
        assert.equal(row.progress, 21600);
        assert.ok(row.cert >= 3700);
        await p.shot(out + '/arrival.png');
      }
      if (top && !row.peak) {
        assert.ok(row.progress < 450);
        assert.ok(row.cert >= 3700);
        restarted = true;
        await p.shot(out + '/restart.png');
        break;
      }
      if (!row.peak && Number.isFinite(row.progress)) {
        assert.ok(row.progress >= last);
        last = row.progress;
      }
      if (i % 6 === 1 || wall > 1422) await p.shot(out + '/' + Math.round(wall) + '.png');
      await sleep(wall > 1422 && wall < 1445 ? 1800 : 7500);
    }
    const frames = await p.ev('window.trackLive=false;rafTimes');
    frames.sort((a, b) => a - b);
    const summary = {
      top,
      restarted,
      at,
      network,
      n: frames.length,
      p95: frames[Math.floor(0.95 * frames.length)],
      p99: frames[Math.floor(0.99 * frames.length)],
      worst: frames.at(-1),
      long: frames.filter((n) => n > 100).length,
      errors: p.errors,
    };
    fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify({ samples, summary }, null, 2));
    console.log(summary);
    assert.ok(top && restarted);
    assert.deepEqual(p.errors, []);
  } finally {
    p?.close();
    b.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
