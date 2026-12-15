// Rebuild offline geographic inputs using the same local metre frame and tile decoder as Kagura.
// node fuji/data.js [--fetch]    raw public data stays in the local cache.
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process');
const geo = require('../src/03b_geo'),
  png = require('../tools/resorts/lib/png');
const root = __dirname,
  cache = path.join(root, '.cache'),
  frame = geo.frame(35.377, 138.74);
fs.mkdirSync(cache, { recursive: true });
function get(name, url) {
  const file = path.join(cache, name);
  if (fs.existsSync(file + '.404')) return null;
  if (!fs.existsSync(file)) {
    if (!process.argv.includes('--fetch')) throw new Error('Missing ' + name + '; use --fetch');
    const buf = execFileSync('curl', ['-fsSL', '--max-time', '55', '--retry', '2', url], { maxBuffer: 12e6 });
    fs.writeFileSync(file, buf);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 180);
  }
  return fs.readFileSync(file);
}
const tiles = new Map(),
  products = new Set();
function sample(lat, lon, z) {
  const [u, v] = geo.tile.fromLL(lat, lon, z),
    i = Math.floor(u),
    j = Math.floor(v);
  const prod = z === 15 ? 'dem5a_png' : 'dem_png',
    id = [prod, z, i, j].join('_');
  if (!tiles.has(id)) {
    let im;
    try {
      const bytes = get(id + '.png', 'https://cyberjapandata.gsi.go.jp/xyz/' + [prod, z, i, j].join('/') + '.png');
      if (bytes) im = png.decode(bytes);
    } catch (e) {
      if ((z !== 15 && z !== 10) || !/404/.test(String(e.stderr))) throw e;
      fs.writeFileSync(path.join(cache, id + '.png.404'), '');
    }
    tiles.set(id, im);
    if (im) products.add(prod);
  }
  const im = tiles.get(id);
  if (im) {
    const k = (Math.floor((v - j) * 256) * 256 + Math.floor((u - i) * 256)) * im.ch,
      d = im.data;
    const h = d[k] * 65536 + d[k + 1] * 256 + d[k + 2];
    if (h !== 8388608) return (h > 8388608 ? h - 16777216 : h) * 0.01;
  }
  if (z === 15) return sample(lat, lon, 14);
  if (z <= 11) return 0; // offshore nodata
  throw Error('DEM gap ' + [lat, lon]);
}
const grids = [];
for (const [x0, z0, nx, nz, step, zoom, name] of [
  [-2000, -2300, 741, 1041, 5, 15],
  [250, 2600, 961, 451, 5, 15, 'East'],
  [-10000, -10000, 641, 641, 31.25, 12],
  [-48000, -48000, 601, 601, 160, 10],
]) {
  const data = new Uint16Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const ll = frame.fromWorld(x0 + i * step, z0 + j * step),
        y = sample(...ll, zoom);
      data[j * nx + i] = Math.round(Math.max(0, y) * 10);
    }
  const file = 'dem' + (name || zoom) + '.bin';
  fs.writeFileSync(path.join(root, file), Buffer.from(data.buffer));
  grids.push({ file, x0, z0, nx, nz, step, zoom });
  console.log(file, tiles.size, Array.from(products), data.reduce((a, b) => Math.max(a, b)) / 10);
}
fs.writeFileSync(path.join(root, 'grids.json'), JSON.stringify(grids));

const { elements } = JSON.parse(
  get('map.json', 'https://api.openstreetmap.org/api/0.6/map.json?bbox=138.726,35.360,138.764,35.400'),
);
const nodes = new Map(),
  ways = new Map();
for (const e of elements) {
  if (e.type === 'node')
    nodes.set(
      e.id,
      frame.toWorld(e.lat, e.lon).map((v) => +v.toFixed(2)),
    );
  if (e.type === 'way') ways.set(e.id, e);
}
const yoshida = elements
  .find((e) => e.type === 'relation' && e.id === 19354640)
  .members.filter((e) => e.type === 'way')
  .map((e) => e.ref);
const ids = [
  988616559,
  988616561,
  110252407,
  110253375,
  298921124,
  732303352,
  ...yoshida.slice(yoshida.indexOf(1211178269)),
];
let tail;
const line = [];
for (const id of ids) {
  const pt = ways.get(id).nodes.slice();
  if (tail === pt.at(-1)) pt.reverse();
  if (tail && tail !== pt.shift()) throw Error('Disconnected OSM way ' + id);
  line.push(...pt.map((i) => nodes.get(i)));
  tail = pt.at(-1);
}
const huts = [];
for (const way of ways.values()) {
  if (!way.tags?.building || !way.tags.name) continue;
  const ring = way.nodes.slice(0, -1).map((i) => nodes.get(i));
  if (!ring.length || ring.some((p) => !p)) continue;
  const [x, z] = [0, 1].map((i) => Math.round((ring.reduce((s, p) => s + p[i], 0) / ring.length) * 10) / 10);
  if (line.some(([a, b]) => Math.hypot(x - a, z - b) < 55)) huts.push({ name: way.tags.name, x, z, ring });
}
const route = {
  source: '© OpenStreetMap contributors, ODbL 1.0. Adapted in a local metre frame, X east / Z south.',
  origin: [35.377, 138.74],
  ids,
  line,
  huts,
};
console.log(line.length, line[0], line.at(-1), huts.length);
const east = JSON.parse(
  get('east.json', 'https://api.openstreetmap.org/api/0.6/map.json?bbox=138.742,35.321,138.805,35.358'),
).elements;
const lookup = new Map(east.filter((e) => e.type === 'node').map((n) => [n.id, n]));
const sandWay = east.find((e) => e.type === 'way' && e.id === 148863455);
route.sand = {
  id: sandWay.id,
  line: sandWay.nodes
    .slice()
    .reverse()
    .map((id) => {
      const n = lookup.get(id);
      return frame.toWorld(n.lat, n.lon).map((v) => +v.toFixed(2));
    }),
};
fs.writeFileSync(path.join(root, 'route.json'), JSON.stringify(route));
