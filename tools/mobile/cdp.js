// A very small Chrome DevTools Protocol client (no dependencies: Node 22's own WebSocket), for driving the built page the way a phone
// would: a phone-sized viewport, real touch points (so the page gets pointer events of type "touch", several fingers at once), pictures of
// the whole page (the canvas and the HTML over it), and whatever the page throws.
//   const B = await launch(); const P = await open(B); await P.viewport(844, 390); await P.go(url); await P.ev('1 + 1'); await P.shot(file)
// Chrome is found in the usual places, or named by CHROME=/path/to/chrome. Headless: no window opens, the user's own Chrome is not touched
// (its own throwaway profile, removed on close).
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
const getJSON = (port, p) => new Promise((res, rej) => { http.get({ host: '127.0.0.1', port, path: p }, r => { let s = ''; r.on('data', d => s += d); r.on('end', () => { try { res(JSON.parse(s)); } catch (e) { rej(e); } }); }).on('error', rej); });
async function launch({ port = 9333, args = [] } = {}) {
  if (!CHROME) throw new Error('no Chrome found: set CHROME=/path/to/chrome');
  if (typeof WebSocket === 'undefined') throw new Error('this tool needs Node 22 or later (its built-in WebSocket)');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-chrome-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + dir, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--window-size=1000,800', ...args, 'about:blank'], { stdio: 'ignore' });
  const close = () => { try { proc.kill(); } catch (e) { } try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } };
  for (let i = 0; i < 100; i++) { try { const l = await getJSON(port, '/json/list'), pg = l.find(t => t.type === 'page'); if (pg) return { proc, port, ws: pg.webSocketDebuggerUrl, close }; } catch (e) { } await sleep(150); }
  close(); throw new Error('Chrome did not open its debugging port ' + port);
}
function connect(wsUrl) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(wsUrl), pend = new Map(), subs = []; let id = 0;
    ws.onopen = () => res({ send(method, params = {}) { return new Promise((ok, no) => { const i = ++id; pend.set(i, [ok, no, method]); ws.send(JSON.stringify({ id: i, method, params })); }); }, on(fn) { subs.push(fn); }, close() { try { ws.close(); } catch (e) { } } });
    ws.onerror = e => rej(new Error('websocket: ' + (e.message || e.type || e)));
    ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id) { const p = pend.get(m.id); pend.delete(m.id); if (!p) return; if (m.error) p[1](new Error(p[2] + ': ' + m.error.message)); else p[0](m.result); } else for (const f of subs) f(m); };
  });
}
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
async function open(B) {
  const c = await connect(B.ws), errors = [], fingers = new Map();
  await c.send('Page.enable'); await c.send('Runtime.enable');
  c.on(m => {
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push(String((d.exception && d.exception.description) || d.text).slice(0, 500)); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 500));
  });
  const P = { errors, c,
    // a phone's screen: CSS pixels, its pixel ratio, touch instead of a mouse
    async viewport(w, h, dpr = 2, mobile = true) {
      await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile, screenOrientation: w > h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
      await c.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: 5 });
      if (mobile) await c.send('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'Android' });
      P.w = w; P.h = h; await sleep(350);
    },
    async go(url) { await c.send('Page.navigate', { url }); await sleep(300); },
    // an expression run in the page (a promise is waited for), as if from a tap: -> its value
    async ev(expr) { const r = await c.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error('in the page: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text)); return r.result.value; },
    async until(expr, ms = 60000, every = 250) { const t0 = Date.now(); for (;;) { const v = await P.ev(expr); if (v) return v; if (Date.now() - t0 > ms) throw new Error('waited ' + ms + ' ms for: ' + expr.slice(0, 120)); await sleep(every); } },
    // Starts and moves carry all active fingers. A partial end carries only the finger being lifted.
    async finger(id, x, y) { const type = fingers.has(id) ? 'touchMove' : 'touchStart'; fingers.set(id, [x, y]); await c.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers].map(([i, q]) => ({ x: q[0], y: q[1], id: i, radiusX: 9, radiusY: 9, force: 1 })) }); },
    async lift(id) {
      const point = fingers.get(id); if (!point) return;
      const [x, y] = point;
      const touchPoints = fingers.size > 1 ? [{ x, y, id, radiusX: 9, radiusY: 9, force: 1 }] : [];
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints });
      fingers.delete(id);
      if (fingers.size) await sleep(20);
    },
    async cancel() { fingers.clear(); await c.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); },
    async tap(x, y) { await P.finger(9, x, y); await sleep(60); await P.lift(9); await sleep(120); },
    async slide(id, x0, y0, x1, y1, steps = 8, ms = 30) { await P.finger(id, x0, y0); for (let i = 1; i <= steps; i++) { await sleep(ms); await P.finger(id, x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); } },
    // where an element is on the screen (its middle and size), or null
    rect(sel) { return P.ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (!r.width || s.display === 'none' || s.visibility === 'hidden') return null; return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, l: r.left, t: r.top }; })()`); },
    async tapOn(sel) { const r = await P.rect(sel); if (!r) throw new Error('nothing to tap at ' + sel); await P.tap(r.x, r.y); return r; },
    async shot(file, o = {}) { const r = await c.send('Page.captureScreenshot', Object.assign({ format: o.jpeg ? 'jpeg' : 'png' }, o.jpeg ? { quality: o.jpeg } : {}, o.clip ? { clip: Object.assign({ scale: 1 }, o.clip) } : {})); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; },
    close() { c.close(); },
  };
  return P;
}
module.exports = { launch, open, sleep, CHROME };
