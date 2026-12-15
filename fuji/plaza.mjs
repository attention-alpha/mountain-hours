// Shared by the anonymous room and the scene. Coordinates in metres east/south
// of the end of the Yoshida approach. The west opening leads to the inner rim.
export function onPlaza(x, z) {
  const ridge = x >= -85 && x <= -10 && z >= -18 && z <= (x < -31 ? -0.5 : 0);
  const inside = ridge || (x >= -18 && x <= 8 && z >= -6 && z <= 46) || (x >= -28 && x < -18 && z >= 26 && z <= 46);
  const stall = x >= -8.4 && x <= 0.65 && z >= 21.3 && z <= 39.1;
  const bench = x >= 4.6 && x <= 5.94 && (Math.abs(z - 24) < 1.76 || Math.abs(z - 36) < 1.76);
  return inside && !stall && !bench;
}

// Cosmetic obstacles are client-side. Older lobby clients still send positions
// within the original polygon, so the server keeps validating that polygon.
export function clearSummit(x, z) {
  if (!onPlaza(x, z)) return false;
  const u = -(x + 7.27) * .542916 - (z - 4.7) * .839787;
  const v =  (x + 7.27) * .839787 - (z - 4.7) * .542916;
  if (Math.abs(u) < 6.53 && Math.abs(v) < 5.36) return false;
  if (Math.abs(Math.abs(u) - 2.016) < .72 && Math.abs(v - 5.48) < .78) return false;
  if (Math.abs(x - 2.56) < 1.09 && Math.abs(z - 17.91) < .38) return false;
  if (Math.abs(z + 8.19) < .86 && (Math.abs(x + 16.5) < .38 || Math.abs(x + 44) < .38)) return false;
  return true;
}
