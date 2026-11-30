/* TerraFarm — satellite greenness (NDVI) tracking.
 *
 * This is the one module that uses REAL data. It needs no API key.
 *   Imagery: ESA Copernicus Sentinel-2 Level-2A (10 m pixels, a new pass every ~5 days)
 *   Served by: Microsoft Planetary Computer (STAC search + TiTiler statistics/tiles)
 *
 * NDVI = (NIR - Red) / (NIR + Red) = (B08 - B04) / (B08 + B04)
 * Since processing baseline 04.00 (Jan 2022) Sentinel-2 L2A digital numbers carry a +1000
 * offset (BOA_ADD_OFFSET). Both bands are corrected:
 *   ((B08-1000) - (B04-1000)) / ((B08-1000) + (B04-1000)) = (B08-B04) / (B08+B04-2000)
 * Skipping this correction makes every field look far less green than it really is.
 *
 * Clouds: for each pass we also read the Scene Classification Layer (SCL) over the farm and
 * skip the pass if more than 30% of the farm is cloud, cloud shadow, or no-data.
 */
window.TF = window.TF || {};

TF.sat = (() => {
  const STAC = 'https://planetarycomputer.microsoft.com/api/stac/v1/search';
  const DATA = 'https://planetarycomputer.microsoft.com/api/data/v1';
  const COLL = 'sentinel-2-l2a';
  const NDVI_EXPR = '(B08-B04)/(B08+B04-2000)';
  const BAD_SCL = new Set([0, 1, 3, 8, 9, 10, 11]); // no data, saturated, shadow, clouds, cirrus, snow
  const MONTHS_BACK = 6;
  const MAX_PASSES = 26;

  /* Square plot of `ha` hectares centred on the point, as a GeoJSON Feature. */
  function plot(lat, lon, ha) {
    const half = Math.sqrt(ha * 10000) / 2;
    const dLat = half / 111320, dLon = half / (111320 * Math.cos(lat * Math.PI / 180));
    const ring = [[lon - dLon, lat - dLat], [lon + dLon, lat - dLat], [lon + dLon, lat + dLat],
                  [lon - dLon, lat + dLat], [lon - dLon, lat - dLat]];
    return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
  }

  async function postJSON(url, body, signal) {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' },
                                 body: JSON.stringify(body), signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  /* Find Sentinel-2 passes over the point, newest first, one per day (the least cloudy tile). */
  async function findPasses(lat, lon, signal) {
    const end = new Date(), start = new Date();
    start.setMonth(start.getMonth() - MONTHS_BACK);
    const res = await postJSON(STAC, {
      collections: [COLL],
      intersects: { type: 'Point', coordinates: [lon, lat] },
      datetime: start.toISOString() + '/' + end.toISOString(),
      query: { 'eo:cloud_cover': { lt: 80 } },
      sortby: [{ field: 'datetime', direction: 'desc' }],
      limit: 150,
      fields: { include: ['id', 'properties.datetime', 'properties.eo:cloud_cover'],
                exclude: ['assets', 'links', 'geometry', 'bbox'] }
    }, signal);
    // Keep the least cloudy pass in each 8-day window so the history spans all 6 months
    // (Sentinel-2 passes the Philippines every ~2-5 days; most of those are cloudy).
    const bins = new Map();
    for (const f of res.features || []) {
      const day = f.properties.datetime.slice(0, 10);
      const cc = f.properties['eo:cloud_cover'];
      const bin = Math.floor((end - new Date(day)) / (8 * 864e5));
      if (!bins.has(bin) || cc < bins.get(bin).cloud) bins.set(bin, { id: f.id, date: day, cloud: cc });
    }
    // Always include the newest pass so "latest" really is the latest clear view.
    const newest = (res.features || [])[0];
    const picks = [...bins.values()];
    if (newest && !picks.some(p => p.id === newest.id)) picks.push({ id: newest.id, date: newest.properties.datetime.slice(0, 10), cloud: newest.properties['eo:cloud_cover'] });
    return picks.sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_PASSES);
  }

  const statsURL = (id, extra) =>
    `${DATA}/item/statistics?collection=${COLL}&item=${encodeURIComponent(id)}&max_size=128&${extra}`;

  /* Farm-average NDVI for one pass, or null if the farm was cloudy. */
  async function measure(pass, feature, signal) {
    const [scl, nd] = await Promise.all([
      postJSON(statsURL(pass.id, 'assets=SCL&categorical=true'), feature, signal),
      postJSON(statsURL(pass.id, 'asset_as_band=true&expression=' + encodeURIComponent(NDVI_EXPR)), feature, signal)
    ]);
    const h = Object.values(scl.properties.statistics)[0].histogram; // [[counts],[classes]]
    let bad = 0, total = 0;
    h[1].forEach((cls, i) => { total += h[0][i]; if (BAD_SCL.has(Math.round(cls))) bad += h[0][i]; });
    const cloudy = total ? bad / total : 1;
    if (cloudy > 0.3) return { ...pass, cloudy, ndvi: null };
    const s = Object.values(nd.properties.statistics)[0];
    return { ...pass, cloudy, ndvi: s.median, mean: s.mean, min: s.percentile_2, max: s.percentile_98, px: s.count };
  }

  /* Run tasks with limited parallelism so we stay polite to the free service. */
  async function pool(items, n, fn) {
    const out = new Array(items.length); let i = 0;
    await Promise.all(Array.from({ length: n }, async () => {
      while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; if (e.name === 'AbortError') throw e; } }
    }));
    return out;
  }

  /* Main entry: returns { series (oldest→newest, clear passes only), latest, passes, checked }. */
  async function track(lat, lon, ha, onProgress, signal) {
    const key = `tf_sat_${lat.toFixed(4)}_${lon.toFixed(4)}_${ha}`;
    try {
      const c = JSON.parse(localStorage.getItem(key));
      if (c && Date.now() - c.at < 6 * 3600e3) return c.data;
    } catch (e) { /* storage unavailable */ }

    const feature = plot(lat, lon, ha);
    onProgress && onProgress(0, 1);
    const passes = await findPasses(lat, lon, signal);
    if (!passes.length) throw new Error('NO_PASSES');
    let done = 0;
    const results = await pool(passes, 4, async p => {
      const r = await measure(p, feature, signal);
      onProgress && onProgress(++done, passes.length);
      return r;
    });
    const clear = results.filter(r => r && r.ndvi != null);
    if (!clear.length) throw new Error('ALL_CLOUDY');
    const data = {
      series: clear.slice().reverse(),
      latest: clear[0],
      newestPass: passes[0],
      checked: passes.length,
      cloudySkipped: results.filter(r => r && r.ndvi == null).length
    };
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch (e) { /* ignore */ }
    return data;
  }

  /* Map tile templates for Leaflet. */
  const ndviTiles = id => `${DATA}/item/tiles/WebMercatorQuad/{z}/{x}/{y}@1x?collection=${COLL}` +
    `&item=${encodeURIComponent(id)}&expression=${encodeURIComponent(NDVI_EXPR)}&asset_as_band=true` +
    `&rescale=0,0.9&colormap_name=rdylgn&format=png`;
  const colorTiles = id => `${DATA}/item/tiles/WebMercatorQuad/{z}/{x}/{y}@1x?collection=${COLL}` +
    `&item=${encodeURIComponent(id)}&assets=visual&asset_bidx=visual|1,2,3&format=png`;

  /* Plain-language reading of an NDVI value. Returns a level key used for text and colour. */
  function classify(v) {
    if (v == null) return 'none';
    if (v < 0.05) return 'water';
    if (v < 0.2) return 'bare';
    if (v < 0.4) return 'sparse';
    if (v < 0.6) return 'good';
    return 'lush';
  }

  /* Change over roughly the last month, using the closest clear pass 20–45 days earlier. */
  function trend(series) {
    if (series.length < 2) return null;
    const last = series[series.length - 1], t = new Date(last.date);
    const prev = [...series].reverse().find(p => {
      const d = (t - new Date(p.date)) / 864e5; return d >= 20 && d <= 45;
    }) || series[series.length - 2];
    return { delta: last.ndvi - prev.ndvi, from: prev, to: last };
  }

  return { track, plot, ndviTiles, colorTiles, classify, trend };
})();
