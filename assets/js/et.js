/* TerraFarm — FAO-56 Penman–Monteith reference evapotranspiration and irrigation decision.
 *
 * Reference: Allen, Pereira, Raes & Smith (1998). Crop evapotranspiration — Guidelines for computing
 * crop water requirements. FAO Irrigation and Drainage Paper 56. Equation numbers refer to that paper.
 * Checked against FAO-56 Example 18 (Brussels, 6 July) in test/validate-et.js.
 *
 * Daily inputs and the instrument each comes from:
 *   tmax, tmin  °C      SHT31 (24-hour max / min)
 *   rhmax, rhmin %      SHT31 (24-hour max / min)
 *   u2          m/s     DIY cup anemometer at 2 m (24-hour mean)
 *   rs          MJ/m²/day  DIY pyranometer (sum of W/m² over the day)
 *   lat, z, doy         site latitude (°), elevation (m), day of year — fixed / from the DS3231 clock
 */
window.TF = window.TF || {};

TF.et = (() => {
  const RAD = Math.PI / 180;
  const svp = T => 0.6108 * Math.exp((17.27 * T) / (T + 237.3));             // eq. 11, kPa

  function et0({ tmax, tmin, rhmax, rhmin, u2, rs, lat, z, doy }) {
    const tmean = (tmax + tmin) / 2;                                          // eq. 9
    const P = 101.3 * Math.pow((293 - 0.0065 * z) / 293, 5.26);               // eq. 7, kPa
    const gamma = 0.000665 * P;                                               // eq. 8
    const delta = (4098 * svp(tmean)) / Math.pow(tmean + 237.3, 2);           // eq. 13
    const es = (svp(tmax) + svp(tmin)) / 2;                                   // eq. 12
    const ea = (svp(tmin) * rhmax / 100 + svp(tmax) * rhmin / 100) / 2;       // eq. 17
    // Extraterrestrial radiation, eq. 21–25
    const phi = lat * RAD;
    const dr = 1 + 0.033 * Math.cos((2 * Math.PI / 365) * doy);
    const dec = 0.409 * Math.sin((2 * Math.PI / 365) * doy - 1.39);
    const ws = Math.acos(Math.max(-1, Math.min(1, -Math.tan(phi) * Math.tan(dec))));
    const Ra = (24 * 60 / Math.PI) * 0.0820 * dr *
      (ws * Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.sin(ws));
    const Rso = (0.75 + 2e-5 * z) * Ra;                                       // eq. 37
    const Rns = (1 - 0.23) * rs;                                              // eq. 38, albedo 0.23
    const ratio = Math.min(1, rs / Rso);
    const Rnl = 4.903e-9 * ((Math.pow(tmax + 273.16, 4) + Math.pow(tmin + 273.16, 4)) / 2) *
      (0.34 - 0.14 * Math.sqrt(ea)) * (1.35 * ratio - 0.35);                  // eq. 39
    const Rn = Rns - Rnl;                                                     // eq. 40
    const G = 0;                                                              // eq. 42, daily step
    const radTerm = (0.408 * delta * (Rn - G)) / (delta + gamma * (1 + 0.34 * u2));
    const aeroTerm = (gamma * (900 / (tmean + 273)) * u2 * (es - ea)) / (delta + gamma * (1 + 0.34 * u2));
    const et0 = Math.max(0, radTerm + aeroTerm);                              // eq. 6
    return { et0, tmean, P, gamma, delta, es, ea, vpd: es - ea, Ra, Rso, Rns, Rnl, Rn, G, radTerm, aeroTerm };
  }

  /* Crops (FAO-56 Tables 12 & 22, stage lengths shortened to typical Philippine varieties). */
  const CROPS = {
    corn:        { name: { en: 'Corn', fil: 'Mais', ceb: 'Mais' },             kc: [0.30, 1.20, 0.60], len: [20, 30, 40, 20], zr: [0.30, 1.00], p: 0.55 },
    eggplant:    { name: { en: 'Eggplant', fil: 'Talong', ceb: 'Talong' },      kc: [0.60, 1.05, 0.90], len: [30, 40, 40, 20], zr: [0.25, 0.80], p: 0.45 },
    tomato:      { name: { en: 'Tomato', fil: 'Kamatis', ceb: 'Kamatis' },      kc: [0.60, 1.15, 0.80], len: [30, 40, 40, 25], zr: [0.25, 0.80], p: 0.40 },
    sweetpotato: { name: { en: 'Sweet potato', fil: 'Kamote', ceb: 'Kamote' },  kc: [0.50, 1.15, 0.65], len: [20, 30, 50, 20], zr: [0.30, 1.00], p: 0.65 },
    peanut:      { name: { en: 'Peanut', fil: 'Mani', ceb: 'Mani' },            kc: [0.40, 1.15, 0.60], len: [20, 30, 30, 20], zr: [0.30, 0.60], p: 0.50 },
    mungbean:    { name: { en: 'Mungbean', fil: 'Munggo', ceb: 'Monggos' },     kc: [0.40, 1.05, 0.60], len: [15, 20, 25, 15], zr: [0.30, 0.70], p: 0.45 }
  };
  /* Soils: volumetric water content at field capacity and wilting point (FAO-56 Table 19). */
  const SOILS = {
    clay:  { name: { en: 'Clay (sticky)', fil: 'Luwad (malagkit)', ceb: 'Kolonon (pilit)' }, fc: 0.40, wp: 0.23 },
    loam:  { name: { en: 'Loam (medium)', fil: 'Banlik (katamtaman)', ceb: 'Loam (tunga-tunga)' }, fc: 0.30, wp: 0.16 },
    sandy: { name: { en: 'Sandy', fil: 'Mabuhangin', ceb: 'Balason' }, fc: 0.17, wp: 0.10 }
  };
  /* Application efficiency (FAO Irrigation & Drainage Paper 24, typical values). */
  const METHODS = {
    drip:      { name: { en: 'Drip', fil: 'Drip (patak)', ceb: 'Drip (tulo-tulo)' }, eff: 0.90 },
    sprinkler: { name: { en: 'Sprinkler', fil: 'Sprinkler', ceb: 'Sprinkler' }, eff: 0.75 },
    furrow:    { name: { en: 'Furrow / hose', fil: 'Tudling / hose', ceb: 'Kanal / hose' }, eff: 0.60 }
  };

  /* Crop stage, Kc (FAO-56 Fig. 34 piecewise curve) and growing root depth for a given day after planting. */
  function cropStage(crop, dap) {
    const [li, ld, lm, ll] = crop.len, [ki, km, ke] = crop.kc;
    let stage, kc;
    if (dap <= li) { stage = 0; kc = ki; }
    else if (dap <= li + ld) { stage = 1; kc = ki + (km - ki) * (dap - li) / ld; }
    else if (dap <= li + ld + lm) { stage = 2; kc = km; }
    else if (dap <= li + ld + lm + ll) { stage = 3; kc = km + (ke - km) * (dap - li - ld - lm) / ll; }
    else { stage = 4; kc = ke; }
    const grow = Math.min(1, Math.max(0, dap / (li + ld)));
    const zr = crop.zr[0] + (crop.zr[1] - crop.zr[0]) * grow;
    return { stage, kc, zr, season: li + ld + lm + ll };
  }

  /* Effective rain: showers of 5 mm or less mostly wet the leaves and evaporate, so they are not
     counted; of larger rain, 80 % is counted (20 % lost to runoff / deep drainage).
     This is a simple, adjustable assumption — tune it with field observations. */
  const effectiveRain = p => (p <= 5 ? 0 : 0.8 * p);

  /* The full decision, from the day's sensor values to a watering answer. */
  function decide(r, cfg) {
    const crop = CROPS[cfg.crop], soil = SOILS[cfg.soil], method = METHODS[cfg.method];
    const pm = et0(r);
    const cs = cropStage(crop, cfg.dap);
    const etc = cs.kc * pm.et0;                                       // eq. 56
    const pe = effectiveRain(r.rain);
    const net = Math.max(0, etc - pe);
    const taw = 1000 * (soil.fc - soil.wp) * cs.zr;                   // eq. 82
    const raw = crop.p * taw;                                         // eq. 83
    const theta = r.sm / 100;
    const dr = Math.max(0, 1000 * (soil.fc - theta) * cs.zr);         // root-zone depletion from the soil sensor
    const depletedPct = taw ? Math.min(100, (dr / taw) * 100) : 0;
    let action, days = null, netDepth = 0;
    if (theta >= soil.fc + 0.03) action = 'toowet';
    else if (dr >= raw) { action = 'water'; netDepth = dr; }
    else { action = 'wait'; days = etc > 0.1 ? Math.floor((raw - dr) / etc) : 99; netDepth = raw; }
    const gross = netDepth / method.eff;                              // mm to apply
    const litres = gross * cfg.ha * 10000;                            // 1 mm over 1 m² = 1 L
    const hours = cfg.pump > 0 ? litres / cfg.pump / 3600 : 0;
    return { pm, cs, etc, pe, net, taw, raw, dr, depletedPct, action, days, netDepth, gross, litres, hours, crop, soil, method };
  }

  return { et0, decide, cropStage, effectiveRain, CROPS, SOILS, METHODS };
})();
