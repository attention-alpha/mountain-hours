const $ = (id) => document.getElementById(id);
const phrases = ['回头看看，已经走了这么远。', '慢一点，跟着自己的呼吸。', '风很大，山顶见。', '这一段的云很好看。'];
async function init() {
  const fetchFile = async (file) => {
    if (typeof FUJI_DATA !== 'undefined') {
      const bytes = Uint8Array.from(atob(FUJI_DATA[file]), (c) => c.charCodeAt(0));
      if (file === 'route.json') $('source').href = URL.createObjectURL(new Blob([bytes], { type: 'application/json' }));
      return new Response(bytes);
    }
    const r = await fetch(file);
    if (!r.ok) throw Error(file + ' ' + r.status);
    return r;
  };
  // Optional maps. Keep the procedural relief when a decoder or network is unavailable.
  const maps=Promise.all(['scree.jpg','lava.jpg'].map(async(file)=>{
    try {return await createImageBitmap(await (await fetchFile(file)).blob(),{colorSpaceConversion:'none'});}
    catch {return null;}
  }));
  const [route, grids] = await Promise.all(['route.json', 'grids.json'].map(async (f) => (await fetchFile(f)).json()));
  await Promise.all(
    grids.map(async (g) => {
      g.data = new Uint16Array(await (await fetchFile(g.file)).arrayBuffer());
      if (g.data.length !== g.nx * g.nz) throw Error(tr('高程数据不完整'));
    }),
  );
  const ascent = makeTrail(route, grids),
    descent = makeTrail({ ...route.sand, descending: true, huts: [] }, grids);
  const config = 'fuji.scenery.2';
  const read = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k)) || {};
    } catch {
      return {};
    }
  };
  const settings = read(config);
  let origin = [...$('origin').options].some((o) => o.value === settings.origin) ? settings.origin : '0';
  let winter = settings.winter === true,
    scene = [...$('scene').options].some((o) => o.value === settings.scene) ? settings.scene : 'cycle';
  const scenes = [...$('scene').options].map((o) => o.value);
  const awardKey = 'fuji.summit.1';
  let certificate = read(awardKey).record;
  let seed = Math.floor((Date.now() + 9 * 3600000) / 86400000) % 65536;
  let checkpoint = null,
    restartAt = 0;
  let sceneStart = 0;
  let t = origin === 'sand' ? descent : ascent,
    from = t.at(Number(origin) || 0).t;
  const canvas = $('world'),
    draw = landscape(canvas, t, await maps);
  const yoshida = [
    [0, '五合目'],
    [969, '泉之泷'],
    [1756, '六合目'],
    [3148, '七合目'],
    [4208, '八合目'],
    [5477, '本八合目'],
    [5780, '御来光馆'],
    [6261, '九合目'],
    [ascent.end, '吉田口山顶'],
  ];
  const osuna = [
    [0, '大砂走入口'],
    [descent.end, '砂坡终点'],
  ];
  let stops = t.sand ? osuna : yoshida;
  const savedKey = () => (origin === '0' ? 'fuji.yoshida.1' : 'fuji.start.' + origin);
  const markKey = () => (t.sand ? 'fuji.sand.cairns' : 'fuji.yoshida.cairns');
  const state = read(savedKey());
  let time = clamp(+state.time || from, from, t.duration),
    pace = [1, 4, 15].includes(settings.pace) ? settings.pace : [1, 4, 15].includes(state.pace) ? state.pace : 15;
  function readMarks() {
    const list = read(markKey()).marks || (!t.sand && read('fuji.yoshida.1').marks);
    return Array.isArray(list)
      ? list
          .filter((m) => m && Number.isInteger(m.i) && m.i >= 0 && m.i <= t.end && phrases.includes(m.text))
          .slice(-32)
          .map((m) => ({
            i: m.i,
            text: m.text,
            count: Number.isInteger(m.count) ? clamp(m.count, 1, 10) : 5,
            ...(Number.isFinite(m.x) && Number.isFinite(m.z) && onPlaza(m.x, m.z) ? { x: m.x, z: m.z } : {}),
          }))
      : [];
  }
  let marks = readMarks();
  let tour = false,
    showUntil = 0,
    freeLook = false,
    skyClock = 0;
  let currentWeather;
  let home = true,
    auto = false,
    held = 0,
    yaw = 0,
    pitch = 0,
    gaze = 0,
    elevation = 0,
    aim = 0,
    lift = 0,
    stride = 1,
    phase = 0,
    muted = !!(settings.muted ?? state.muted),
    drag = null;
  let stamp = 0,
    lastSave = 0,
    noticeEnd = 0,
    lastMark = -1,
    clock = 0,
    dirty = true;
  function save() {
    try {
      if (checkpoint) return true;
      localStorage.setItem(config, JSON.stringify({ origin, scene, winter, muted, pace }));
      localStorage.setItem(savedKey(), JSON.stringify({ time, pace, muted }));
      localStorage.setItem(markKey(), JSON.stringify({ marks }));
      return true;
    } catch {
      return false;
    }
  }
  function notify(text, seconds = 4) {
    if (peak() && text === tr('山友向你挥手')) wake();
    $('notice').textContent = text;
    noticeEnd = performance.now() + seconds * 1000;
  }
  function resize() {
    const factor = Math.min(1.7, devicePixelRatio, Math.sqrt(1850000 / (innerWidth * innerHeight)));
    canvas.width = Math.round(innerWidth * factor);
    canvas.height = Math.round(innerHeight * factor);
    dirty = true;
  }
  addEventListener('resize', resize);
  resize();
  const sound = mountainSound(
    fetchFile('steps.wav')
      .then((r) => r.arrayBuffer())
      .catch(() => null),
    async()=> (await fetchFile('hut.mp3')).arrayBuffer(),
  );
  const arrival = $('arrival');
  try {
    arrival.value = localStorage.getItem('fuji.arrival') === 'stay' ? 'stay' : 'loop';
  } catch {}
  arrival.onchange = () => {
    try {
      localStorage.setItem('fuji.arrival', arrival.value);
    } catch {}
  };
  const stepMix = $('stepMix');
  stepMix.value = '65';
  function applyMix() {
    sound.volume(Number(stepMix.value) / 100);
    try {
      localStorage.setItem('fuji.steps', stepMix.value);
    } catch {}
  }
  try {
    const saved = localStorage.getItem('fuji.steps');
    if (['0', '35', '65', '100'].includes(saved)) stepMix.value = saved;
  } catch {}
  stepMix.onchange = applyMix;
  applyMix();
  function audio() {
    if (!muted) sound.unlock();
  }
  const turning = new Set(),
    camera = smoothView(),
    input = walkingControls(),
    lobby = summitLobby(notify, document.documentElement.hasAttribute('data-summit-room'));
  const peak = () => !home && !t.sand && time >= t.duration;
  const walker = { x: 0, z: 0, sit: false, action: '' };
  let lateral = 0,
    walking = 0,
    sitBlend = 0,
    drinkAt = -10,
    waveAt = -10,
    ground = null;
  function resetMotion() {
    input.stop();
    camera.reset();
    lobby.disconnect();
    lateral = walking = sitBlend = 0;
    ground = null;
    drinkAt = waveAt = -10;
    Object.assign(walker, { x: 0, z: 0, sit: false, action: '' });
  }
  function stay() {
    restartAt = 0;
    if (!freeLook) turn(0, 0);
    wake();
    dirty = true;
  }
  $('sit').onclick = () => {
    stay();
    walker.sit = !walker.sit;
    if (walker.sit) notify(tr('已坐下 · 再点起身'), 2);
  };
  $('drink').onclick = () => {
    stay();
    drinkAt = clock;
    walker.action = 'drink';
    audio();
    if (!muted) sound.sip();
    notify(tr('喝了一口水'), 2);
  };
  $('wave').onclick = () => {
    stay();
    walker.action = 'wave';
    waveAt = clock;
    notify(tr('你挥了挥手'), 1.9);
  };
  $('pad').addEventListener('pointerdown', audio);
  function validPosition(x, z) {
    const end = t.at(t.end);
    const X = Math.round(x * 10) / 10,
      Z = Math.round(z * 10) / 10;
    return onPlaza(x, z) && onPlaza(X, Z) && draw.canWalk(end.x + x, end.z + z) && draw.canWalk(end.x + X, end.z + Z);
  }
  function lookFrom(x, z, a, b) {
    if (!peak()) warp(t.end);
    $('panel').close();
    stay();
    ground = null;
    walker.sit = false;
    sitBlend = 0;
    walker.x = x;
    walker.z = z;
    drinkAt = waveAt = -10;
    aim = gaze = a;
    lift = elevation = b;
    notify(tr(x < -18 ? '火山口' : z > 20 ? '山顶商店' : '山顶自由活动 · 移动可留下'), 2.4);
  }
  $('visitPeak').onclick = () => lookFrom(0, 0, ...shrineView);
  $('shop').onclick = () => lookFrom(7.6, 30, -1.571, 0.009);
  $('rim').onclick = () => lookFrom(-52, -3.5, -2.43, -0.244);
  const lookKeys = ['ArrowLeft', 'ArrowRight', 'KeyI', 'KeyK'];
  const arc = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function turn(dx, dy) {
    // Manual aim is a world bearing. Trail turns only move the compass needle.
    if (peak()) restartAt = 0;
    if (!freeLook) {
      freeLook = true;
      aim = gaze;
      lift = elevation;
    }
    aim += dx;
    lift = clamp(lift + dy, -1.49, 1.49);
    dirty = true;
  }
  function recenter() {
    camera.reset();
    freeLook = false;
    turning.clear();
    dirty = true;
  }
  function cancelInput() {
    input.stop();
    drag = null;
    turning.clear();
    stop();
  }
  const fmt = (s) => (s >= 3600 && s % 3600 === 0 ? s / 3600 + tr(' 小时') : Math.ceil(s / 60) + tr(' 分钟'));
  function paceLabels(select, seconds) {
    for (const o of select.options) o.textContent = fmt(seconds / Number(o.value)) + ' · ' + o.value + '×';
  }
  function updateHome() {
    const resume = time > from && time < t.duration;
    $('label').textContent = resume ? tr('继续徒步') : tr('自由环顾');
    $('tourLabel').textContent = resume ? tr('继续观景') : t.sand ? tr('自动下行') : tr('自动登山');
    $('reset').hidden = !resume;
    $('reset').textContent = tr('从所选起点重新出发');
    $('origin').value = origin;
    $('scene').value = $('skyMode').value = scene;
    $('summer').setAttribute('aria-pressed', String(!winter));
    $('winter').setAttribute('aria-pressed', String(winter));
    $('pace').value = $('speed').value = pace;
    paceLabels($('speed'), t.duration - from);
    const source = (origin === 'sand' ? osuna : yoshida).find(([i]) => i === (Number(origin) || 0))[1];
    $('meta').innerHTML =
      (t.sand ? tr('御殿场下行线') : tr('吉田上行线')) +
      '<i></i>' +
      tr(source) +
      '<i></i>' +
      ((t.length - (Number(origin) || 0)) / 1000).toFixed(2) +
      ' km';
    $('choice').textContent =
      tr('行程设置 · ') + $('scene').selectedOptions[0].text + ' · ' + fmt((t.duration - (resume ? time : from)) / pace);
    dirty = true;
    $('muted').style.display = muted ? 'block' : 'none';
    $('sound').setAttribute('aria-pressed', String(!muted));
  }
  for (const sel of document.querySelectorAll('.language'))
    sel.onchange = () => {
      language = sel.value;
      try {
        localStorage.setItem('fuji.lang', language);
      } catch {}
      translatePage();
      $('skyMode').innerHTML = $('scene').innerHTML;
      for (const [i, btn] of [...$('phrases').children].entries()) btn.textContent = tr(phrases[i]);
      updateHome();
      ready();
      $('notice').textContent = '';
      if ($('panel').open) {
        pin(+$('meterJump').value);
        chart();
        $('back').textContent = tr(checkpoint ? '返回首页' : '保存并返回');
      }
    };
  $('speed').innerHTML = $('pace').innerHTML;
  $('skyMode').innerHTML = $('scene').innerHTML;
  function estimate() {
    const s = $('origin').value,
      trail = s === 'sand' ? descent : ascent,
      p = trail.at(Number(s) || 0);
    paceLabels($('pace'), trail.duration - p.t);
    $('estimate').textContent =
      tr('海拔 ') +
      Math.round(p.y) +
      ' m · ' +
      ((trail.length - p.i) / 1000).toFixed(2) +
      tr(' km · 全段约 ') +
      fmt((trail.duration - p.t) / +$('pace').value);
  }
  $('summary').onclick = () => {
    updateHome();
    estimate();
    $('trip').showModal();
  };
  $('origin').onchange = estimate;
  $('apply').onclick = () => {
    const next = $('origin').value;
    if (next !== origin) {
      save();
      origin = next;
      const newTrail = origin === 'sand' ? descent : ascent;
      if (t !== newTrail) {
        t = newTrail;
        draw.useTrail(t);
        marks = readMarks();
      }
      stops = t.sand ? osuna : yoshida;
      from = t.at(Number(origin) || 0).t;
      time = clamp(+read(savedKey()).time || from, from, t.duration);
    }
    scene = $('scene').value;
    pace = +$('pace').value;
    $('trip').close();
    updateHome();
    save();
  };
  for (const name of ['summer', 'winter'])
    $(name).onclick = () => {
      winter = name === 'winter';
      updateHome();
      save();
    };
  $('skyMode').onchange = () => {
    scene = $('skyMode').value;
    sceneStart = 0;
    skyClock = 0;
    sound.reset();
    dirty = true;
    save();
  };
  $('speed').onchange = () => {
    pace = +$('speed').value;
    updateHome();
    save();
    chart();
  };
  $('pace').onchange = () => {
    if ($('trip').open) estimate();
    else {
      pace = +$('pace').value;
      save();
      updateHome();
    }
  };
  $('sound').onclick = () => {
    muted = !muted;
    audio();
    save();
    updateHome();
    notify(muted ? tr('已静音') : tr('环境音已开启'), 1.5);
  };
  function heading(p) {
    return scenicPose(t, p, pace);
  }
  function ready() {
    $('walk').textContent =
      time >= t.duration
        ? t.sand
          ? tr('下行记录')
          : tr('登顶记录')
        : auto || held
          ? tr('停下')
          : t.sand
            ? tr('自动下行')
            : tr('自动登山');
  }
  function stop() {
    restartAt = 0;
    $('hud').classList.remove('quiet');
    auto = false;
    held = 0;
    ready();
    save();
  }
  function start(reset, scenic = false) {
    resetMotion();
    sound.reset();
    tour = scenic;
    showUntil = clock + 4;
    freeLook = false;
    skyClock = 0;
    sceneStart = 0;
    if (reset || time >= t.duration) time = from;
    home = false;
    $('home').hidden = true;
    $('hud').hidden = false;
    $('info').open = false;
    [yaw, pitch] = heading(t.walk(time));
    gaze = yaw;
    elevation = pitch;
    phase = PI * 0.76;
    stride = 1;
    dirty = true;
    lastMark = -1;
    audio();
    stop();
    if (scenic) {
      auto = true;
      ready();
      notify(tr('自动观景中 · 轻触唤回操作 · 拖动环顾'), 3.6);
    } else
      notify(
        matchMedia('(pointer: coarse)').matches
          ? tr('拖动环顾 · 轻点罗盘回正')
          : tr('W/S 前后 · A/D 横移 · ← → 转向 · C 回正'),
        5,
      );
  }
  $('tour').onclick = () => start(false, true);
  const wake = () => {
    showUntil = clock + 4;
    $('hud').classList.remove('quiet');
  };
  addEventListener('pointerdown', wake, true);
  addEventListener('keydown', wake, true);
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') wake();
  });
  $('start').onclick = () => start(false);
  $('reset').onclick = () => start(true);
  const blocked = () => home || $('panel').open || $('notes').open;
  function toggle() {
    $('notice').textContent = '';
    if (time >= t.duration) {
      openMap();
      return;
    }
    if (auto || held) {
      stop();
      return;
    }
    auto = tour = true;
    wake();
    dirty = true;
    ready();
    audio();
  }
  $('walk').onclick = toggle;
  $('compass').onclick = recenter;
  canvas.onpointerdown = (e) => {
    if (blocked() || drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || blocked()) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!dx && !dy) return;
    turn((-dx * 4.25) / innerWidth, (dy * 2.65) / innerHeight);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  canvas.onlostpointercapture = () => (drag = null);
  addEventListener('keydown', (e) => {
    if (blocked() || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.code === 'Space' && e.target.matches('button:focus-visible') && e.target.id !== 'walk') return;
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (['KeyA', 'KeyD'].includes(e.code)) {
      input.keys.add(e.code);
      audio();
      return;
    }
    if (lookKeys.includes(e.code)) {
      e.preventDefault();
      if (!turning.has(e.code)) {
        turning.add(e.code);
        rotateWithKeys(0.033);
      }
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyR') turn(PI, 0);
    if (e.code === 'KeyC') recenter();
    if (e.code === 'Space') toggle();
    if (e.code === 'KeyM') openMap();
    if (['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'].includes(e.code)) {
      held = ['KeyW', 'ArrowUp'].includes(e.code) ? 1 : -1;
      auto = false;
      ready();
      audio();
    }
  });
  function rotateWithKeys(dt) {
    const key = (a, b) => Number(turning.has(a) || turning.has(b));
    turn((key('ArrowRight') - key('ArrowLeft')) * dt * 1.82, (key('KeyI') - key('KeyK')) * dt * 1.23);
  }
  addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    turning.delete(e.code);
    if (['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'].includes(e.code) && held) stop();
  });
  addEventListener('pagehide', save);
  addEventListener('blur', () => {
    input.stop();
    if (!auto && !restartAt) cancelInput();
    else {
      turning.clear();
      drag = null;
    }
  });
  document.addEventListener('visibilitychange', () => {
    stamp = 0;
    if (document.hidden) {
      resumeTour = auto;
      const resting = restartAt;
      const manual = freeLook;
      cancelInput();
      restartAt = resting;
      freeLook = manual;
      sound.suspend();
      manageDisplay();
    } else if (!home) {
      if (resumeTour && !blocked()) {
        auto = true;
        ready();
      }
      resumeTour = false;
      manageDisplay();
      if (!muted) audio();
    }
  });
  for (const el of document.querySelectorAll('dialog .close')) el.onclick = () => el.closest('dialog').close();
  function nearbyStone() {
    const i = t.walk(time).i;
    return marks.find(
      (m) => Math.abs(m.i - i) < 7 && (!peak() || Math.hypot((m.x ?? 0) - walker.x, (m.z ?? 0) - walker.z) < 5),
    );
  }
  function showStack() {
    const note = nearbyStone(),
      count = note ? (note.count ?? 5) : 0;
    $('stackStone').disabled = count >= 10;
    $('stackStone').textContent =
      tr(count === 10 ? '石塔已满' : count ? '再叠一块' : '放一块石头') + '  ' + count + '/10';
    const c = $('stackPreview').getContext('2d');
    c.clearRect(0, 0, 192, 184);
    for (let i = 0; i < Math.max(1, count); i++) {
      c.save();
      c.translate(96 + Math.sin(i * 4) * 3, 160 - 13.4 * i);
      c.rotate(Math.sin(i * 2) * 0.051);
      const gradient = c.createLinearGradient(0, -10, 0, 10);
      gradient.addColorStop(0, '#e2d1b5');
      gradient.addColorStop(0.45, '#948578');
      gradient.addColorStop(1, '#413f42');
      c.fillStyle = gradient;
      c.beginPath();
      c.ellipse(0, 0, 61 - i * 4.8, 9, 0, 0, TAU);
      if (count) c.fill();
      else {
        c.strokeStyle = '#ffda8f';
        c.setLineDash([5, 5]);
        c.stroke();
      }
      c.restore();
    }
  }
  function addStone(text) {
    const prior = nearbyStone(),
      i = prior?.i ?? Math.round(t.walk(time).i);
    const count = Math.min(10, prior ? (prior.count ?? 5) + 1 : 1);
    const mark = { i, count, text: text ?? prior?.text ?? phrases[0] };
    if (peak()) {
      mark.i = t.end;
      mark.x = prior?.x ?? walker.x;
      mark.z = prior?.z ?? walker.z;
    }
    marks = [...marks.filter((m) => m !== prior).slice(-31), mark];
    lastMark = mark.i;
    dirty = true;
    if (!muted) {
      audio();
      sound.stone();
    }
    return save();
  }
  $('stackStone').onclick = () => {
    const saved = addStone();
    showStack();
    $('link').hidden = true;
    $('stoneInfo').textContent = checkpoint
      ? tr('穿梭时的石塔只在本次观景中保留。')
      : saved
        ? tr('叠好石塔')
        : tr('本次有效，浏览器未能保存');
  };
  $('mark').onclick = () => {
    cancelInput();
    $('share').hidden = location.protocol === 'file:';
    $('shareHint').textContent = $('share').hidden
      ? tr('离线版仅保存在本机。')
      : tr('分享当前地点、视角与天空。先在这里留石塔，链接会带上那句话。');
    $('link').hidden = true;
    $('stoneInfo').textContent = checkpoint
      ? tr('穿梭时的石塔只在本次观景中保留。')
      : tr('下次用这个浏览器经过这里时，你会遇见这座石塔和它留的话。');
    showStack();
    $('notes').showModal();
  };
  $('share').onclick = async () => {
    const p = t.walk(time);
    const note = nearbyStone();
    const data = [
      +t.sand,
      Math.round(p.i),
      +winter,
      scenes.indexOf(scene),
      Math.round(skyClock * 10),
      seed,
      Math.round(arc(gaze) * 1000),
      Math.round(elevation * 1000),
      note ? phrases.indexOf(note.text) + 1 : 0,
      Math.round(progress() * 10000),
      note ? (note.count ?? 5) : 0,
      Math.round(walker.x * 10),
      Math.round(walker.z * 10),
    ];
    const url = location.origin + location.pathname + '#view=' + data.join(',');
    $('link').value = url;
    try {
      await navigator.clipboard.writeText(url);
      $('shareHint').textContent = note ? tr('已复制风景与石塔链接') : tr('已复制风景链接');
    } catch {
      $('link').hidden = false;
      $('link').focus();
      $('link').select();
      $('shareHint').textContent = tr('选中链接即可复制');
    }
  };
  for (const text of phrases) {
    const btn = document.createElement('button');
    btn.textContent = tr(text);
    btn.onclick = () => {
      const saved = addStone(text);
      $('notes').close();
      notify(
        checkpoint
          ? tr('已在此处放置临时石塔 · 可分享')
          : saved
            ? tr('已在这里留下石塔 · 本机保存')
            : tr('本次有效，浏览器未能保存'),
      );
    };
    $('phrases').append(btn);
  }
  function progress() {
    return sat(sceneStart + (time - from) / (t.duration - from));
  }
  function pin(i) {
    const q = t.at(i);
    $('target').textContent = (q.i / 1000).toFixed(2) + tr(' km · 海拔 ') + Math.round(q.y) + ' m';
    $('meterJump').value = i;
  }
  const backgrounds = new WeakMap();
  function chart() {
    const p = t.walk(time),
      c = $('chart').getContext('2d'),
      proj = ResortGeo.frame(...route.origin);
    const ll = proj.fromWorld(p.x, p.z);
    c.clearRect(0, 0, 680, 440);
    const [ox, oz, unit] = t.sand ? [-12, -295, 0.129] : [291, 263, 0.116];
    const xy = (x, z) => [ox + x * unit, oz + z * unit];
    const point = (q) => xy(q.x, q.z);
    $('chart').onclick = (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (((e.clientX - rect.left) * 680) / rect.width - ox) / unit;
      const z = (((e.clientY - rect.top) * 440) / rect.height - oz) / unit;
      let best = Infinity,
        at = 0;
      for (const q of t.P) {
        const d = (q.x - x) ** 2 + (q.z - z) ** 2;
        if (d < best) {
          best = d;
          at = q.i;
        }
      }
      $('warp').open = true;
      pin(at);
      chart();
    };
    if (!backgrounds.has(t)) {
      const layer = document.createElement('canvas');
      layer.width = 680;
      layer.height = 440;
      const c = layer.getContext('2d');
      for (let j = 0; j < 440; j += 2)
        for (let i = 0; i < 680; i += 2) {
          const h = t.height((i - ox) / unit, (j - oz) / unit);
          c.fillStyle = 'rgba(181,210,195,' + (0.035 + smooth(1600, 3800, h) * 0.16 + (h % 100 < 10 ? 0.16 : 0)) + ')';
          c.fillRect(i, j, 2, 2);
        }
      backgrounds.set(t, layer);
    }
    c.drawImage(backgrounds.get(t), 0, 0);
    for (const [limit, col] of [
      [t.end, '#d8deda'],
      [Math.round(p.i), '#ffd276'],
    ]) {
      c.beginPath();
      for (let i = 0; i <= limit; i++) c.lineTo(...point(t.at(i)));
      c.lineJoin = 'round';
      c.lineWidth = 4;
      c.strokeStyle = col;
      c.stroke();
    }
    c.font = '21px system-ui';
    c.fillStyle = '#f3f4f1';
    for (const [i, name] of stops) {
      const [x, y] = point(t.at(i));
      c.beginPath();
      c.arc(x, y, 4, 0, TAU);
      c.fill();
      if (![969, 5780, 6261].includes(i))
        c.fillText(
          tr(name),
          Math.min(x + 22, language === 'en' ? 473 : 530),
          y + (x > 510 ? 36 : 7),
          language === 'en' ? 176 : 119,
        );
    }
    c.fillStyle = '#ffdb8d';
    c.strokeStyle = '#172d37';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(...point(p), 12, 0, TAU);
    c.fill();
    c.stroke();
    if ($('warp').open) {
      c.beginPath();
      c.arc(...point(t.at(+$('meterJump').value)), 13, 0, TAU);
      c.strokeStyle = '#ff9a76';
      c.lineWidth = 5;
      c.stroke();
    }
    c.fillText('↑ N', 600, 44);
    c.font = '18px monospace';
    c.fillText(ll[0].toFixed(4) + '° N   ' + ll[1].toFixed(4) + '° E', 369, 393);
    $('panelTitle').textContent = t.sand
      ? time >= t.duration
        ? tr('已走完大砂走')
        : tr('御殿场 · 大砂走')
      : time >= t.duration
        ? tr('已抵达吉田口山顶')
        : tr('吉田上行线');
    $('distance').textContent =
      tr('已走 ') +
      (Math.min(p.i - (Number(origin) || 0), t.length - (Number(origin) || 0)) / 1000).toFixed(2) +
      ' / ' +
      ((t.length - (Number(origin) || 0)) / 1000).toFixed(2) +
      ' km';
    $('time').textContent =
      tr('模拟行进 ') + Math.floor((time - from) / 3600) + tr(' 时 ') + Math.floor(((time - from) / 60) % 60) + tr(' 分');
    if (checkpoint) {
      $('distance').textContent = tr('穿梭观景 · ') + (p.i / 1000).toFixed(2) + ' km';
      $('time').textContent = tr('不计入登顶');
    }
    const next = stops.find(([i]) => i > p.i);
    $('next').textContent = next ? tr('下一站 · ') + tr(next[1]) : t.sand ? tr('砂坡终点') : tr('久须志神社附近');
    $('eta').textContent = next
      ? (t.sand ? tr('距终点约 ') : tr('距登顶约 ')) + Math.ceil((t.duration - time) / pace / 60) + tr(' 分钟')
      : tr('海拔 ') + Math.round(p.y) + ' m';
    $('resume').textContent = time >= t.duration ? (t.sand ? tr('留在终点') : tr('留在山顶')) : tr('返回步道');
  }
  function snap() {
    resetMotion();
    recenter();
    [yaw, pitch] = heading(t.walk(time));
    gaze = yaw;
    elevation = pitch;
    lastMark = -1;
    dirty = true;
    ready();
  }
  function warp(i, view = null) {
    if (!checkpoint) {
      checkpoint = { t, from, time, winter, scene, seed, skyClock, marks, pace, sceneStart };
      marks = [...marks];
    }
    if (view) {
      const trail = view.route ? descent : ascent;
      if (t !== trail) {
        t = trail;
        draw.useTrail(t);
        stops = t.sand ? osuna : yoshida;
      }
      scene = view.scene;
      winter = view.winter;
      skyClock = view.seconds;
      seed = view.seed;
      marks = view.message
        ? [
            {
              i,
              text: phrases[view.message - 1],
              count: view.stones,
              ...(!t.sand && i === t.end ? { x: view.x, z: view.z } : {}),
            },
          ]
        : [];
      $('skyMode').value = scene;
    }
    auto = false;
    held = restartAt = 0;
    from = 0;
    time = t.at(i).t;
    sceneStart = view ? view.u - time / t.duration : 0;
    snap();
    if (view) {
      if (peak() && draw.canWalk(t.at(t.end).x + view.x, t.at(t.end).z + view.z)) {
        walker.x = view.x;
        walker.z = view.z;
      }
      freeLook = true;
      aim = gaze = view.yaw;
      lift = elevation = view.pitch;
    }
    notify(view ? tr('来自山友的风景 · 拖动环顾') : tr('穿梭观景 · 原行程已保留'));
  }
  function restore() {
    if (!checkpoint) return;
    if (checkpoint.t !== t) draw.useTrail(checkpoint.t);
    ({ t, from, time, winter, scene, seed, skyClock, marks, pace, sceneStart } = checkpoint);
    checkpoint = null;
    stops = t.sand ? osuna : yoshida;
    $('skyMode').value = scene;
    $('speed').value = pace;
    sound.reset();
    snap();
    if (location.hash.startsWith('#view=')) history.replaceState(null, '', location.pathname + location.search);
  }
  $('meterJump').oninput = () => {
    pin(+$('meterJump').value);
    chart();
  };
  $('warp').ontoggle = () => {
    if ($('panel').open) chart();
  };
  $('jump').onclick = () => {
    warp(+$('meterJump').value);
    $('panel').close();
  };
  $('returnTrip').onclick = () => {
    restore();
    $('panel').close();
    notify(tr('已返回原行程'));
  };
  const paint = () => paintSummit($('paper'), certificate, $('traveler').value);
  $('diploma').onclick = () => {
    paint();
    $('award').showModal();
  };
  $('traveler').oninput = paint;
  $('download').onclick = () => {
    const a = document.createElement('a');
    a.href = $('paper').toDataURL('image/png');
    a.download = 'Mountain-Hours-Fuji-' + certificate.date + '.png';
    a.click();
  };
  function openMap() {
    cancelInput();
    $('places').hidden = t.sand;
    $('socialInfo').hidden = t.sand;
    $('warp').open = false;
    $('meterJump').max = t.end;
    pin(Math.round(t.walk(time).i));
    $('diploma').hidden = !certificate;
    $('returnTrip').hidden = !checkpoint;
    $('back').textContent = checkpoint ? tr('返回首页') : tr('保存并返回');
    chart();
    $('notice').textContent = '';
    $('panel').showModal();
    $('panel').scrollTop = 0;
  }
  $('mapButton').onclick = openMap;
  $('resume').onclick = () => $('panel').close();
  $('back').onclick = () => {
    $('panel').close();
    restore();
    home = true;
    resetMotion();
    dirty = true;
    $('home').hidden = false;
    $('hud').hidden = true;
    updateHome();
  };
  function advance(dt) {
    if (restartAt && restartAt - clock < 0.95) canvas.style.opacity = '0';
    else if (canvas.style.opacity === '0') canvas.style.opacity = '1';
    if (restartAt && (input.side || input.forward || held)) stay();
    if (restartAt && !blocked() && clock >= restartAt) {
      restartAt = 0;
      time = from;
      auto = true;
      snap();
      save();
    }
    if (blocked()) return;
    const cross = input.side,
      go = held || input.forward;
    const stepDt = Math.min(dt, 0.125);
    if (input.forward && auto) {
      auto = false;
      ready();
    }
    const atTop = peak();
    const direction = atTop ? 0 : go || (auto ? 1 : 0);
    const old = lateral;
    let walked = 0;
    if (atTop) {
      if ((cross || go) && !walker.sit) {
        if (!freeLook || restartAt) stay();
        const speed = (stepDt * 1.48) / Math.max(1, Math.hypot(go, cross));
        const x = clamp(walker.x + speed * (go * Math.sin(gaze) + cross * Math.cos(gaze)), -85, 8);
        const z = clamp(walker.z + speed * (-go * Math.cos(gaze) + cross * Math.sin(gaze)), -18, 46);
        if (validPosition(x, walker.z)) {
          walked += Math.abs(x - walker.x);
          walker.x = x;
        }
        if (validPosition(walker.x, z)) {
          walked += Math.abs(z - walker.z);
          walker.z = z;
        }
      }
    } else {
      const here = t.walk(time);
      const limit = Math.max(0.32, here.w - 0.29) * smooth(0, 6, t.end - here.i);
      lateral = clamp(old + cross * stepDt * 1.38, -limit, limit);
      walked = Math.abs(lateral - old);
    }
    walking = damp(walking, walked || direction ? 1 : 0, 6, stepDt);
    if (!direction && !walked) return;
    if (direction < 0) restartAt = 0;
    const was = t.walk(time);
    time = clamp(time + dt * pace * direction, from, t.duration);
    const p = t.walk(time),
      prev = phase;
    // Time compression advances distance, not the sound of a sprint.
    const grade = Math.abs(p.y - was.y) / Math.max(0.0001, Math.abs(p.i - was.i));
    const cadence =
      (t.sand ? 1.89 : 1.72) -
      Math.min(0.48, grade * 0.83) -
      (winter ? 0.13 : 0) +
      (pace === 1 ? -0.17 : pace === 15 ? 0.12 : 0);
    if (p.i !== was.i) phase += PI * dt * cadence * stride;
    else phase += (PI * walked) / 0.69;
    if (Math.floor(phase / PI) !== Math.floor(prev / PI)) {
      stride = 0.94 + Math.random() * 0.12;
      if (!muted) sound.step(t.footing(p.i, winter), Math.floor(phase / PI) % 2 ? 1 : -1, currentWeather.storm);
    }
    if (direction && (time <= from || time >= t.duration)) {
      const looping = auto && scene === 'cycle' && !checkpoint && arrival.value === 'loop';
      stop();
      if (time >= t.duration) {
        if (!checkpoint && origin === '0' && t === ascent) {
          certificate = {
            date: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10),
            winter,
            alt: Math.round(p.y),
          };
          try {
            localStorage.setItem(awardKey, JSON.stringify({ record: certificate }));
          } catch {}
          notify(tr('登顶成功 · 打开地图领取证书'), 9);
        } else notify(t.sand ? tr('大砂走 · 已走完下行段') : tr('抵达吉田口山顶'), 8);
        if (looping) {
          restartAt = clock + 60;
          showUntil = clock + 9;
        }
      }
    }
    if (Math.abs(time - lastSave) > 15) {
      save();
      lastSave = time;
    }
    dirty = true;
  }
  let nearHut=null;
  function render(dt) {
    const aspect = canvas.width / canvas.height;
    const u = progress();
    const w = (currentWeather = conditions(scene, winter, home ? 0.85 : u, skyClock, home, seed));
    if (home) {
      const eye = [2900, 3330, -7290];
      const dir = v3.norm([aspect < 1 ? -0.395 : -0.215, aspect < 1 ? -0.132 : -0.056, 1]);
      draw(eye, dir, aspect < 1 ? 0.85 : 0.526, scene === 'day' ? v3.norm([-1, 0.18, 0.17]) : w.sun, clock, true, [], w);
      return;
    }
    const p = t.walk(time),
      [target, elev] = heading(p);
    const s = Math.min(0.115, dt);
    const delta = arc(target - yaw);
    yaw += clamp(delta * (1 - Math.exp(-s * 5)), -s * 1.45, s * 1.45);
    pitch = damp(pitch, elev, 4, s);
    if (freeLook) {
      const rate = turning.size || drag ? 22 : 3.9;
      gaze += clamp((aim - gaze) * (1 - Math.exp(-s * 23)), -s * rate, s * rate);
      elevation = damp(elevation, lift, 21, s);
    } else {
      [gaze, elevation] = camera.track(gaze, elevation, target, elev, s, auto ? pace : 1);
    }
    dirty =
      Math.abs(delta) > 0.001 ||
      Math.abs(freeLook ? aim - gaze : arc(target - gaze)) > 0.001 ||
      Math.abs((freeLook ? lift : elev) - elevation) > 0.001;
    const peakNow = peak();
    $('summit').hidden = !peakNow;
    $('wave').disabled = $('drink').disabled = clock - drinkAt < 2.6 || clock - waveAt < 2.15;
    $('sit').textContent = tr(walker.sit ? '起身' : '坐下');
    $('sit').setAttribute('aria-pressed', String(walker.sit));
    const guests = lobby.tick(peakNow, walker, s, validPosition);
    sitBlend = damp(sitBlend, walker.sit ? 1 : 0, 4, s);
    const swallow = smooth(0, 0.6, clock - drinkAt) * (1 - smooth(1.5, 2.3, clock - drinkAt));
    dirty ||=
      peakNow &&
      (Math.abs(sitBlend - Number(walker.sit)) > 0.001 ||
        clock - drinkAt < 2.7 ||
        clock - waveAt < 2.2 ||
        guests.some((g) => g.speed > 0.02 || g.action === 'wave' || Math.abs(g.rest - Math.round(g.rest)) > 0.01));
    const sway = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : walking * (auto ? (pace === 15 ? 0.16 : pace === 4 ? 0.42 : 0.72) : 1);
    const lean = sway * 0.025 * Math.sin(phase);
    const shift = peakNow ? 0 : lateral;
    const localHeading = shift ? trailPose(t, p, 1)[0] : yaw;
    const x = p.x + (peakNow ? walker.x : shift * Math.cos(localHeading)) + lean * Math.cos(gaze);
    const z = p.z + (peakNow ? walker.z : shift * Math.sin(localHeading)) + lean * Math.sin(gaze);
    const floor = peakNow || Math.abs(shift) > 0.05 || (!t.sand && p.i > t.end - 46) ? draw.bed(x, z) : p.y;
    ground = ground == null || Math.abs(ground - floor) > 1.1 ? floor : damp(ground, floor, 10, s);
    const eye = [
      x,
      Math.max(floor - 0.16, ground) +
        1.64 -
        0.72 * sitBlend -
        0.026 * sway * Math.cos(phase * 2) +
        0.006 * Math.sin(clock * 1.57),
      z,
    ];
    const a = gaze,
      b = clamp(elevation + swallow * 0.136 + sway * 0.003 * Math.sin(phase * 2), -1.49, 1.49);
    const dir = [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)];
    nearHut=hutAmbience(t,eye,[Math.cos(a),0,Math.sin(a)],w);
    draw(eye, dir, aspect < 1 ? 1.33 : 1.119, w.sun, clock, false, marks, w, { guests, swallow, wave: clock - waveAt });
    $('clock').textContent = w.label;
    const enjoying =
      ((auto || restartAt) && tour) ||
      walker.sit ||
      (!auto && !held && walking < 0.01 && !blocked() && clock > showUntil + 8) ||
      (peakNow && clock > showUntil + 5);
    $('hud').classList.toggle('quiet', enjoying && clock > showUntil && !drag && !input.side && !input.forward && !held);
    $('alt').textContent = Math.round(floor).toLocaleString('en-US');
    $('where').textContent = peakNow
      ? tr(walker.x < -18 ? '火山口' : walker.z > 20 && walker.x > -9 ? '山顶商店' : '山顶广场')
      : (checkpoint ? tr('穿梭 · ') : '') + tr(stops.filter(([i]) => i <= p.i).at(-1)[1]);
    $('arrow').style.transform = 'rotate(' + (yaw - gaze) + 'rad)';
    $('bearing').textContent = [tr('北'), tr('东北'), tr('东'), tr('东南'), tr('南'), tr('西南'), tr('西'), tr('西北')][
      ((Math.round((a * 4) / PI) % 8) + 8) % 8
    ];
    const mark = nearbyStone();
    if (mark && mark.i !== lastMark) {
      lastMark = mark.i;
      notify(tr('石塔 · ') + tr(mark.text));
    }
    if (!mark) lastMark = -1;
  }
  let lastDraw = -1;
  // No movement in a hidden tab. Resume an unattended tour on return.
  let resumeTour = false,
    lock = null,
    acquiring = false;
  function watchingScene() {
    return !document.hidden && !blocked() && Boolean(auto || restartAt || walker.sit || time >= t.duration);
  }
  async function manageDisplay() {
    const watching = watchingScene();
    if (!watching) {
      if (lock) {
        lock.release().catch(() => {});
        lock = null;
      }
      return;
    }
    if (lock || acquiring || !navigator.wakeLock) return;
    acquiring = true;
    try {
      lock = await navigator.wakeLock.request('screen');
      const current = lock;
      current.addEventListener(
        'release',
        () => {
          if (current === lock) lock = null;
        },
        { once: true },
      );
      if (!watchingScene()) manageDisplay();
    } catch {
      /* Browsers may decline in power saving mode. */
    } finally {
      acquiring = false;
    }
  }
  let wasWatching = false;
  function frame(now) {
    const dt = stamp ? clamp((now - stamp) / 1000, 0, 1) : 0;
    stamp = now;
    if (!document.hidden) {
      clock += dt;
      if (!blocked()) skyClock += dt;
      const watching = watchingScene();
      if (watching !== wasWatching) {
        wasWatching = watching;
        manageDisplay();
      }
      if (turning.size && !blocked()) rotateWithKeys(Math.min(0.12, dt));
      advance(dt);
      if (dirty || clock - lastDraw > (home ? 0.16 : winter || currentWeather.storm > 0.05 ? 0.04 : 0.13)) {
        dirty = false;
        render(dt);
        lastDraw = clock;
        if (!home) sound.tick(currentWeather, clock, sat((t.walk(time).y - 1500) / 2200), !muted && !$('panel').open,nearHut);
        else sound.tick(currentWeather, clock, 0, false);
      }
      if (now > noticeEnd && $('notice').textContent) $('notice').textContent = '';
    }
    requestAnimationFrame(frame);
  }
  render(0);
  updateHome();
  $('start').disabled = $('tour').disabled = $('summary').disabled = $('winter').disabled = $('summer').disabled = false;
  function visitPostcard() {
    const visitor = decodeView(location.hash, scenes, phrases.length + 1, [ascent.end, descent.end]);
    if (!visitor) return;
    cancelInput();
    for (const el of document.querySelectorAll('dialog[open]')) el.close();
    home = false;
    $('home').hidden = true;
    $('hud').hidden = false;
    warp(visitor.i, visitor);
    addEventListener('pointerdown', audio, { once: true });
    addEventListener('keydown', audio, { once: true });
  }
  visitPostcard();
  addEventListener('hashchange', visitPostcard);
  if (new URLSearchParams(location.search).has('test'))
    window.trek = {
      reachable() {
        const end = ascent.at(ascent.end),
          seen = new Set(),
          work = [[0, 0]];
        for (let i = 0; i < work.length; i++) {
          const [x, z] = work[i],
            id = x + ',' + z;
          if (seen.has(id) || !onPlaza(x, z) || !draw.canWalk(end.x + x, end.z + z)) continue;
          seen.add(id);
          work.push([x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]);
        }
        return ['7,30', '-27,40', '-69,-3'].map((k) => seen.has(k));
      },
      get state() {
        return {
          time,
          edgeBlocked: !validPosition(-8.41, 30),
          watching: watchingScene(),
          checkpoint: !!checkpoint,
          certificate,
          restartAt,
          pace,
          auto,
          marks,
          p: t.walk(time),
          end: t.end,
          from,
          origin,
          scene,
          winter,
          duration: t.duration,
          weather: currentWeather,
          gaze,
          lateral,
          walker: { ...walker },
          sitBlend,
          elevation,
          freeLook,
          yaw,
          footing: t.footing(t.walk(time).i, winter),
          audio: sound.status(),
        };
      },
      skip(seconds) {
        clock += seconds;
        skyClock += seconds;
        advance(seconds);
        render(0.1);
      },
      sky(s) {
        skyClock = s;
        render(0);
      },
      run(seconds) {
        auto = true;
        advance(seconds);
        stop();
        [yaw, pitch] = heading(t.walk(time));
        if (!freeLook) {
          gaze = yaw;
          elevation = pitch;
        }
        render(0);
      },
      look(angle) {
        freeLook = true;
        aim = gaze = yaw + angle;
        lift = elevation = pitch;
        render(0);
      },
    };
  requestAnimationFrame(frame);
}
init().catch((e) => {
  console.error(e);
  $('label').textContent = tr('加载失败，请刷新');
  $('meta').textContent = e.message;
});
