// Run with Node 22 and Chrome against an existing local release at dist/fuji-public.
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { launch, open, sleep } = require('./mobile/cdp');
const { createServer } = require('./serve.cjs');
const total = Number(process.argv[2] || 180);
if (!Number.isSafeInteger(total) || total < 90) throw Error('Specify a whole number of seconds, at least 90.');
const root = path.resolve(__dirname, '../dist/fuji-public');
const server = createServer(root);
const chunk = fs.readdirSync(path.join(root, 'summit')).find((f) => /^walk-[A-Z0-9]{8}\.js$/.test(f));
if (!chunk) throw Error('Build with npm run build:release first.');
const out = path.resolve(__dirname, '../reports/endurance-' + Date.now());
function monitor() {
  const gl = document.querySelector('canvas').getContext('webgl2');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  let renders = 0,
    gaps = [],
    wall = performance.now(),
    lastPaint = null,
    totalPaints = 0,
    loss = 0,
    hidden = 0,
    draws = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hidden++;
  });
  gl.canvas.addEventListener('webglcontextlost', () => loss++);
  for (const name of ['drawElements', 'drawArrays', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const draw = gl[name].bind(gl);
    gl[name] = function (...args) {
      draws++;
      return draw(...args);
    };
  }
  function sample(now) {
    if (draws > 0) {
      if (lastPaint !== null && now > lastPaint) gaps.push(now - lastPaint);
      totalPaints++;
      renders++;
      lastPaint = now;
      draws = 0;
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
  window.readMeter = () => {
    const since = performance.now() - wall;
    wall = performance.now();
    gaps.sort((a, b) => a - b);
    const quant = (q) => +(gaps[Math.min(gaps.length - 1, Math.floor(q * gaps.length))] || 0).toFixed(2);
    const val = (id) => document.getElementById(id);
    const result = {
      s: +(since / 1000).toFixed(3),
      drawHz: +((renders * 1000) / since).toFixed(1),
      renders,
      totalPaints,
      p50: quant(0.5),
      p95: quant(0.95),
      max: quant(1),
      over250: gaps.filter((g) => g > 250).length,
      hidden,
      loss,
      gl: gl.getError(),
      lost: gl.isContextLost(),
      visibility: document.visibilityState,
      clock: val('hour').textContent,
      place: val('place').textContent,
      alt: val('height').textContent,
      walking: val('play').getAttribute('aria-pressed') === 'true',
      audio: val('sound').getAttribute('aria-pressed') === 'true',
      snow: val('to-snow').getAttribute('aria-pressed') === 'true',
      cycle: val('to-cycle').getAttribute('aria-pressed') === 'true',
    };
    gaps = [];
    renders = 0;
    return result;
  };
  return {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    resolution: [gl.canvas.width, gl.canvas.height],
    dpr: devicePixelRatio,
    release: typeof window.study === 'undefined',
    ua: navigator.userAgent,
  };
}
async function run() {
  fs.mkdirSync(out, { recursive: true });
  console.log('Report:', out);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const b = await launch({ port: 9647 });
  let p;
  try {
    p = await open(b);
    await p.viewport(1280, 720, 1, false);
    await p.c.send('Performance.enable');
    const audio = [];
    p.c.on((m) => {
      if (m.method === 'WebAudio.contextCreated' || m.method === 'WebAudio.contextChanged')
        audio.push(m.params.context.contextState);
    });
    await p.c.send('WebAudio.enable').catch(() => {});
    await p.go('http://127.0.0.1:' + server.address().port + '/summit/?lang=en');
    await p.until('document.body.classList.contains("ready")', 35000);
    const info = await p.ev('(' + monitor.toString() + ')()');
    info.started = new Date().toISOString();
    info.duration = total;
    info.releaseHash = require('node:crypto')
      .createHash('sha256')
      .update(fs.readFileSync(path.join(root, 'summit', chunk)))
      .digest('hex');
    console.log(info);
    fs.writeFileSync(path.join(out, 'env.json'), JSON.stringify(info, null, 2));
    assert.ok(info.release);
    const click = (id) => p.ev('document.getElementById("' + id + '").click()');
    const pick = async (name) => {
      await click('menu');
      await click('to-' + name);
      await p.until('!document.getElementById("settings").open', 2500, 45);
    };
    await pick('cycle');
    await click('play');
    const zero = performance.now();
    let phase = 'walk',
      t0 = 0,
      done = 0,
      starts = 1,
      idx = 0,
      shotDue = 0,
      next = 10;
    const save = async (sec, mark) =>
      p.shot(path.join(out, String(Math.round(sec)).padStart(5, '0') + '-' + mark + '.jpg'), { jpeg: 80 });
    await save(0, 'start');
    while (true) {
      await sleep(Math.max(1, next * 1000 - (performance.now() - zero)));
      const elapsed = +((performance.now() - zero) / 1000).toFixed(3);
      const row = await p.ev('readMeter()');
      const mem = await p.c.send('Runtime.getHeapUsage'),
        dom = await p.c.send('Memory.getDOMCounters');
      const rss = (x) => +(x / 1048576).toFixed(2);
      Object.assign(row, {
        elapsed,
        phase,
        done,
        starts,
        heapMiB: rss(mem.usedSize),
        allocatedMiB: rss(mem.totalSize),
        buffersMiB: rss(mem.backingStorageSize || 0),
        nodes: dom.nodes,
        documents: dom.documents,
        listeners: dom.jsEventListeners,
        audioState: audio.at(-1) || null,
        errors: p.errors.length,
      });
      fs.appendFileSync(path.join(out, 'data.jsonl'), JSON.stringify(row) + '\n');
      if (idx === 0 || idx % 30 === 0 || elapsed >= total)
        console.log(elapsed, phase, done, row.clock, row.drawHz, row.heapMiB, row.buffersMiB, dom.nodes);
      assert.deepEqual(p.errors, []);
      assert.ok(
        (!row.audioState || row.audioState === 'running') &&
          row.audio &&
          row.cycle &&
          !row.lost &&
          !row.loss &&
          !row.gl &&
          row.renders > 0 &&
          row.visibility === 'visible' &&
          row.hidden === 0,
        JSON.stringify(row),
      );
      if (elapsed >= shotDue || elapsed >= total) {
        await save(elapsed, phase);
        shotDue += 300;
      }
      if (phase === 'walk' && !row.walking) {
        assert.ok(elapsed - t0 >= 80);
        done++;
        phase = 'rim';
        if (done <= 2 || done % 10 === 0) await save(elapsed, phase);
      }
      if (elapsed >= total) break; // Never count partial loops as arrivals.
      if (phase === 'rim' && elapsed - t0 >= 110 && done % 4 === 0) {
        await pick('shop');
        phase = 'shop';
      }
      if (elapsed - t0 >= 150 && phase !== 'walk' && elapsed + 90 < total + 1) {
        if (done % 6 === 0) await pick('snow');
        await click('play');
        phase = 'walk';
        starts++;
        t0 = elapsed;
      }
      if (phase === 'walk' && elapsed - t0 > 125) throw Error('Loop did not reach the rim at ' + elapsed);
      idx++;
      next = Math.min(total, next + 10);
    }
    const final = {
      duration: (performance.now() - zero) / 1000,
      started: starts,
      finished: done,
      audio,
      errors: p.errors,
      end: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(final, null, 2));
    console.log(final);
  } finally {
    p?.close();
    b.close();
  }
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
