// A scenic postcard only contains fixed choices, never user-authored markup or progress.
function decodeView(fragment, scenes, count, lengths) {
  if (!fragment.startsWith('#view=') || fragment.length > 100) return null;
  const parts = fragment.slice(6).split(',');
  if (![10, 13].includes(parts.length) || parts.some((p) => !/^-?\d{1,7}$/.test(p))) return null;
  const [route, i, ice, scene, seconds, seed, yaw, pitch, message, progress, stones = message ? 5 : 0, x = 0, z = 0] =
    parts.map(Number);
  if (
    ![0, 1].includes(route) ||
    i < 0 ||
    i > lengths[route] ||
    ![0, 1].includes(ice) ||
    !scenes[scene] ||
    seconds < 0 ||
    seed < 0 ||
    seed > 65535 ||
    Math.abs(yaw) > 3142 ||
    Math.abs(pitch) > 1490 ||
    message < 0 ||
    message >= count ||
    progress < 0 ||
    stones < 0 ||
    stones > 10 ||
    Boolean(stones) !== Boolean(message) ||
    !onPlaza(x / 10, z / 10) ||
    ((x || z) && (route || i !== lengths[0])) ||
    progress > 10000
  )
    return null;
  return {
    route,
    i,
    winter: !!ice,
    scene: scenes[scene],
    seconds: seconds / 10,
    seed,
    yaw: yaw / 1000,
    pitch: pitch / 1000,
    message,
    stones,
    x: x / 10,
    z: z / 10,
    u: progress / 10000,
  };
}

function paintSummit(canvas, record, name) {
  const c = canvas.getContext('2d'),
    random = RNG(450);
  const dark = '#1d3441',
    gold = '#a27e49',
    red = '#ba4c36';
  const label = (text, x, y, style, color = dark) => {
    c.textAlign = 'center';
    c.font = style;
    c.fillStyle = color;
    c.fillText(text, x, y, 992);
  };
  c.fillStyle = '#f9f5e9';
  c.fillRect(0, 0, 1160, 1440);
  c.strokeStyle = gold;
  c.lineWidth = 2;
  c.strokeRect(39, 39, 1082, 1362);
  c.strokeRect(49, 49, 1062, 1342);
  label('F U J I    T R A I L S     /     吉 田 口', 580, 146, '500 27px sans-serif', gold);
  c.save();
  c.beginPath();
  c.rect(90, 182, 980, 440);
  c.clip();
  c.fillStyle = red;
  c.beginPath();
  c.arc(746, 326, 112, 0, TAU);
  c.fill();
  for (let j = 0; j < 4; j++) {
    const snow = j === 1;
    const base = [500, 310, 511, 565][j];
    c.fillStyle = ['#c1caca', '#5a7887', '#335161', dark][j];
    c.beginPath();
    c.moveTo(70, 660);
    for (let x = 70; x <= 1090; x += 3) {
      let y = base + vnoise1(x * 0.008, j) * 34 + vnoise1(x * 0.026, j) * 8;
      if (snow) y = base + Math.max(0, Math.abs(x - 524) - 69) * 0.58 + vnoise1(x * 0.056) * 6;
      c.lineTo(x, y);
    }
    c.lineTo(1090, 660);
    c.fill();
    if (snow) {
      c.strokeStyle = '#f5f2e5';
      c.lineWidth = 4;
      for (let x = 346; x < 709; x += 3) {
        const y = base + Math.max(0, Math.abs(x - 524) - 69) * 0.58 + vnoise1(x * 0.056) * 6;
        const l = (463 - y) * (0.28 + 0.59 * random());
        c.beginPath();
        c.moveTo(x, y + 2);
        c.lineTo(x + (x - 524) * l * 0.006, y + l);
        c.stroke();
      }
    }
  }
  c.restore();
  label(tr('富 士 山 登 顶 纪 念'), 580, 757, '600 66px serif');
  label('V I R T U A L    A S C E N T    ·    Y O S H I D A', 580, 818, '25px sans-serif', gold);
  label(name.trim() || tr('山行者'), 580, 953, '600 58px serif');
  label(tr('由五合目出发，走完全程，抵达吉田口山顶'), 580, 1044, '32px serif');
  label(
    '6.69 km      /      ' + record.alt + ' m      /      ' + (record.winter ? tr('冬富士') : tr('夏富士')),
    580,
    1126,
    '32px sans-serif',
  );
  label(record.date + '   ·   JST', 580, 1260, '28px sans-serif', gold);
  label(tr('虚拟登山纪念  ·  MOUNTAIN HOURS'), 580, 1322, '22px sans-serif', gold);
  c.strokeStyle = red;
  c.lineWidth = 5;
  c.strokeRect(893, 1207, 98, 98);
  label('登頂', 942, 1270, 'bold 36px serif', red);
}
