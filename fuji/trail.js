// All lengths in local metres. Time is active model seconds, independent of FPS and pace.
function makeTrail(route, grids) {
  function height(x, z) {
    for (const g of grids) {
      const u = (x - g.x0) / g.step,
        v = (z - g.z0) / g.step;
      if (u < 0 || v < 0 || u >= g.nx - 1 || v >= g.nz - 1) continue;
      const i = Math.floor(u),
        j = Math.floor(v),
        k = j * g.nx + i,
        a = g.data;
      const row = (n) => a[n] + (a[n + 1] - a[n]) * (u - i);
      const h = row(k);
      return (h + (row(k + g.nx) - h) * (v - j)) * 0.1;
    }
    return 0;
  }
  const sand = !!route.descending;
  const P = [],
    line = route.line;
  let length = 0,
    next = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1],
      dx = line[i][0] - a,
      dz = line[i][1] - b,
      l = Math.hypot(dx, dz);
    while (next < length + l) {
      const t = (next - length) / l,
        x = a + dx * t,
        z = b + dz * t;
      P.push({ x, z, h: height(x, z) });
      next++;
    }
    length += l;
  }
  const end = P.length,
    [x, z] = line.at(-1);
  P.push({ x, z, h: height(x, z) });
  const at = (i) => P[Math.min(end, Math.max(0, i))];
  const bins = new Map(),
    key = (x, z) => Math.floor(x / 8) * 10000 + Math.floor(z / 8);
  for (let i = 0; i <= end; i++) {
    const p = P[i],
      r = Math.min(i, end - i, 5);
    p.y = 0;
    for (let k = -r; k <= r; k++) p.y += (at(i + k).h * (r + 1 - Math.abs(k))) / (r + 1) ** 2;
    p.w = sand ? 2.45 + 0.55 * Math.sin(i / 32) : i < 100 ? 3.5 : i < 890 ? 2.25 : i < 1900 ? 1.6 : 1.06;
    p.i = i;
    const id = key(p.x, p.z);
    if (!bins.has(id)) bins.set(id, []);
    bins.get(id).push(p);
  }
  let effort = 0;
  for (const p of P) {
    const i = p.i,
      a = at(i - 15),
      b = at(i + 15);
    const grade = (b.y - a.y) / (b.i - a.i);
    // Bound local DEM noise. More seconds per metre uphill and in thinner air.
    if (i)
      effort +=
        (0.8 + 3.8 * Math.max(0, grade) + 1.5 * Math.max(0, -grade - 0.08)) * (1 + 0.00017 * Math.max(0, p.y - 2400));
    p.t = effort;
  }
  const duration = sand ? 5400 : 21600;
  for (const p of P) p.t = (p.t / effort) * duration;
  function nearest(x, z) {
    let d = Infinity,
      pt = null;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const list = bins.get(key(x + 8 * a, z + 8 * b));
        if (list)
          for (const p of list) {
            const dd = (p.x - x) ** 2 + (p.z - z) ** 2;
            if (dd < d) {
              d = dd;
              pt = p;
            }
          }
      }
    return { p: pt, d: Math.sqrt(d) };
  }
  function pos(i) {
    const j = Math.floor(i),
      a = at(j),
      b = at(j + 1),
      u = i - j;
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u, i, w: a.w };
  }
  function walk(t) {
    let lo = 0,
      hi = end;
    while (hi - lo > 1) {
      const m = (hi + lo) >> 1;
      if (P[m].t < t) lo = m;
      else hi = m;
    }
    return pos(lo + Math.max(0, Math.min(1, (t - P[lo].t) / (P[hi].t - P[lo].t))));
  }
  const huts = route.huts
    .map((h) => {
      let p = P[0],
        d = Infinity;
      for (const a of P) {
        const l = Math.hypot(a.x - h.x, a.z - h.z);
        if (l < d) {
          p = a;
          d = l;
        }
      }
      return { ...h, p, d };
    })
    .sort((a, b) => a.p.i - b.p.i);
  // Illustrative patches within the forest and timber treads by Tomoe-kan.
  // Scenery and the boot at the centre of the trail use the same boundaries.
  function turf(i) {
    if (sand || i < 135 || i > 1670) return 0;
    const wave = Math.cos((i - 978) * 0.091) * 0.58 + Math.cos((i - 978) * 0.043) * 0.42;
    return Math.min(1, Math.max(0, (wave - 0.11) * 1.68));
  }
  function footing(i, winter = false) {
    if (winter && (!sand || pos(i).y > 1820)) return 'snow';
    if (sand) return 'sand';
    if (i >= 5479 && i < 5496) return 'wood';
    if (i < 100 || (i >= 3130 && i < 4220) || i > 6180) return 'rock';
    if (turf(i) > 0.48) return 'grass';
    return i < 1690 ? 'earth' : 'gravel';
  }
  return { sand, turf, footing, P, end, at, walk, pos, nearest, height, huts, duration, length };
}
if (typeof module !== 'undefined') module.exports = makeTrail;
