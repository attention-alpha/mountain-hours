// Shared trail grading. Both renderers walk on this triangulation.
function trailGround(t,terraces){
  function surface(x, z, step = 0) {
    let y = t.height(x, z),
      cover = 0,
      // Farther than the nearest-route search radius. Retain off-trail copses.
      edge = -12;
    if (step <= 2.5) {
      for (const h of terraces) {
        const dx = x - h.x,
          dz = z - h.z;
        if (Math.abs(dx) > 22 || Math.abs(dz) > 22) continue;
        const gap = Math.max(Math.abs(dx * h.u[0] + dz * h.u[2]) - h.r, Math.abs(dx * h.v[0] + dz * h.v[2]) - h.depth);
        y = lerp(y, h.y - 0.08, smooth(3.5, 1, gap));
      }
      const { d, p } = t.nearest(x, z);
      if (p) {
        edge = p.w - d;
        cover = t.turf(p.i);
        const a = t.at(p.i - 1),
          b = t.at(p.i + 1),
          dx = b.x - a.x,
          dz = b.z - a.z;
        const along = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        y = lerp(y, lerp(a.y, b.y, along), smooth(-1.35, 0.1, edge));
      }
      if (!t.sand && y > 3690) {
        const end = t.at(t.end);
        const dx = x - end.x,
          dz = z - end.z;
        const border = Math.max(-20 - dx, dx - 8, -6 - dz, dz - 46);
        const ridge = Math.max(-86 - dx, dx + 9, -18 - dz, dz);

        y = lerp(
          y,
          end.y - 0.012 * dx + 0.003 * dz,
          smooth(4, -0.25, border) * smooth(1, 3, d + (p ? 3 * smooth(t.end - 7, t.end, p.i) : 0)),
        );
        // Keep the rising footpath continuous at the plaza and erode the lip.
        const path = smooth(3.5, -0.6, ridge);
        const bench = end.y + .115 + 9.35*smooth(12,51,-dx);
        y=lerp(y,bench+.069*vnoise2(x*.47,z*.37,38),path);
        // The last hairpin is narrower than the elevation grid. A nearest-leg
        // blend alone cuts two trenches with a vertical bank at the turn.
        // Grade its lower and upper traverses in local metres, blending across
        // their shared bank without changing the survey line or trail clock.
        if (dz < -.12 && dz > -20 && dx > -11 && dx < 10.5) {
          const along = Math.max(0, dx + 6.85);
          const side = dz + 13.48 - dx * .39;
          const lower = -.41 - Math.sqrt(.30 + along * along * .21);
          const upper = -.98 * (1 - smooth(-15, -1, dz));
          const level = lerp(lower, upper, smooth(.72, 2.88, side));
          const blend = smooth(-11,-6.1,dx) * smooth(10.5,6.1,dx) *
            smooth(-20,-15,dz) * smooth(-.12,-1.7,dz) * smooth(-3.6,-.45,side);
          y = lerp(y, end.y + level, blend);
        }
        if (dx < -22) {
          const edgeNoise = .83*vnoise2(dx*.13,dz*.15,89)+.52*vnoise2(dx*.52,dz*.41,7);
          y+=edgeNoise*smooth(-4,-.2,dz)*smooth(-15,-38,dx);
        }
      }
      y += 0.063 * vnoise2(x * 1.7, z * 1.7) * smooth(0.14, -0.42, edge);
    }
    // Break up interpolated DEM faces inside the crater, leaving all walks untouched.
    if (y > 3510 && y < 3770 && x < -660 && z > 1265) {
      const r = Math.hypot(x + 879, z - 1530);
      if (r < 320)
        y += smooth(320, 238, r) * (1.63 * vnoise2(x * 0.084, z * 0.091, 77) + 0.619 * vnoise2(x * 0.34, z * 0.29, 8));
    }
    return [y, edge, cover];
  }
  // Intersect small stones with the triangle actually rendered in the inner ring.
  function bed(x, z) {
    const s = 0.625,
      X = Math.floor(x / s) * s,
      Z = Math.floor(z / s) * s,
      u = (x - X) / s,
      v = (z - Z) / s;
    const a = surface(X, Z)[0],
      b = surface(X + s, Z + s)[0];
    return u > v
      ? a * (1 - u) + b * v + surface(X + s, Z)[0] * (u - v)
      : a * (1 - v) + b * u + surface(X, Z + s)[0] * (v - u);
  }
  return {bed,surface};
}
