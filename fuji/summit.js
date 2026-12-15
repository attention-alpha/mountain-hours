// Architectural study, using the shopfront rhythm and volcanic roof ballast
// visible in the Yoshida summit photo references. No images are embedded.
function summitVillage(t, { beam, quad, tri, stone, signboard, pipe, bed }) {
  const q = t.at(t.end),
    r = RNG(5249);
  const stoneGrey = [0.298, 0.266, 0.251],
    cream = [0.816, 0.775, 0.653],
    red = [0.723, 0.152, 0.076],
    oak = [0.537, 0.368, 0.207],
    post = [0.206, 0.151, 0.117],
    tin = [0.471, 0.514, 0.546],
    black = [0.055, 0.063, 0.068],
    indigo = [0.089, 0.189, 0.257];
  const hue = (c, f) => c.map((x) => x * f);
  const point = (x, y, z) => [q.x + x, q.y + y, q.z + z];
  // The counter faces east. Positive local u is viewer right.
  const at = (u, y, v = 0) => point(-1.65 + v, y, 30 - u);
  const bar = (a, b, r, col, w) => beam(at(...a), at(...b), r, col, w);
  const panel = (l, b, h, w, v, col) => quad(at(l, b, v), at(l + w, b, v), at(l + w, b + h, v), at(l, b + h, v), col);
  const sign = (x, y, w, h, v, title, sub) =>
    signboard([at(x - w, y, v), at(x + w, y, v), at(x + w, y - h, v), at(x - w, y - h, v)], title, sub);
  for (const [center, width, rise] of [
    [-5.72, 2.84, 1.4],
    [0, 2.84, 2.45],
    [5.72, 2.84, 1.69],
  ]) {
    const a = center - width,
      b = center + width;
    bar([a, 1.12, -3.18], [b, 1.12, -3.18], 1.44, post, 2.98);
    panel(a, 0.05, 2.54, width * 2, -0.18, black);
    for (let k = 0; k < 13; k++) {
      const u = a + (k * width) / 6.5;
      const top = (x) => 2.52 + rise * (1 - Math.abs(x - center) / width);
      const v = u + width / 6.5;
      quad(at(u, 2.5), at(v, 2.5), at(v, top(v)), at(u, top(u)), hue(tin, 1.13 + r() * 0.26));
      bar([u, 2.52, 0.032], [u, top(u) + 0.01, 0.032], 0.019, post);
    }
    for (let h = 0.33; h < rise; h += 0.35) {
      const w = width * (1 - h / rise);
      bar([center - w, 2.52 + h, 0.026], [center + w, 2.52 + h, 0.026], 0.012, post);
    }
    for (const side of [-1, 1]) {
      const edge = center + side * (width + 0.035);
      quad(
        at(edge, 2.52, 0.3),
        at(center, 2.52 + rise, 0.3),
        at(center, 2.52 + rise, -6.5),
        at(edge, 2.52, -6.5),
        hue(tin, 0.72),
      );
      bar([center, 2.53 + rise, 0.32], [edge, 2.53, 0.32], 0.088, cream);
      for (let k = 0; k < 75; k++) {
        const f = r();
        stone(
          ...at(lerp(center, edge, f), 2.61 + rise * (1 - f), 0.12 - r() * 6.38),
          0.09 + r() * 0.132,
          0.14,
          hue(stoneGrey, 0.67 + r() * 0.6),
        );
      }
    }
    quad(at(a, 2.7, 0), at(b, 2.7, 0), at(b, 2.38, 1.26), at(a, 2.38, 1.26), tin);
    bar([a, 2.37, 1.27], [b, 2.37, 1.27], 0.056, post);
    for (let u = a; u <= b + 0.01; u += width * 0.5) {
      bar([u, 0, 0.018], [u, 2.64, 0.018], 0.069, post);
      bar([u, 1.84, 0.04], [u, 2.36, 1.18], 0.044, post);
      bar([u, 2.7, 0], [u, 2.38, 1.28], 0.028, black);
    }
    for (const side of [-1, 1]) {
      const x = center + side * 1.87;
      bar([x, 2.31, 0.957], [x, 2.49, 0.957], 0.031, post);
      bar([x - 0.146, 2.262, 0.957], [x + 0.146, 2.262, 0.957], 0.031, black, 0.095);
      bar([x - 0.128, 2.208, 0.957], [x + 0.128, 2.208, 0.957], 0.039, [6.9, 0.89, 0.62], 0.063);
    }
    const n = center === 0 ? 0 : center < 0 ? 1 : 2;
    sign(center, 3.13, 1.19, 0.477, 0.37, ['頂上 山口屋', '富士山みやげ', '山頂食堂'][n]);
    for (let k = 0; k < 4; k++) {
      const x = a + 0.71 + k * 1.42;
      if (k === 1 && n !== 1) {
        for (let j = 0; j < 4; j++) panel(x - 0.657 + j * 0.329, 1.68, 0.53, 0.313, 0.208, n === 2 ? indigo : red);
        continue;
      }
      panel(x - 0.63, 0.32, 1.83, 1.26, -0.075, post);
      for (let j = 0; j < 2; j++)
        for (let l = 0; l < 3; l++)
          panel(x - 0.573 + j * 0.58, 0.67 + l * 0.478, 0.439, 0.539, -0.046, [
            6.16 + r() * 0.37,
            0.375 + r() * 0.28,
            0.128 + r() * 0.126,
          ]);
      bar([x - 0.67, 0.63, 0.02], [x + 0.67, 0.63, 0.02], 0.044, oak);
      if (n === 2) continue;
      const d = k === 2 ? 1.21 : 0.78;
      for (const e of [-0.54, 0.54]) bar([x + e, 0, d], [x + e, 0.77, d], 0.049, oak);
      bar([x - 0.675, 0.81, d], [x + 0.675, 0.81, d], 0.06, hue(oak, 1.3), 0.34);
      bar([x - 0.66, 0.62, d + 0.286], [x + 0.66, 0.62, d + 0.286], 0.123, oak, 0.045);
      if (k === 3) {
        for (const e of [-0.57, 0.57]) bar([x + e, 0.82, d], [x + e, 1.81, d], 0.027, oak);
        for (const h of [1.44, 1.8]) {
          bar([x - 0.59, h, d], [x + 0.59, h, d], 0.029, oak);
          for (let j = 0; j < 7; j++) {
            const u = x - 0.487 + 0.16 * j;
            bar([u, h, d], [u, h - 0.087, d], 0.007, cream);
            panel(u - 0.056, h - 0.235, 0.161, 0.112, d + 0.029, [red, indigo, cream][(j + n) % 3]);
          }
        }
      }
      for (let j = 0; j < 8; j++) {
        const u = x - 0.516 + j * 0.147;
        if (k === 2 || n === 1) {
          const h = 0.952 + r() * 0.098;
          bar([u, 0.89, d], [u, h, d], 0.058, [cream, red, indigo, oak][(j + k) % 4]);
          bar([u, h, d], [u, h + 0.022, d], 0.057, cream);
        } else {
          pipe(at(u, 0.872, d + 0.092), at(u, 1.079, d + 0.092), 0.048, [indigo, tin, red, cream][j % 4]);
          pipe(at(u, 1.078, d + 0.092), at(u, 1.123, d + 0.092), 0.032, cream);
        }
      }
    }
  }
  sign(-5.78, 1.352, 1.02, 0.293, 1.603, '富士山 登頂記念');
  sign(6.6, 1.41, 0.869, 0.356, 0.119, 'うどん ・ らーめん');
  for (const z of [24, 36]) {
    for (const dx of [-0.225, -0.075, 0.075, 0.225])
      beam(point(5.28 + dx, 0.48, z - 1.33), point(5.28 + dx, 0.48, z + 1.33), 0.049, oak, 0.071);
    for (const side of [-1, 1]) beam(point(4.99, 0.208, z + side), point(5.59, 0.208, z + side), 0.21, post, 0.083);
  }
  // Distant observatory cluster on the high point across the bowl.
  const high = point(-516, 58.94, 546);
  for (const [x, z, h] of [
    [-9, 1, 5],
    [0, 0, 7],
    [7, 5, 4],
  ]) {
    const p = (a, b, c) => v3.add(high, [a + x, b, c + z]);
    beam(p(-5, -1, 0), p(5, -1, 0), h, cream, 4);
    beam(p(-5, h - 1, 0), p(5, h - 1, 0), 0.37, tin, 4.3);
    beam(p(0, h, 0), p(0, h + 6, 0), 0.18, post);
  }
  // Rail set back from the steep drop. Break the straight line with hanging rope.
  const foot = (x, z, h) => [q.x + x, bed(q.x + x, q.z + z) + h, q.z + z];
  let prev;
  for (let i = 0; i <= 11; i++) {
    const x = i < 7 ? -28.7 : -28.7 + 3.58 * (i - 6),
      z = i < 7 ? 25.9 + 3.48 * i : 46.78;
    const A = foot(x, z, 0.791);
    beam(foot(x, z, -0.4), A, 0.049, post);
    beam(foot(x, z, 0.709), A, 0.054, cream);
    if (prev) {
      const m = v3.lerp(prev, A, 0.5);
      m[1] -= 0.217;
      beam(prev, m, 0.022, oak);
      beam(m, A, 0.022, oak);
    }
    prev = A;
  }
  for (let i = 0; i < 147; i++) {
    const x = -29.75 - r() * 3.72,
      z = 23 + r() * 32;
    const size = 0.143 + r() ** 2 * 0.636;
    stone(...foot(x, z, -0.044), size, size * 0.771, hue(stoneGrey, 0.48 + r() * 0.87));
  }
  // Trail board faces the plaza, with the opening to the rim on its west.
  const board = (x, z, w, y) => [
    point(x - w, y, z),
    point(x + w, y, z),
    point(x + w, y - 0.39, z),
    point(x - w, y - 0.39, z),
  ];
  for (const s of [-1, 1]) beam(foot(2.56 + s * 0.62, 18, -0.15), foot(2.56 + s * 0.62, 18, 1.56), 0.061, post);
  signboard(board(2.56, 17.91, 0.87, 1.54), '火口 →', 'CRATER RIM');
  signboard(board(2.56, 17.91, 0.87, 1.101), '売店 ↑', 'SUMMIT SHOPS');
}
