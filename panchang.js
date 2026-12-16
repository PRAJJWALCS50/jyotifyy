/* Panchang (tithi, vaar, nakshatra, yoga, karana) for a birth moment.
   astronomy-engine for Sun/Moon positions, Lahiri ayanamsa, vaar counted sunrise to sunrise.
   Works in the browser (global Astronomy) and in Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('astronomy-engine'));
  else root.Panchang = factory(root.Astronomy);
})(typeof self !== 'undefined' ? self : this, function (A) {
  const TITHI = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi'];
  const VAAR = ['Ravivaar', 'Somvaar', 'Mangalvaar', 'Budhvaar', 'Guruvaar', 'Shukravaar', 'Shanivaar'];
  const VAAR_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const NAK = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
  const YOGA = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'];
  const KAR = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti'];
  const mod = (x, m) => ((x % m) + m) % m;
  const SEG = 360 / 27;

  function ayanamsa(date) {
    const yrs = (date.getTime() / 86400000 + 2440587.5 - 2435553.5) / 365.25;
    return 23.245524743 + yrs * (50.2879 + 0.000111 * yrs) / 3600;
  }
  function tzOffsetMin(date, tz) {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const p = Object.fromEntries(f.formatToParts(date).map(x => [x.type, x.value]));
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - date.getTime()) / 60000;
  }
  function zonedToUtc(y, m, d, hh, mm, tz) {
    const guess = Date.UTC(y, m - 1, d, hh, mm);
    let t = guess - tzOffsetMin(new Date(guess), tz) * 60000;
    t = guess - tzOffsetMin(new Date(t), tz) * 60000;
    return new Date(t);
  }

  /* birth: {date:'YYYY-MM-DD', time:'HH:MM', lat, lon, tz} */
  function compute(birth) {
    const [y, m, d] = birth.date.split('-').map(Number);
    const [hh, mm] = birth.time.split(':').map(Number);
    const utc = zonedToUtc(y, m, d, hh, mm, birth.tz);
    const moon = A.EclipticGeoMoon(utc).lon, sun = A.SunPosition(utc).elon, ayan = ayanamsa(utc);
    const e = mod(moon - sun, 360), ti = Math.floor(e / 12);
    const tithi = { index: ti + 1, paksha: ti < 15 ? 'Shukla' : 'Krishna', name: ti === 14 ? 'Purnima' : ti === 29 ? 'Amavasya' : TITHI[ti % 15] };
    const sm = mod(moon - ayan, 360), ni = Math.floor(sm / SEG);
    const yi = Math.floor(mod(moon + sun - 2 * ayan, 360) / SEG);
    const k = Math.floor(e / 6);
    const karana = { index: k + 1, name: k === 0 ? 'Kimstughna' : k >= 57 ? ['Shakuni', 'Chatushpada', 'Naga'][k - 57] : KAR[(k - 1) % 7] };

    const obs = new A.Observer(birth.lat, birth.lon, 0);
    let sunrise = null;
    try { const r = A.SearchRiseSet(A.Body.Sun, obs, +1, zonedToUtc(y, m, d, 0, 0, birth.tz), 1.1); sunrise = r ? r.date : null; } catch (_) {}
    const cal = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const beforeSunrise = !!(sunrise && utc < sunrise);
    const vi = beforeSunrise ? (cal + 6) % 7 : cal;

    return {
      utc, sunrise, beforeSunrise, tithi, karana,
      vaar: { index: vi, name: VAAR[vi], en: VAAR_EN[vi] },
      nakshatra: { index: ni + 1, name: NAK[ni], pada: Math.floor((sm - ni * SEG) / (SEG / 4)) + 1 },
      yoga: { index: yi + 1, name: YOGA[yi] }
    };
  }
  return { compute, zonedToUtc, ayanamsa };
});
