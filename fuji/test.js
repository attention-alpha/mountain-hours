const assert = require('node:assert/strict');
const fs = require('node:fs');
const route = require('./route.json');
const grids = require('./grids.json').map((g) => {
  const buf = fs.readFileSync(__dirname + '/' + g.file);
  assert.equal(buf.byteLength, 2 * g.nx * g.nz);
  return { ...g, data: new Uint16Array(buf.buffer, buf.byteOffset, g.nx * g.nz) };
});
const t = require('./trail')(route, grids);
assert.ok(t.length > 6600 && t.length < 6850);
assert.ok(Math.abs(t.at(0).y - 2305) < 10);
assert.ok(Math.abs(t.at(t.end).y - 3715) < 15);
assert.ok(t.at(969).y < t.at(0).y);
for (const p of t.P) {
  assert.ok(Number.isFinite(p.y) && p.y >= 2200 && p.y <= 3776);
  if (p.i) assert.ok(p.t > t.at(p.i - 1).t);
  assert.ok(Math.abs(t.walk(p.t).i - p.i) < 1e-7);
  assert.ok(t.nearest(p.x, p.z).d < 1e-7);
}
for (const rate of [1, 4, 15]) {
  const total = 21600 / rate;
  assert.equal(t.walk(rate * total).i, t.end);
  assert.ok(t.walk(rate * (total - 1)).i < t.end);
}
assert.ok(t.at(1000).t < t.at(6000).t - t.at(5000).t);
console.log('Geography, altitude, pace and interpolation OK.', t.length.toFixed(2), 'm', t.P.length, 'samples');
const sand = require('./trail')({ ...route.sand, descending: true, huts: [] }, grids);
assert.ok(sand.length > 4000 && sand.length < 4100);
assert.ok(Math.abs(sand.at(0).y - 2768) < 10 && Math.abs(sand.at(sand.end).y - 1520) < 10);
for (const p of sand.P) assert.ok(Number.isFinite(p.y) && Math.abs(sand.walk(p.t).i - p.i) < 1e-7);
for (const i of [0, 1756, 3148, 4208, 5477, 6261]) {
  const start = t.at(i);
  assert.ok(Math.abs(t.walk(start.t).i - i) < 1e-6);
  assert.ok(start.t < t.duration);
}
console.log('Stage starts and descent OK', sand.length.toFixed(2), 'm');
for (const [i, surface] of [
  [978, 'grass'],
  [1031, 'earth'],
  [1756, 'gravel'],
  [3148, 'rock'],
  [5477, 'gravel'],
  [5482, 'wood'],
  [6261, 'rock'],
]) {
  assert.equal(t.footing(i), surface);
  assert.equal(t.footing(i, true), 'snow');
}
assert.equal(sand.footing(0), 'sand');
assert.equal(sand.footing(0, true), 'snow');
assert.equal(sand.footing(sand.end, true), 'sand');
const wav = fs.readFileSync(__dirname + '/steps.wav');
assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
assert.equal(wav.readUInt32LE(24), 22050);
assert.equal(wav.length, 44 + 7 * 6 * 11025 * 2);
for (let i = 44; i < wav.length; i += 22050) {
  let sum = 0;
  for (let j = i; j < i + 22050; j += 2) sum += (wav.readInt16LE(j) / 32768) ** 2;
  assert.ok(sum > 5 && sum < 125);
}
console.log('Ground selection and 42 audible footfalls OK');

// Turn across the +/- pi seam and run the complete route at 15x. An abrupt
// hairpin may move the target, but must never snap the view or reverse time.
const motion = require('node:vm').runInNewContext(
  fs.readFileSync(__dirname + '/motion.js', 'utf8') + ';({smoothView,trailPose,scenicPose,shrineView})',
  { clamp: (x, a, b) => Math.max(a, Math.min(b, x)), lerp: (a, b, t) => a + (b - a) * t },
);
const controller = motion.smoothView();
let yaw = Math.PI - 0.01,
  pitch = 0;
for (let j = 0; j < 90; j++) [yaw, pitch] = controller.track(yaw, pitch, -Math.PI + 0.05, 0, 1 / 30, 1);
assert.ok(Math.abs(yaw - Math.PI - 0.05) < 0.001);
let last = 0,
  max = 0;
for (let j = 0; j <= 43200; j++) {
  const [target, elev] = motion.scenicPose(t, t.walk(j * 0.5), 15);
  const [turn, up] = controller.track(yaw, pitch, target, elev, 1 / 30, 15);
  const rate = (turn - yaw) * 30;
  max = Math.max(max, Math.abs(rate));
  assert.ok(Math.abs(rate) <= 0.237 && Math.abs(rate - last) * 30 <= 0.265);
  assert.ok(Math.abs(up - pitch) * 30 <= 0.171);
  last = rate;
  yaw = turn;
  pitch = up;
}
console.log('Camera seam, pitch and acceleration OK. Maximum turn', ((max * 180) / Math.PI).toFixed(1), 'deg/s');

// Check the handoff from a moving auto camera to the resting camera after
// the award. A smooth trail alone does not guarantee a smooth arrival.
for (const trail of [t, sand]) {
  for (const rate of [1, 4, 15]) {
    const camera = motion.smoothView();
    const dest = trail.sand ? 1.9 : motion.shrineView[0];
    const arc = x => Math.atan2(Math.sin(x), Math.cos(x));
    const pose = sec => motion.scenicPose(trail, trail.walk(trail.duration + Math.min(0, sec) * rate), rate);
    let [x, y] = pose(-30), travel = 0;
    for (let i = -30 * 60; i <= 6 * 60; i++) {
      const old = x;
      [x,y] = camera.track(x, y, ...pose(i / 60), 1 / 60, i >= 0 ? 1 : rate);
      if (i >= 0) travel += Math.abs(x - old);
    }
    assert.ok(Math.abs(arc(dest - x)) < 0.001);
    assert.ok(travel < 0.18, JSON.stringify({ rate, sand: trail.sand, travel }));
  }
}
console.log('Smooth arrival at the shrine and descent at all three speeds OK');

const plaza = require('node:vm').runInNewContext(
  fs.readFileSync(__dirname + '/plaza.mjs', 'utf8').replaceAll('export function', 'function') + ';onPlaza',
);
assert.ok(plaza(-27, 40) && plaza(7.6, 30) && plaza(0, 0));
assert.ok(!plaza(-28.3, 41) && !plaza(-4, 27) && !plaza(5.25, 24));
const postcard = require('node:vm').runInNewContext(fs.readFileSync(__dirname + '/journey.js', 'utf8') + ';decodeView', {
  onPlaza: plaza,
});
const visit = (s) => postcard('#view=0,6687,0,0,0,1,0,0,1,0' + s, ['cycle'], 5, [t.end, sand.end]);
assert.equal(visit('').stones, 5);
assert.equal(visit(',7,-270,400').stones, 7);
assert.equal(visit(',11,0,0'), null);
assert.equal(visit(',7,-40,270'), null);
console.log('Plaza bounds, shop clearance and cairn postcard versions OK');

// A normal HTTPS static host must not try the optional server on arrival.
{
  let attempts = 0;
  const offline = require('node:vm').runInNewContext(
    fs.readFileSync(__dirname + '/lobby.js', 'utf8') + ';summitLobby(()=>{})',
    {
      location: { protocol: 'https:', host: 'example.invalid' },
      WebSocket: class { constructor() { attempts++; } },
      document: { addEventListener() {} },
      addEventListener() {},
      performance: { now: () => 100000 },
      $: () => ({}),
      tr: t => t,
    },
  );
  assert.equal(offline.tick(true, {x:0, z:0}, 0.1, plaza).length, 0);
  assert.equal(attempts, 0);
  console.log('No room connections from the standalone client on HTTPS');
}

// Three browsers can arrive at exactly the same place. Avoid superimposing
// visitors when the default side of a spawn point falls beyond the rim.
let socket;
const room = require('node:vm').runInNewContext(
  fs.readFileSync(__dirname + '/lobby.js', 'utf8') + ';summitLobby(()=>{}, true)',
  {
    location: { protocol: 'https:', host: 'example.invalid' },
    WebSocket: class {
      constructor() {
        socket = this;
      }
    },
    document: { addEventListener() {} },
    addEventListener() {},
    performance: { now: () => 20 },
    $: () => ({}),
    tr: (t) => t,
    damp: (_, n) => n,
  },
);
for (const [x, z] of [
  [-52, -3.5],
  [7.6, 30],
  [0, 0],
]) {
  const p = { x, z };
  room.tick(true, p, 0.1, plaza);
  socket.onmessage({
    data: JSON.stringify({
      self: 'first',
      peers: [
        { id: 'second', x, z },
        { id: 'third', x, z },
      ],
    }),
  });
  const visitors = room.tick(true, p, 0.1, plaza);
  assert.equal(visitors.length, 2);
  const [a, b] = visitors;
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 0.78 && plaza(a.x, a.z) && plaza(b.x, b.z));
}
console.log('Three coincident arrivals separated at all summit shortcuts');

// Anonymous walkers are scenery, never room members. New lamps and ambient
// sound must be deterministic and depend on the observer's real location.
{
  const {trailParties,hutAmbience}=require('node:vm').runInNewContext(
    ['../src/00_util.js','life.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n')+
      ';({trailParties,hutAmbience})');
  const right=[1,0,0],q=t.at(t.end),day={night:0,seconds:37,storm:0,winter:false};
  const shopping=[q.x+7.6,q.y+1.6,q.z+30];
  const room=hutAmbience(t,shopping,right,day);
  assert.ok(room?.gain>0&&room.pan<0);
  assert.equal(hutAmbience(t,shopping,[-1,0,0],day).pan,-room.pan);
  assert.equal(hutAmbience(t,shopping,right,{...day,winter:true}),null);
  assert.equal(hutAmbience(sand,shopping,right,day),null);
  assert.equal(hutAmbience(t,[q.x-60,q.y+10,q.z-2],right,day),null);
  for (const route of [t,sand]){
    const nearby=trailParties(route);
    let lights=0,parties=0;
    for(let i=120;i<route.end;i+=83){
      const p=route.at(i),eye=[p.x,p.y+1.64,p.z];
      const night=nearby(eye,right,route.height,{...day,night:1});
      assert.deepEqual(night,nearby(eye,right,route.height,{...day,night:1}));
      assert.equal(nearby(eye,right,route.height,day).lamps.length,0);
      assert.equal(night.lamps.length%4,0);
      assert.ok(night.lamps.every(Number.isFinite)&&night.bodies.length<=9);
      const top=route.at(route.end);
      for(const h of night.bodies){
        assert.ok(h.hiking&&h.range<71);
        assert.ok(Math.hypot(top.x+h.x-eye[0],top.z+h.z-eye[2])>=.61);
      }
      parties+=night.bodies.length;
      lights+=night.lamps.length/4;
    }
    assert.ok(lights>parties&&parties>0);
  }
  console.log('Trail parties, directional lamps and hut ambience OK');
}
