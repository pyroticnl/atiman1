/* TerraFarm — SIMULATED weather station + soil sensors (until the real Arduino/ESP32 is connected).
 *
 * Produces what the real station will log: one reading every 10 minutes for the last 24 hours from
 *   SHT31 (air temp, humidity) · cup anemometer (wind) · DIY pyranometer (sunlight) ·
 *   tipping-bucket rain gauge · capacitive soil moisture · DS18B20 soil temp · PH-4502C pH
 * and the 24-hour summary the formula needs. Values follow a typical late-November day in
 * Consolacion, Cebu (cool humid night, ~31 °C afternoon, a short afternoon shower).
 *
 * To use the real device: replace TF.station.log() with readings fetched from the ESP32
 * (same field names) — nothing else in the app has to change.
 */
window.TF = window.TF || {};

TF.station = (() => {
  const STEP = 10 * 60 * 1000;      // 10-minute logging interval
  const MM_PER_TIP = 0.64;          // rain gauge calibration: 10 cm funnel, 5 mL buckets
  const SITE = { lat: 10.396, z: 50 }; // Tilhaong, Consolacion, Cebu (approx. elevation)

  // Repeatable pseudo-random numbers, so the same time always gives the same reading.
  const rnd = n => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

  // 0 at 6:00 (coolest) → 1 at 14:00 (hottest) → back to 0 by 6:00 next day.
  const heat = h => {
    const x = ((h - 6) % 24 + 24) % 24;
    return x <= 8 ? (1 - Math.cos(Math.PI * x / 8)) / 2 : (1 + Math.cos(Math.PI * (x - 8) / 16)) / 2;
  };

  function reading(t) {
    const d = new Date(t), h = d.getHours() + d.getMinutes() / 60, n = Math.floor(t / STEP);
    const f = heat(h);
    const shower = h >= 15 && h < 16;                                   // short afternoon shower
    const cool = shower ? 2.2 : (h >= 16 && h < 18 ? 1.2 : 0);
    const at = 24.0 + 7.3 * f - cool + (rnd(n) - .5) * 0.5;             // SHT31 °C
    const rh = Math.min(98, 94 - 33 * f + (shower ? 22 : cool * 6) + (rnd(n + 7) - .5) * 2);
    const day = h > 6 && h < 18 ? Math.pow(Math.sin(Math.PI * (h - 6) / 12), 1.15) : 0;
    const cloud = shower ? 0.25 : 0.82 + 0.18 * Math.sin(n / 5) * rnd(n + 3);
    const sun = Math.max(0, 880 * day * cloud);                         // pyranometer W/m²
    const wind = Math.max(0, 0.9 + 1.7 * day + (shower ? 1.2 : 0) + (rnd(n + 11) - .5) * 0.6); // m/s at 2 m
    const rain = shower ? 6.4 / 6 : 0;                                  // mm in this 10 minutes
    const sinceRain = ((h - 16) % 24 + 24) % 24;                        // hours since the shower ended
    const sm = 24.0 + 0.04 * (24 - sinceRain) * (sinceRain < 24 ? 1 : 0) + (rnd(n + 5) - .5) * 0.2; // soil moisture %
    const st = 26.2 + 2.6 * heat(h - 2) + (rnd(n + 9) - .5) * 0.2;      // DS18B20 soil °C (lags the air)
    const ph = 6.4 + (rnd(n + 13) - .5) * 0.06;                         // PH-4502C
    return { t, at, rh, wind, sun, rain, sm, st, ph };
  }

  /* Last 24 hours of readings + the daily values the formula uses. */
  function log(now = Date.now()) {
    const end = Math.floor(now / STEP) * STEP, pts = [];
    for (let t = end - 143 * STEP; t <= end; t += STEP) pts.push(reading(t));
    const at = pts.map(p => p.at), rh = pts.map(p => p.rh);
    const rain = pts.reduce((s, p) => s + p.rain, 0);
    const tips = Math.round(rain / MM_PER_TIP);
    const last = pts[pts.length - 1];
    const doy = Math.floor((now - new Date(new Date(now).getFullYear(), 0, 0)) / 864e5);
    const day = {
      tmax: Math.max(...at), tmin: Math.min(...at),
      rhmax: Math.max(...rh), rhmin: Math.min(...rh),
      u2: pts.reduce((s, p) => s + p.wind, 0) / pts.length,
      rs: pts.reduce((s, p) => s + p.sun * STEP / 1000, 0) / 1e6,     // Σ W/m² × seconds → MJ/m²
      rain: tips * MM_PER_TIP, tips,
      sm: last.sm, st: last.st, ph: last.ph,
      lat: SITE.lat, z: SITE.z, doy
    };
    return { pts, day, now: last };
  }

  return { log, SITE, MM_PER_TIP };
})();
