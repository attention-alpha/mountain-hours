const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const repo = path.join(__dirname, '..');
const sky = require('../fuji/sky-astro.js');
const A = require('../fuji/vendor/astronomy-engine/astronomy.browser.min.js');

// 国立天文台 暦計算室「各地のこよみ」甲府(山梨県), 2026, sea level (標高 0 m), JST.
// https://eco.mtk.nao.ac.jp/koyomi/dni/2026/s2003.html (and s2006, s2009, s2012), fetched 2026-12-16.
// Kofu is the nearest NAOJ table to Fujiyoshida (about 25 km). Rise and set are the Sun's upper limb.
const KOFU = { lat: 35.6667, lon: 138.5667, height: 0 };
const NAOJ_KOFU = [
  // date, sunrise, azimuth, sunset, azimuth
  ['2026-03-20', '5:50', 89.8, '17:57', 270.5], // 春分
  ['2026-06-21', '4:30', 60.0, '19:05', 300.0], // 夏至
  ['2026-09-23', '5:34', 89.3, '17:42', 270.4], // 秋分
  ['2026-12-01', '6:36', 116.5, '16:33', 243.5],
  ['2026-12-16', '6:48', 118.4, '16:34', 241.5], // 今日
  ['2026-12-22', '6:52', 118.6, '16:37', 241.4], // 冬至
];
const jst = (date, hm) => {
  const [h, m] = hm.split(':').map(Number);
  return Date.parse(date + 'T00:00:00+09:00') + (h * 60 + m) * 60e3;
};
const noon = (date) => Date.parse(date + 'T12:00:00+09:00');

test('The vendored astronomy-engine is the pinned 2.1.19 file with its MIT notice', () => {
  const dir = path.join(repo, 'fuji/vendor/astronomy-engine');
  const file = fs.readFileSync(path.join(dir, 'astronomy.browser.min.js'));
  assert.equal(
    crypto.createHash('sha256').update(file).digest('hex'),
    'f41139a87941ea017ab902b954c9389fa27ea72083d7fab4971756d7769d14e6',
  );
  assert.match(file.toString('utf8', 0, 1600), /MIT License\s+Copyright \(c\) 2019-2023 Don Cross/);
  assert.match(fs.readFileSync(path.join(dir, 'LICENSE'), 'utf8'), /^MIT License\n\nCopyright \(c\) 2019-2023 Don Cross/);
  assert.match(fs.readFileSync(path.join(repo, 'CREDITS.md'), 'utf8'), /astronomy-engine.*2\.1\.19/);
});

test('Sunrise and sunset match NAOJ Kofu within one minute', () => {
  const rows = [];
  for (const [date, rise, riseAz, set, setAz] of NAOJ_KOFU) {
    const e = sky.sunEvents(noon(date), KOFU);
    const dRise = (e.sunrise - jst(date, rise)) / 1000;
    const dSet = (e.sunset - jst(date, set)) / 1000;
    rows.push([date, rise, dRise.toFixed(0), set, dSet.toFixed(0)].join(' '));
    // NAOJ prints whole minutes, so ±30 s is reading error alone; 60 s leaves room for refraction conventions.
    assert.ok(Math.abs(dRise) <= 60, date + ' sunrise off by ' + dRise + ' s');
    assert.ok(Math.abs(dSet) <= 60, date + ' sunset off by ' + dSet + ' s');
    assert.ok(Math.abs(sky.sun(e.sunrise, KOFU).azimuth - riseAz) < 0.2, date + ' sunrise azimuth');
    assert.ok(Math.abs(sky.sun(e.sunset, KOFU).azimuth - setAz) < 0.2, date + ' sunset azimuth');
  }
  console.log('# date NAOJ-rise Δs NAOJ-set Δs\n# ' + rows.join('\n# '));
});

test('Civil twilight and the Moon match NAOJ Kofu on 2026-12-16', () => {
  // NAOJ 今日のこよみ, 甲府, 2026-12-16: 常用薄明 6:20 / 17:02; 月南中 17:04 高度 49.2°; 正午月齢 7.1.
  const e = sky.sunEvents(noon('2026-12-16'), KOFU);
  assert.ok(Math.abs(e.civilDawn - jst('2026-12-16', '6:20')) <= 60e3);
  assert.ok(Math.abs(e.civilDusk - jst('2026-12-16', '17:02')) <= 60e3);
  assert.ok(e.civilDawn < e.sunrise && e.sunset < e.civilDusk);
  const transit = sky.moon(jst('2026-12-16', '17:04'), KOFU);
  assert.ok(Math.abs(transit.azimuth - 180) < 0.5, 'Moon due south at NAOJ transit');
  assert.ok(Math.abs(transit.altitude - 49.2) < 0.15);
  const m = sky.moon(noon('2026-12-16'), KOFU);
  assert.ok(Math.abs(m.age - 7.1) < 0.06);
  assert.ok(m.phase > 70 && m.phase < 90 && m.illumination > 0.35 && m.illumination < 0.45, 'waxing, near first quarter');
});

test('The summit sees the sea horizon about 1.8° low, so the Sun rises earlier and sets later', () => {
  // No measured summit times exist to compare with; this pins the model, it does not validate it.
  assert.ok(Math.abs(sky.horizonDip(3776) - 1.8) < 0.05);
  assert.equal(sky.horizonDip(0), 0);
  for (const [date] of NAOJ_KOFU) {
    const base = sky.sunEvents(noon(date), { ...sky.FUJI_SUMMIT, horizon: sky.FUJI_SUMMIT.height });
    const top = sky.sunEvents(noon(date), sky.FUJI_SUMMIT);
    const early = (base.sunrise - top.sunrise) / 60e3,
      late = (top.sunset - base.sunset) / 60e3;
    assert.ok(early > 9 && early < 16 && late > 9 && late < 16, date + ' dip shifts ' + early + ' / ' + late);
    assert.equal(top.civilDawn, base.civilDawn, 'civil twilight stays geometric');
  }
  const today = sky.sunEvents(noon('2026-12-16'), sky.FUJI_SUMMIT);
  assert.ok(Math.abs(today.sunrise - jst('2026-12-16', '6:35')) < 60e3);
  assert.ok(Math.abs(today.sunset - jst('2026-12-16', '16:46')) < 60e3);
});

test('Star matrix agrees with astronomy-engine horizon coordinates', () => {
  const t = Date.parse('2026-12-16T13:00:00Z');
  const s = sky.stars(t, sky.FUJI_SUMMIT);
  const obs = new A.Observer(sky.FUJI_SUMMIT.lat, sky.FUJI_SUMMIT.lon, sky.FUJI_SUMMIT.height);
  for (const [ra, dec] of [
    [6.7525, -16.716], // Sirius
    [2.53, 89.264], // Polaris
    [5.919, 7.407], // Betelgeuse
  ]) {
    const r = ra * 15 * (Math.PI / 180),
      d = dec * (Math.PI / 180);
    const v = [Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)];
    const [e, n, u] = s.matrix.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
    const h = A.Horizon(A.MakeTime(new Date(t)), obs, ra, dec, null);
    const az = (Math.atan2(e, n) * 180) / Math.PI;
    assert.ok(Math.abs((((az - h.azimuth + 540) % 360) - 180)) < 0.02, 'azimuth');
    assert.ok(Math.abs((Math.asin(u) * 180) / Math.PI - h.altitude) < 0.02, 'altitude');
  }
  assert.ok(s.lst >= 0 && s.lst < 24 && Math.abs(s.rotation - (s.lst * Math.PI) / 12) < 1e-12);
});

test('The module is pure: same input, same output, no clock or renderer', () => {
  const t = Date.parse('2026-12-16T21:00:00Z');
  assert.deepEqual(sky.snapshot(t, sky.FUJI_SUMMIT), sky.snapshot(new Date(t), sky.FUJI_SUMMIT));
  const src = fs.readFileSync(path.join(repo, 'fuji/sky-astro.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /Date\.now|new Date\(\)|performance|document|window|WebGL|BABYLON|THREE|Math\.random/);
});

test('The offline file carries astronomy-engine and the sky module, and they run', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mountain-hours-sky-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  for (const name of ['CREDITS.md', 'LICENSE', 'fuji', 'src']) {
    fs.cpSync(path.join(repo, name), path.join(tmp, name), {
      recursive: true,
      filter: (f) => !['.cache', 'babylon', 'node_modules'].includes(path.basename(f)),
    });
  }
  execFileSync(process.execPath, [path.join(tmp, 'fuji', 'build.js'), '--standalone'], { stdio: 'pipe' });
  const doc = fs.readFileSync(path.join(tmp, 'dist/fuji/Fuji.html'), 'utf8');
  assert.match(doc, /Copyright \(c\) 2019-2023 Don Cross/);
  const a = doc.indexOf('/* astronomy-engine 2.1.19');
  const b = doc.indexOf('if (typeof module', doc.indexOf('function makeSkyAstro'));
  assert.ok(a > 0 && b > a);
  const ctx = vm.createContext({});
  vm.runInContext(doc.slice(a, b) + '\nthis.result = makeSkyAstro(Astronomy).sunEvents(' + noon('2026-12-16') + ', makeSkyAstro(Astronomy).FUJI_SUMMIT);', ctx);
  assert.deepEqual({ ...ctx.result }, sky.sunEvents(noon('2026-12-16'), sky.FUJI_SUMMIT));
  assert.equal(Object.keys(ctx).filter((k) => !['result', 'makeSkyAstro'].includes(k)).length, 0, 'no stray globals besides lexical ones');
});
