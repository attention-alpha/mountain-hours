// ---------------------------------------------------------------- real places: latitude and longitude <-> the game's metres
// A real resort (03c_resort.js) is laid out in one local frame, the same for its snow, runs, lifts, buildings, trees, map and the player:
//   a Transverse Mercator projection on the GRS80 ellipsoid (the ellipsoid of JGD2011 and, to the millimetre, of WGS84), its central meridian
//   and its origin of latitude at the resort's own origin point, scale factor 1 there, no false easting or northing. Within ten kilometres of
//   the origin a metre on the map is a metre on the ground to better than one part in a million.
//   world x = easting (m, east of the origin), world z = -northing (m; north is -z), world y = elevation above sea level (m, the DEM's datum).
// So north is the way the procedural mountain falls (-z), east is +x, and nothing is scaled: 1 unit = 1 m in all three axes.
// The same file is read by the page and by the build tools (node tools/resorts/*.js): it has no other dependency.
const ResortGeo = (() => {
  const A_GRS80 = 6378137, F_GRS80 = 1 / 298.257222101, D2R = Math.PI / 180;
  const n = F_GRS80 / (2 - F_GRS80), n2 = n * n, n3 = n2 * n, n4 = n3 * n;
  const RA = A_GRS80 / (1 + n) * (1 + n2 / 4 + n4 / 64);                                   // the rectifying radius
  const AL = [n / 2 - 2 * n2 / 3 + 5 * n3 / 16 + 41 * n4 / 180, 13 * n2 / 48 - 3 * n3 / 5 + 557 * n4 / 1440, 61 * n3 / 240 - 103 * n4 / 140, 49561 * n4 / 161280];
  const BE = [n / 2 - 2 * n2 / 3 + 37 * n3 / 96 - n4 / 360, n2 / 48 + n3 / 15 - 437 * n4 / 1440, 17 * n3 / 480 - 37 * n4 / 840, 4397 * n4 / 161280];
  const DE = [2 * n - 2 * n2 / 3 - 2 * n3 + 116 * n4 / 45, 7 * n2 / 3 - 8 * n3 / 5 - 227 * n4 / 45, 56 * n3 / 15 - 136 * n4 / 35, 4279 * n4 / 630];
  const E2 = 2 * Math.sqrt(n) / (1 + n);
  const atanh = x => 0.5 * Math.log((1 + x) / (1 - x)), sinh = Math.sinh, cosh = Math.cosh;
  // the conformal latitude's tangent
  const tauP = lat => { const s = Math.sin(lat); return sinh(atanh(s) - E2 * atanh(E2 * s)); };
  // a frame at (lat0, lon0) in degrees. Krüger's series to n^4: good to a fraction of a millimetre within some hundreds of km of the meridian
  function frame(lat0, lon0, k0 = 1) {
    const l0 = lon0 * D2R, x0 = Math.atan(tauP(lat0 * D2R));
    let N0 = x0; for (let j = 0; j < 4; j++) N0 += AL[j] * Math.sin(2 * (j + 1) * x0);
    N0 *= k0 * RA;
    const F = { lat0, lon0, k0 };
    // -> [easting, northing] in metres
    F.toEN = function (lat, lon, out) {
      const t = tauP(lat * D2R), dl = lon * D2R - l0, xi = Math.atan2(t, Math.cos(dl)), eta = atanh(Math.sin(dl) / Math.sqrt(1 + t * t));
      let E = eta, N = xi;
      for (let j = 0; j < 4; j++) { const k = 2 * (j + 1); E += AL[j] * Math.cos(k * xi) * sinh(k * eta); N += AL[j] * Math.sin(k * xi) * cosh(k * eta); }
      out = out || [0, 0]; out[0] = k0 * RA * E; out[1] = k0 * RA * N - N0; return out;
    };
    // -> [lat, lon] in degrees
    F.toLL = function (E, N, out) {
      const xi = (N + N0) / (k0 * RA), eta = E / (k0 * RA);
      let x1 = xi, e1 = eta;
      for (let j = 0; j < 4; j++) { const k = 2 * (j + 1); x1 -= BE[j] * Math.sin(k * xi) * cosh(k * eta); e1 -= BE[j] * Math.cos(k * xi) * sinh(k * eta); }
      const chi = Math.asin(Math.sin(x1) / cosh(e1));
      let lat = chi; for (let j = 0; j < 4; j++) lat += DE[j] * Math.sin(2 * (j + 1) * chi);
      out = out || [0, 0]; out[0] = lat / D2R; out[1] = (l0 + Math.atan2(sinh(e1), Math.cos(x1))) / D2R; return out;
    };
    // the game's own axes: x east, z south (north is -z). y is the elevation and passes through untouched
    F.toWorld = function (lat, lon, out) { const en = F.toEN(lat, lon, _en); out = out || [0, 0]; out[0] = en[0]; out[1] = -en[1]; return out; };
    F.fromWorld = function (x, z, out) { return F.toLL(x, -z, out); };
    // how far true north lies off -z at a point (radians, clockwise positive seen from above): the meridians lean toward the central one
    F.convergence = function (x, z) { const a = F.fromWorld(x, z, _ll), b = F.toWorld(a[0] + 1e-4, a[1], _w); return Math.atan2(b[0] - x, -(b[1] - z)); };
    return F;
  }
  const _en = [0, 0], _ll = [0, 0], _w = [0, 0];
  // ---- the web-map tile pyramid (XYZ tiles, 256 px, spherical Mercator), which is how GSI serves elevation and photographs
  const tile = {
    // fractional tile coordinates of a place at zoom z
    fromLL(lat, lon, z, out) { const s = Math.pow(2, z), y = Math.asinh(Math.tan(lat * D2R)); out = out || [0, 0]; out[0] = (lon + 180) / 360 * s; out[1] = (1 - y / Math.PI) / 2 * s; return out; },
    toLL(tx, ty, z, out) { const s = Math.pow(2, z); out = out || [0, 0]; out[0] = Math.atan(sinh(Math.PI * (1 - 2 * ty / s))) / D2R; out[1] = tx / s * 360 - 180; return out; },
    // metres a pixel covers on the ground at that latitude (256 px tiles)
    groundRes(lat, z) { return 2 * Math.PI * A_GRS80 * Math.cos(lat * D2R) / (256 * Math.pow(2, z)); },
  };
  // distance on the ellipsoid between two places, metres (Vincenty's inverse; used by the validation tools to check the projection)
  function geodesic(lat1, lon1, lat2, lon2) {
    const a = A_GRS80, f = F_GRS80, b = a * (1 - f), U1 = Math.atan((1 - f) * Math.tan(lat1 * D2R)), U2 = Math.atan((1 - f) * Math.tan(lat2 * D2R)), L = (lon2 - lon1) * D2R;
    const sU1 = Math.sin(U1), cU1 = Math.cos(U1), sU2 = Math.sin(U2), cU2 = Math.cos(U2);
    let lam = L, sS = 0, cS = 1, sig = 0, cSqA = 1, c2SM = 0;
    for (let i = 0; i < 100; i++) {
      const sl = Math.sin(lam), cl = Math.cos(lam);
      sS = Math.hypot(cU2 * sl, cU1 * sU2 - sU1 * cU2 * cl); if (sS === 0) return 0;
      cS = sU1 * sU2 + cU1 * cU2 * cl; sig = Math.atan2(sS, cS);
      const sA = cU1 * cU2 * sl / sS; cSqA = 1 - sA * sA; c2SM = cSqA ? cS - 2 * sU1 * sU2 / cSqA : 0;
      const C = f / 16 * cSqA * (4 + f * (4 - 3 * cSqA)), l2 = L + (1 - C) * f * sA * (sig + C * sS * (c2SM + C * cS * (-1 + 2 * c2SM * c2SM)));
      if (Math.abs(l2 - lam) < 1e-12) { lam = l2; break; } lam = l2;
    }
    const uSq = cSqA * (a * a - b * b) / (b * b), A = 1 + uSq / 16384 * (4096 + uSq * (-768 + uSq * (320 - 175 * uSq))), B = uSq / 1024 * (256 + uSq * (-128 + uSq * (74 - 47 * uSq)));
    const dS = B * sS * (c2SM + B / 4 * (cS * (-1 + 2 * c2SM * c2SM) - B / 6 * c2SM * (-3 + 4 * sS * sS) * (-3 + 4 * c2SM * c2SM)));
    return b * A * (sig - dS);
  }
  return { frame, tile, geodesic, A: A_GRS80, F: F_GRS80, R_MEAN: 6371008.8 };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = ResortGeo;
