// L1 sky: the real Sun, Moon and star rotation for a UTC instant and a place.
// Pure functions over astronomy-engine. No clock, DOM, WebGL or renderer types:
// directions are plain local east/north/up vectors that any renderer can map.
//
//   const sky = makeSkyAstro(Astronomy);            // browser build: global from the vendor bundle
//   const sky = require('./sky-astro');             // Node: already bound to the vendored copy
//   sky.snapshot(Date.UTC(2026, 11, 15, 21, 36), sky.FUJI_SUMMIT)
//
// A place is { lat, lon, height, horizon }. `height` is the eye in metres above sea level.
// `horizon` is the height of the distant horizon line; it defaults to `height` (flat ground, no dip).
// For the summit the far horizon is the sea, so `horizon: 0` turns on the horizon-dip correction.
function makeSkyAstro(A) {
  const DEG = Math.PI / 180;
  const HOUR = 3600e3;
  const FUJI_SUMMIT = Object.freeze({ lat: 35.3606, lon: 138.7278, height: 3776, horizon: 0 });
  const FUJIYOSHIDA = Object.freeze({ lat: 35.4875, lon: 138.8075, height: 0 });

  const time = (t) => A.MakeTime(t instanceof Date ? t : new Date(t));
  const ms = (astroTime) => (astroTime ? astroTime.date.getTime() : null);
  const observer = (p) => new A.Observer(p.lat, p.lon, p.height || 0);
  // Metres of eye above the horizon line; astronomy-engine turns this into dip plus the longer refracted path.
  const lift = (p) => Math.max(0, (p.height || 0) - (p.horizon ?? p.height ?? 0));

  function enu(azimuth, altitude) {
    const a = azimuth * DEG,
      h = altitude * DEG;
    return { east: Math.cos(h) * Math.sin(a), north: Math.cos(h) * Math.cos(a), up: Math.sin(h) };
  }

  // Apparent (refracted) position of a body, azimuth clockwise from north, all in degrees.
  function position(body, t, place) {
    const at = time(t),
      obs = observer(place);
    const eq = A.Equator(body, at, obs, true, true);
    const hor = A.Horizon(at, obs, eq.ra, eq.dec, 'normal');
    return { azimuth: hor.azimuth, altitude: hor.altitude, direction: enu(hor.azimuth, hor.altitude), distanceAu: eq.dist };
  }

  // Apparent dip of a sea horizon seen from `metres` above it, with standard terrestrial refraction (k = 0.13).
  // 3,776 m gives about 1.8°. The event search below uses astronomy-engine's own, slightly fuller model.
  function horizonDip(metres) {
    const k = 0.13;
    return Math.sqrt((2 * (1 - k) * Math.max(0, metres)) / 6371000) / DEG;
  }

  // Start of the local calendar day containing `t`, for a fixed UTC offset in hours (Japan: 9, no DST).
  function localMidnight(t, utcOffset) {
    const local = new Date((t instanceof Date ? t.getTime() : t) + utcOffset * HOUR);
    return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - utcOffset * HOUR;
  }

  // Sunrise and sunset are the upper limb on the (dipped) horizon with standard refraction.
  // Civil twilight is the Sun's centre at -6° geometric altitude; it does not move with the dip.
  // Any event that does not happen that day is null.
  function sunEvents(t, place, utcOffset = 9) {
    const start = time(localMidnight(t, utcOffset)),
      obs = observer(place),
      up = lift(place);
    const riseSet = (dir) => ms(A.SearchRiseSet(A.Body.Sun, obs, dir, start, 1, up));
    const civil = (dir) => ms(A.SearchAltitude(A.Body.Sun, obs, dir, start, 1, -6));
    return {
      civilDawn: civil(+1),
      sunrise: riseSet(+1),
      sunset: riseSet(-1),
      civilDusk: civil(-1),
      dip: horizonDip(up),
    };
  }

  // phase: Moon-Sun ecliptic longitude, 0 new, 90 first quarter, 180 full, 270 last quarter.
  // illumination: lit fraction of the disc, 0..1. age: days since the last new moon.
  function moon(t, place) {
    const at = time(t);
    const lit = A.Illumination(A.Body.Moon, at);
    const last = A.SearchMoonPhase(0, at, -31);
    return {
      ...position(A.Body.Moon, at, place),
      phase: A.MoonPhase(at),
      illumination: lit.phase_fraction,
      age: at.ut - last.ut,
    };
  }

  // Star sphere orientation. `matrix` maps an equatorial-of-date unit vector
  // (x toward RA 0h, z toward the north celestial pole) to local [east, north, up].
  // `rotation` is local apparent sidereal time as an angle, for a renderer that only spins a dome about the pole.
  function stars(t, place) {
    const gast = A.SiderealTime(time(t));
    const lst = (((gast + place.lon / 15) % 24) + 24) % 24;
    const th = (lst * 15) * DEG,
      ph = place.lat * DEG;
    const [st, ct, sp, cp] = [Math.sin(th), Math.cos(th), Math.sin(ph), Math.cos(ph)];
    return {
      gast,
      lst,
      rotation: th,
      poleAltitude: place.lat,
      matrix: [
        [-st, ct, 0],
        [-sp * ct, -sp * st, cp],
        [cp * ct, cp * st, sp],
      ],
    };
  }

  function sun(t, place) {
    return position(A.Body.Sun, t, place);
  }

  function snapshot(t, place, utcOffset = 9) {
    return { sun: sun(t, place), sunEvents: sunEvents(t, place, utcOffset), moon: moon(t, place), stars: stars(t, place) };
  }

  return { FUJI_SUMMIT, FUJIYOSHIDA, sun, sunEvents, moon, stars, snapshot, horizonDip, localMidnight };
}
if (typeof module !== 'undefined') module.exports = makeSkyAstro(require('./vendor/astronomy-engine/astronomy.browser.min.js'));
