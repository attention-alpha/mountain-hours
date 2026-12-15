// A scenic clock, not a live forecast. Even a short stage gets its own sky sequence.
function conditions(scene, winter, u, seconds, preview = false, seed = 0) {
  const sunset = winter ? 16.85 : 18.85;
  const dawn = winter ? 6.78 : 4.84;
  const [a, b] = {
    cycle: [sunset - 3.6, sunset - 3.6],
    night: [21.3, 23.8],
    day: [sunset - 6, sunset + 0.12],
    sunset: [sunset - 0.48, sunset + 0.43],
    sunrise: [dawn - 0.32, dawn + 1.27],
    storm: [12.6, 16.1],
    change: [sunset - 5, sunset + 0.1],
  }[scene];
  // The continuous sky is independent of trail progress, including while resting.
  const hour = (lerp(a, b, u) + (scene === 'cycle' && !preview ? seconds / 40 : 0)) % 24;
  const span = sunset - dawn;
  const hourAngle =
    PI * (hour >= dawn && hour <= sunset ? (hour - dawn) / span : 1 + ((hour + 24 - sunset) % 24) / (24 - span));
  const air = seconds / 78 + seed * 0.001;
  const front = vnoise1(air, seed);
  const cover = (scene === 'night' ? -0.13 : scene === 'cycle' ? -0.025 : -0.018) + 0.108 * front;
  const wind = 0.72 + 0.56 * vnoise1(air * 2.7, seed + 5);
  const summer = winter ? -0.46 : 0.32;
  const sun = v3.norm([
    Math.cos(hourAngle),
    Math.sin(hourAngle) * (winter ? 0.61 : 1),
    0.47 * Math.sin(hourAngle) - summer,
  ]);
  const storm =
    scene === 'cycle'
      ? smooth(0.49, 0.96, front) * smooth(0, 40, seconds)
      : scene === 'storm'
        ? 1
        : scene === 'change'
          ? smooth(0.17, 0.35, u) * (1 - smooth(0.59, 0.78, u))
          : 0;
  const cycle = Math.floor((seconds + 12) / 16),
    age = seconds + 12 - cycle * 16;
  const flash =
    preview || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : storm * (1 - smooth(0.03, 0.58, age));
  const label = String(Math.floor(hour)).padStart(2, '0') + ':' + String(Math.floor(hour * 60) % 60).padStart(2, '0');
  return {
    sun,
    seconds,
    seed,
    cover,
    wind,
    hour,
    storm,
    winter,
    flash,
    cycle,
    age,
    label,
    night: 1 - smooth(-0.12, 0.08, sun[1]),
  };
}

// Filtered wind bands, rain, grit and a delayed roll from each distant strike.
function mountainSound(samples, voices) {
  let kitchen,loading=false;
  let boots,
    bootBus,
    stepMix = 0.65;
  let ac,
    noise,
    master,
    wind,
    breeze,
    hiss,
    rain,
    meter,
    thunderId = -1,
    rolls = 0;
  function source(hz, type, loop) {
    const src = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      gain = ac.createGain();
    src.buffer = noise;
    src.loop = loop;
    filter.type = type;
    filter.frequency.value = hz;
    gain.gain.value = 0;
    const pan = ac.createStereoPanner();
    src.connect(filter).connect(gain).connect(pan).connect(master);
    if (loop) src.start(0, Math.random() * 4);
    return { src, filter, pan: pan.pan, level: gain.gain };
  }
  function unlock() {
    if (!window.AudioContext) return;
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = 0;
      const limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -17;
      limiter.knee.value = 9;
      limiter.ratio.value = 3;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.29;
      const soft = ac.createBiquadFilter();
      soft.type = 'highshelf';
      soft.frequency.value = 2200;
      soft.gain.value = -3.2;
      master.connect(soft).connect(limiter).connect(ac.destination);
      bootBus = ac.createGain();
      bootBus.gain.value = stepMix;
      bootBus.connect(master);
      samples
        .then(async (bytes) => {
          if (bytes) boots = bootPlayer(ac, await ac.decodeAudioData(bytes), bootBus);
        })
        .catch(() => console.warn('脚步音频未能解码'));
      if (new URLSearchParams(location.search).has('test')) {
        meter = ac.createAnalyser();
        master.connect(meter);
      }
      noise = ac.createBuffer(1, ac.sampleRate * 7, ac.sampleRate);
      const a = noise.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      wind = source(345, 'lowpass', true);
      breeze = source(540, 'bandpass', true);
      hiss = source(849, 'bandpass', true);
      rain = source(1310, 'bandpass', true);
    }
    ac.resume().catch(() => {});
  }
  function burst(hz, peak, sec, delay = 0) {
    const n = source(hz, 'lowpass', false),
      at = ac.currentTime + delay;
    n.level.setValueAtTime(0.0001, at);
    n.level.exponentialRampToValueAtTime(peak, at + Math.min(0.07, sec * 0.12));
    n.level.exponentialRampToValueAtTime(0.0001, at + sec);
    n.src.start(at, Math.random(), sec);
  }
  function step(surface, side, rain) {
    boots?.play(surface, side, rain);
  }
  function tick(w, clock, level, enabled, hut=null) {
    if (!ac) return;
    const now = ac.currentTime,
      gust = (0.69 + 0.23 * vnoise1(clock * 0.42, w.seed) + 0.14 * vnoise1(clock * 0.93, 71)) * (0.63 + 0.47 * w.wind);
    // Decode lazily on the first approach. No words, prompts or footsteps
    // tied to an online visitor. Fade the entire room back out in bad weather.
    if(enabled && voices && hut && !loading){
      loading=true;
      voices().then(bytes=>ac.decodeAudioData(bytes)).then(buffer=>{
        const src=ac.createBufferSource();
        const g=ac.createGain(),p=ac.createStereoPanner();
        g.gain.value=0;
        src.buffer=buffer;src.loop=true;
        src.connect(g).connect(p).connect(master);
        src.start(0, Math.random()*buffer.duration);
        kitchen={level:g.gain,pan:p.pan};
      }).catch(()=>{loading=false;voices=null});
    }
    if(kitchen){
      kitchen.level.setTargetAtTime((hut?.gain??0)*.068*(.92+.13*vnoise1(clock*.32,91)),now,.51);
      kitchen.pan.setTargetAtTime(hut?.pan??0,now,.33);
    }
    const drift = vnoise1(clock * 0.18, 61);
    wind.pan.setTargetAtTime(drift * 0.46, now, 0.36);
    breeze.pan.setTargetAtTime(-0.5 + drift * 0.31, now, 0.55);
    hiss.pan.setTargetAtTime(0.45 + drift * 0.29, now, 0.38);
    breeze.level.setTargetAtTime((0.006 + 0.006 * level + 0.014 * w.storm) * gust, now, 0.3);
    breeze.filter.frequency.setTargetAtTime(370 + 320 * gust + 90 * drift, now, 0.52);
    master.gain.setTargetAtTime(enabled ? 0.78 : 0, now, 0.055);
    wind.level.setTargetAtTime((0.051 + 0.05 * level + 0.053 * w.storm) * gust, now, 0.16);
    wind.filter.frequency.setTargetAtTime(193 + gust * 192 + level * 83, now, 0.21);
    hiss.level.setTargetAtTime((w.winter ? 0.009 : 0.003) * gust, now, 0.4);
    rain.level.setTargetAtTime(w.winter ? 0 : w.storm * 0.038, now, 0.28);
    if (enabled && w.storm > 0.5 && w.cycle !== thunderId && w.age >= 1.6 && w.age <= 2.7) {
      thunderId = w.cycle;
      rolls++;
      burst(135, 0.45, 3.6);
      burst(84, 0.67, 5.2, 0.21);
      burst(116, 0.31, 3.1, 0.83);
    }
  }
  function status() {
    const buf = new Float32Array(2048);
    meter?.getFloatTimeDomainData(buf);
    return { rolls, murmur: kitchen?.level.value??0, steps: boots?.status(), rms: Math.sqrt(buf.reduce((a, b) => a + b * b, 0) / buf.length) };
  }
  return {
    unlock,
    volume(v) {
      stepMix = clamp(v, 0, 1);
      if (bootBus) bootBus.gain.setTargetAtTime(stepMix, ac.currentTime, 0.085);
    },
    stone() {
      if (!ac) return;
      burst(640, 0.094, 0.14);
      burst(1050, 0.051, 0.084, 0.087);
      burst(340, 0.109, 0.181, 0.112);
    },
    sip() {
      if (!ac) return;
      burst(2400, 0.055, 0.18, 0.09);
      for (const delay of [0.62, 0.95, 1.35]) {
        const osc = ac.createOscillator(),
          g = ac.createGain(),
          at = ac.currentTime + delay;
        osc.frequency.setValueAtTime(260 + Math.random() * 150, at);
        osc.frequency.exponentialRampToValueAtTime(478, at + 0.081);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.013, at + 0.021);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.116);
        osc.connect(g).connect(master);
        osc.start(at);
        osc.stop(at + 0.14);
        burst(1130, 0.052, 0.26, delay);
        burst(220, 0.175, 0.25, delay + 0.065);
      }
      burst(1730, 0.048, 0.21, 2);
    },
    tick,
    step,
    status,
    reset() {
      thunderId = -1;
    },
    suspend: () => ac?.suspend().catch(() => {}),
  };
}

// Tileable height, slopes and albedo at pebble scale. Each grain has its own
// shape and value. Mipmaps filter the relief into sand in the distance.
function gravelTexture() {
  const n = 512,
    size = n * n,
    rand = RNG(1707),
    h = new Float32Array(size),
    color = new Float32Array(size),
    out = new Uint8Array(size * 4);
  const at = (i, j) => (i & 511) + ((j & 511) << 9);
  for (let i = 0; i < size; i++) {
    h[i] = rand() * 0.32;
    color[i] = 0.44 + rand() * 0.17;
  }
  for (let k = 0; k < 23500; k++) {
    const a = rand() * n,
      b = rand() * n,
      r = 1 + Math.pow(rand(), 6) * 8,
      ang = rand() * PI,
      c = Math.cos(ang),
      s = Math.sin(ang),
      v = 0.16 + rand() * 0.78;
    for (let i = Math.floor(a - r); i < a + r; i++)
      for (let j = Math.floor(b - r); j < b + r; j++) {
        const x = ((i - a) * c + (j - b) * s) / r,
          y = ((j - b) * c - (i - a) * s) / r;
        const d = 1 - Math.abs(x) ** 2.36 - Math.abs(y * 1.45) ** 1.72;
        if (d <= 0) continue;
        const m = at(i, j),
          height = 0.18 + Math.sqrt(d) * r * 0.32;
        if (h[m] < height) {
          h[m] = height;
          color[m] = v * (0.67 + 0.38 * d);
        }
      }
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = at(i, j);
      out[4 * k] = 255 * sat(0.5 + 0.35 * (h[at(i - 1, j)] - h[at(i + 1, j)]));
      out[4 * k + 1] = 255 * sat(0.5 + 0.35 * (h[at(i, j - 1)] - h[at(i, j + 1)]));
      out[4 * k + 2] = 255 * color[k];
      out[4 * k + 3] = 255 * sat(h[k] * 0.58);
    }
  return out;
}
