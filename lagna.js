/* Lagna (sidereal ascendant), sidereal planet signs, planets in the lagna and planets aspecting it.
   astronomy-engine for positions, Lahiri ayanamsa, whole-sign houses, true-node Rahu/Ketu.
   Works in the browser (global Astronomy) and in Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('astronomy-engine'));
  else root.Lagna = factory(root.Astronomy);
})(typeof self !== 'undefined' ? self : this, function (A) {
  const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const RASHI = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
  const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  /* Houses each planet aspects, counted from the house it sits in (that house = 1).
     Every planet aspects the 7th; Mars, Jupiter, Saturn, Rahu and Ketu have special aspects too. */
  const ASPECTS = {
    Sun: [7], Moon: [7], Mercury: [7], Venus: [7],
    Mars: [4, 7, 8], Jupiter: [5, 7, 9], Saturn: [3, 7, 10], Rahu: [5, 7, 9], Ketu: [5, 7, 9]
  };
  const mod = (x, m) => ((x % m) + m) % m;
  const rad = Math.PI / 180;

  function ayanamsa(date) {
    const yrs = (date.getTime() / 86400000 + 2440587.5 - 2435553.5) / 365.25;
    return 23.245524743 + yrs * (50.2879 + 0.000111 * yrs) / 3600;
  }
  const centuries = date => (date.getTime() / 86400000 + 2440587.5 - 2451545.0) / 36525;

  function tropicalLon(body, date) {
    if (body === 'Sun') return A.SunPosition(date).elon;
    if (body === 'Moon') return A.EclipticGeoMoon(date).lon;
    const rot = A.Rotation_EQJ_ECT(date);
    return A.SphereFromVector(A.RotateVector(rot, A.GeoVector(A.Body[body], date, true))).lon;
  }
  /* True (osculating) lunar node: ascending node of the Moon's instantaneous orbit, true ecliptic of date */
  function trueNode(date) {
    const t = A.MakeTime(date), rot = A.Rotation_EQJ_ECT(t);
    const p = A.RotateVector(rot, A.GeoMoon(t)), q = A.RotateVector(rot, A.GeoMoon(t.AddDays(1 / 1440)));
    const v = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z };
    const hx = p.y * v.z - p.z * v.y, hy = p.z * v.x - p.x * v.z;
    return mod(Math.atan2(hx, -hy) / rad, 360);
  }
  function ascendant(date, lat, lon) {
    const T = centuries(date);
    const eps = (23.4392911 - 0.0130042 * T) * rad;
    const ramc = mod(A.SiderealTime(date) * 15 + lon, 360) * rad;
    const asc = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(lat * rad) * Math.sin(eps))) / rad;
    return mod(asc, 360);
  }

  /* utc: Date; lat, lon in degrees */
  function compute(utc, lat, lon) {
    const ay = ayanamsa(utc);
    const sid = x => mod(x - ay, 360);
    const lagnaLon = sid(ascendant(utc, lat, lon));
    const lagnaIdx = Math.floor(lagnaLon / 30);
    const lons = {};
    for (const p of PLANETS.slice(0, 7)) lons[p] = sid(tropicalLon(p, utc));
    lons.Rahu = sid(trueNode(utc));
    lons.Ketu = mod(lons.Rahu + 180, 360);
    const planets = PLANETS.map(p => {
      const s = Math.floor(lons[p] / 30);
      return { name: p, lon: lons[p], sign: SIGNS[s], signIndex: s, house: mod(s - lagnaIdx, 12) + 1 };
    });
    return {
      lagna: { lon: lagnaLon, sign: SIGNS[lagnaIdx], rashi: RASHI[lagnaIdx], index: lagnaIdx, degree: lagnaLon - lagnaIdx * 30 },
      planets,
      ...analyse(lagnaIdx, Object.fromEntries(planets.map(p => [p.name, p.signIndex])))
    };
  }

  /* signs: {Sun: 0..11, ...}. Returns planets sitting in the lagna and planets aspecting it. */
  function analyse(lagnaIdx, signs) {
    const inLagna = [], aspecting = [];
    for (const p of PLANETS) {
      const s = signs[p];
      if (s == null) continue;
      if (s === lagnaIdx) { inLagna.push(p); continue; }
      const nth = mod(lagnaIdx - s, 12) + 1; /* lagna counted from the planet's sign */
      if (ASPECTS[p].includes(nth)) aspecting.push(p);
    }
    return { inLagna, aspecting };
  }

  return { compute, analyse, ascendant, SIGNS, RASHI, PLANETS, ASPECTS };
});
