/* TerraFarm — hazard estimate for any spot in the Consolacion–Danao area (REAL data).
 *
 * Data (free, no key, via Microsoft Planetary Computer):
 *   - Copernicus DEM GLO-30: elevation, 30 m. The area straddles 124°E, so two 1° tiles are used.
 *   - ESA WorldCover 2021: land cover, 10 m (50 = built-up, 40 = cropland, 10 = trees, 80 = water,
 *     90 = wetland, 95 = mangrove).
 *
 * The scores are a simple, transparent INDEX for the research prototype — not an official hazard map.
 * Compare with MGB geohazard maps / Project NOAH and PAGASA before using them for decisions.
 *   Flood   — low elevation, flat ground, close to sea/river
 *   Drought — upland elevation and steep slopes (rain runs off, far from rivers), rainfed land
 *   Heat    — share of built-up land within ~1 km (urban heat), lowland vs upland
 */
window.TF = window.TF || {};

TF.hz = (() => {
  const DATA = 'https://planetarycomputer.microsoft.com/api/data/v1';
  // Consolacion (south) to Danao City (north), coast to the central Cebu uplands.
  // Sea pixels are exactly 0 m in the DEM, so 0 is left transparent on the flood layer.
  const BOUNDS = [[10.35, 123.84], [10.60, 124.07]];
  const DEM = {
    E123: { item: 'Copernicus_DSM_COG_10_N10_00_E123_00_DEM', west: 123, east: 124 },
    E124: { item: 'Copernicus_DSM_COG_10_N10_00_E124_00_DEM', west: 124, east: 125 }
  };
  const WC_ITEM = 'ESA_WorldCover_10m_2021_v200_N09E123';

  const inArea = (lat, lon) => lat >= BOUNDS[0][0] && lat <= BOUNDS[1][0] && lon >= BOUNDS[0][1] && lon <= BOUNDS[1][1];
  const demFor = lon => (lon < 124 ? DEM.E123 : DEM.E124);

  const box = (lat, lon, d) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon',
    coordinates: [[[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d], [lon - d, lat - d]]] } });

  async function post(url, body) {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return Object.values((await r.json()).properties.statistics)[0];
  }
  async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }

  const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
  const level = s => (s < 25 ? 0 : s < 50 ? 1 : s < 75 ? 2 : 3);

  /* Scores for one spot. */
  async function assess(lat, lon) {
    const key = `tf_hz_${lat.toFixed(4)}_${lon.toFixed(4)}`;
    try { const c = JSON.parse(localStorage.getItem(key)); if (c) return c; } catch (e) { /* ignore */ }
    const dem = demFor(lon);
    const [pt, relief, lc] = await Promise.all([
      get(`${DATA}/item/point/${lon},${lat}?collection=cop-dem-glo-30&item=${dem.item}&assets=data`),
      post(`${DATA}/item/statistics?collection=cop-dem-glo-30&item=${dem.item}&assets=data&max_size=64`, box(lat, lon, 0.0015)),
      post(`${DATA}/item/statistics?collection=esa-worldcover&item=${WC_ITEM}&assets=map&categorical=true&max_size=256`, box(lat, lon, 0.0045))
    ]);
    const elev = pt.values[0];
    const rel = relief.max - relief.min;                    // height difference within ~300 m (slope)
    const counts = {}; let total = 0;
    lc.histogram[1].forEach((cls, i) => { counts[Math.round(cls)] = lc.histogram[0][i]; total += lc.histogram[0][i]; });
    const frac = c => (total ? (counts[c] || 0) / total : 0);
    const built = frac(50), crop = frac(40) + frac(30), water = frac(80) + frac(90) + frac(95);

    let flood = elev <= 5 ? 85 : elev <= 10 ? 65 : elev <= 20 ? 45 : elev <= 40 ? 25 : 10;
    if (water >= 0.05) flood += 10;
    if (rel < 8) flood += 5;
    if (rel > 60) flood -= 10;

    let drought = elev >= 300 ? 75 : elev >= 150 ? 65 : elev >= 80 ? 50 : elev >= 30 ? 35 : 25;
    if (rel > 60) drought += 10;
    if (water >= 0.05) drought -= 10;

    let heat = 15 + 75 * Math.min(1, built / 0.5);
    if (elev < 50) heat += 5;
    if (elev >= 300) heat -= 10;

    const out = {
      elev, rel, built, crop, water,
      flood: { s: clamp(flood), lvl: level(clamp(flood)) },
      drought: { s: clamp(drought), lvl: level(clamp(drought)) },
      heat: { s: clamp(heat), lvl: level(clamp(heat)) }
    };
    try { localStorage.setItem(key, JSON.stringify(out)); } catch (e) { /* ignore */ }
    return out;
  }

  /* Map overlay tiles (coloured where the hazard applies, transparent elsewhere). */
  const cm = v => encodeURIComponent(JSON.stringify(v));
  const FLOOD_CM = cm([[[0.01, 5], [8, 69, 148, 190]], [[5, 10], [33, 113, 181, 160]], [[10, 20], [107, 174, 214, 120]], [[20, 9000], [0, 0, 0, 0]]]);
  const DROUGHT_CM = cm([[[-100, 80], [0, 0, 0, 0]], [[80, 150], [214, 170, 110, 110]], [[150, 300], [181, 128, 70, 140]], [[300, 9000], [138, 90, 59, 170]]]);
  const HEAT_CM = cm({ 50: [216, 106, 28, 190] });
  const demTiles = (d, colormap) => `${DATA}/item/tiles/WebMercatorQuad/{z}/{x}/{y}@1x?collection=cop-dem-glo-30&item=${d.item}&assets=data&colormap=${colormap}&format=png`;
  function layers(kind) {
    if (kind === 'heat') return [{ url: `${DATA}/item/tiles/WebMercatorQuad/{z}/{x}/{y}@1x?collection=esa-worldcover&item=${WC_ITEM}&assets=map&colormap=${HEAT_CM}&format=png`, bounds: BOUNDS }];
    const colormap = kind === 'flood' ? FLOOD_CM : DROUGHT_CM;
    return [DEM.E123, DEM.E124].map(d => ({ url: demTiles(d, colormap),
      bounds: [[BOUNDS[0][0], Math.max(BOUNDS[0][1], d.west)], [BOUNDS[1][0], Math.min(BOUNDS[1][1], d.east)]] }));
  }

  return { BOUNDS, inArea, assess, layers, level };
})();
