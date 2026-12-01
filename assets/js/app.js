/* ATIMANI — app shell and screens.
 *
 * REAL (works live):  GPS location + Sentinel-2 satellite greenness of the farm (screen "Farm").
 * SAMPLE (for show):  weather, irrigation advice, IoT sensor readings, warnings, SMS. These use
 *                     fixed example numbers and are marked "Sample" on screen.
 *
 * Languages: every on-screen text goes through T(english, filipino, bisaya).
 */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- state ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('tf_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tf_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  // Default farm: open field in Brgy. Tilhaong, Consolacion, Cebu (move it with GPS or by tapping the map).
  const DEFAULT_FARM = { lat: 10.3960, lon: 123.9650, ha: 0.5, src: 'default' };
  const LANGS = ['fil', 'en', 'ceb'];
  const S = {
    lang: LANGS.includes(store.get('lang')) ? store.get('lang') : 'ceb',
    view: 'home',
    farm: store.get('farm', DEFAULT_FARM),
    sat: null, satErr: null, satBusy: false, satProg: 0,
    layer: 'photo',
    reports: store.get('reports', []),
    dmg: null, hazard: null
  };
  /* T(english, filipino, bisaya) */
  const T = (en, fil, ceb) => (S.lang === 'fil' ? fil : S.lang === 'ceb' ? ceb : en);
  const pick = o => o[S.lang] || o.en; // for objects with {en, fil, ceb}

  /* ---------- icons (simple strokes, 24×24) ---------- */
  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    sat: '<path d="M4 20c6 0 10-4 10-10"/><path d="M8 20c3.5 0 6-2.5 6-6"/><rect x="13" y="3" width="8" height="5" rx="1" transform="rotate(45 17 5.5)"/><circle cx="4" cy="20" r="1.2"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19c3-4 6-7 10-9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/>',
    rain: '<path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
    storm: '<path d="M7 13h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 13z"/><path d="M12 14l-2 4h4l-2 4"/>',
    therm: '<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
    pin: '<path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    gps: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    wave: '<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M12 3v7M9 7l3 3 3-3"/>',
    crack: '<path d="M3 20h18"/><path d="M12 20l-2-4 3-3-2-4 2-3"/><circle cx="18" cy="6" r="3"/>',
    hum: '<path d="M8 4s4 4.5 4 7.5a4 4 0 0 1-8 0C4 8.5 8 4 8 4z"/><path d="M17 10s3 3.4 3 5.6a3 3 0 0 1-6 0c0-2.2 3-5.6 3-5.6z"/>',
    ph: '<path d="M9 3h6M10 3v6l-5 10a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
    ruler: '<path d="M4 20L20 4"/><path d="M7 17l2 2M10 14l2 2M13 11l2 2M16 8l2 2"/>',
    gauge: '<path d="M6 4h12v16H6z"/><path d="M6 12h12"/><path d="M9 8h6M9 16h6"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    send: '<path d="M3 11l18-8-8 18-2-8z"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6 7-2.5 0-4-1.2-5.2-3L3.6 14.5a1.6 1.6 0 0 1 2.6-1.8L8 15"/>',
    wind: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2"/><path d="M6 10h8v4H6z"/>'
  };
  const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
  const iconSized = (n, px, style = '') => icon(n).replace('<svg', `<svg width="${px}" height="${px}" style="${style}"`);

  /* ---------- dates ---------- */
  const DAYS = {
    en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    fil: ['Lin', 'Lun', 'Mar', 'Miy', 'Huw', 'Biy', 'Sab'],
    ceb: ['Dom', 'Lun', 'Mar', 'Miy', 'Huw', 'Biy', 'Sab']
  };
  const MONTHS = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    fil: ['Ene', 'Peb', 'Mar', 'Abr', 'May', 'Hun', 'Hul', 'Ago', 'Set', 'Okt', 'Nob', 'Dis'],
    ceb: ['Ene', 'Peb', 'Mar', 'Abr', 'May', 'Hun', 'Hul', 'Ago', 'Sep', 'Okt', 'Nob', 'Dis']
  };
  const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
  const dayName = d => pick(DAYS)[d.getDay()];
  const asDate = d => (typeof d === 'string' ? new Date(d + 'T00:00:00') : d);
  const fmtDate = d => { d = asDate(d); return `${d.getDate()} ${pick(MONTHS)[d.getMonth()]}`; };
  const fmtLong = d => { d = asDate(d); return `${d.getDate()} ${pick(MONTHS)[d.getMonth()]} ${d.getFullYear()}`; };
  const daysAgo = iso => { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.max(0, Math.round((t - asDate(iso)) / 864e5)); };

  /* ---------- colours ---------- */
  const C = { ok: 'var(--ok)', watch: 'var(--watch)', warn: 'var(--warn)', danger: 'var(--danger)', sky: 'var(--sky)', soil: 'var(--soil)' };

  /* ---------- greenness wording ---------- */
  const GREEN = {
    water: { c: C.sky,
      name: { en: 'Water or flooded', fil: 'Tubig o binaha', ceb: 'Tubig o binaha' },
      tip: { en: 'The farm looks wet or flooded. If this is not a rice paddy, check the drainage.',
             fil: 'Mukhang basa o binaha ang bukid. Kung hindi ito palayan, suriin ang kanal.',
             ceb: 'Ang uma murag naay tubig o binaha. Kung dili kini palayan, susiha ang kanal.' } },
    bare: { c: C.soil,
      name: { en: 'Bare soil / no crop', fil: 'Walang tanim / hubad na lupa', ceb: 'Hawan / walay tanom' },
      tip: { en: 'Almost no plants are visible. This is normal after harvest or while preparing the land.',
             fil: 'Halos walang halamang makita. Normal ito pagkatapos ng ani o habang inihahanda ang lupa.',
             ceb: 'Halos walay tanom nga makita. Normal kini human sa ani o sa pag-andam sa yuta.' } },
    sparse: { c: C.watch,
      name: { en: 'Thin — young or stressed', fil: 'Manipis — bata pa o stressed', ceb: 'Nipis — bata pa o na-stress' },
      tip: { en: 'Few leaves yet. If the crop is no longer young, it may lack water or fertilizer.',
             fil: 'Kaunti pa ang dahon. Kung hindi na bata ang tanim, baka kulang sa tubig o abono.',
             ceb: 'Gamay pa ang dahon. Kung dili na bata ang tanom, basin kulang sa tubig o abono.' } },
    good: { c: '#5f9e3a',
      name: { en: 'Good greenness', fil: 'Maayos ang luntian', ceb: 'Maayo ang kalunhaw' },
      tip: { en: 'The crop is growing well. Keep up normal care.',
             fil: 'Maayos ang paglaki ng tanim. Ituloy ang karaniwang pag-aalaga.',
             ceb: 'Maayo ang pagtubo sa tanom. Padayon sa normal nga pag-atiman.' } },
    lush: { c: C.ok,
      name: { en: 'Very green and healthy', fil: 'Luntian at malusog', ceb: 'Lunhaw ug himsog kaayo' },
      tip: { en: 'Dense, green leaves — the crop is very healthy.',
             fil: 'Makapal at luntian ang dahon — napakalusog ng tanim.',
             ceb: 'Baga ug lunhaw ang tanom — himsog kaayo.' } }
  };

  /* ---------- sample (for-show) data ---------- */
  const SAMPLE = { weather: { t: 31, feels: 37, rain: 40, sky: 'cloud' } };

  /* ---------- weather station + Penman–Monteith (assets/js/station.js, assets/js/et.js) ---------- */
  const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  S.irr = Object.assign({ crop: 'corn', plant: isoDay(addDays(-45)), soil: 'loam', method: 'sprinkler', pump: 5 }, store.get('irr', {}));
  S.src = store.get('src', 'station');   // 'station' (simulated device) or 'manual' (typed readings)
  S.manual = store.get('manual', null);
  S.showSteps = store.get('showSteps', false);
  S.showSettings = false;
  S.hz = null; S.hzBusy = false; S.hzErr = false;

  /* The 24-hour values the formula uses: from the station, or typed in by the user. */
  function dayValues() {
    const st = TF.station.log();
    if (S.src === 'manual' && S.manual) return { ...st.day, ...S.manual, tips: null };
    return st.day;
  }
  /* Everything from sensor values to the watering decision. */
  function plan() {
    const d = dayValues();
    const dap = Math.max(0, Math.round((Date.now() - asDate(S.irr.plant)) / 864e5));
    return { d, dap, r: TF.et.decide(d, { ...S.irr, dap, ha: S.farm.ha }) };
  }
  const STAGES = [
    { en: 'Initial stage', fil: 'Simula', ceb: 'Sinugdanan' },
    { en: 'Growing stage', fil: 'Paglaki', ceb: 'Pagtubo' },
    { en: 'Mid-season (full growth)', fil: 'Kalagitnaan (buong laki)', ceb: 'Tunga (hingpit nga tubo)' },
    { en: 'Late season (ripening)', fil: 'Huling yugto (paghinog)', ceb: 'Katapusan (paghinog)' },
    { en: 'Past harvest time', fil: 'Lampas na sa anihan', ceb: 'Lapas na sa anihan' }
  ];

  function alerts() {
    const d2 = addDays(2), d5 = addDays(5);
    const a = [
      { c: C.warn, ico: 'storm', lvl: T('Orange — Prepare', 'Orange — Maghanda', 'Kahel — Pag-andam'),
        title: T(`Heavy rain on ${dayName(d2)} (${fmtDate(d2)})`, `Malakas na ulan sa ${dayName(d2)} (${fmtDate(d2)})`, `Kusog nga ulan sa ${dayName(d2)} (${fmtDate(d2)})`),
        msg: T('60–90 mm of rain expected from Consolacion to Danao.',
               'Inaasahan ang 60–90 mm na ulan mula Consolacion hanggang Danao.',
               'Gilauman nga 60–90 mm nga ulan gikan sa Consolacion hangtod Danao.'),
        todo: [T('Clear canals and drainage paths', 'Linisin ang kanal at daluyan ng tubig', 'Limpyohi ang kanal ug agianan sa tubig'),
               T('Hold fertilizer — rain will wash it away', 'Huwag munang mag-abono — maaanod lang', 'Ayaw una pag-abono — maanod ra'),
               T('Harvest crops that are already ripe', 'Anihin na ang hinog na tanim', 'Aniha na ang hinog nga tanom')] },
      { c: C.watch, ico: 'therm', lvl: T('Yellow — Watch', 'Dilaw — Magbantay', 'Dalag — Pagbantay'),
        title: T(`Extreme heat on ${dayName(d5)}`, `Matinding init sa ${dayName(d5)}`, `Grabeng kainit sa ${dayName(d5)}`),
        msg: T('Heat index up to 41°C (PAGASA "Extreme Caution").',
               'Heat index hanggang 41°C ("Extreme Caution" ng PAGASA).',
               'Heat index hangtod 41°C ("Extreme Caution" sa PAGASA).'),
        todo: [T('Work early morning or late afternoon', 'Magtrabaho nang maaga o sa hapon na', 'Pagtrabaho sayo sa buntag o hapon na'),
               T('Water crops in the late afternoon', 'Diligan ang tanim sa hapon', 'Bisbisi ang tanom sa hapon'),
               T('Drink plenty of water', 'Uminom ng maraming tubig', 'Pag-inom ug daghang tubig')] }
    ];
    // Real alert from the satellite trend, if the farm's greenness has dropped.
    const tr = S.sat && TF.sat.trend(S.sat.series);
    if (tr && tr.delta <= -0.1) {
      const range = `${tr.from.ndvi.toFixed(2)} → ${tr.to.ndvi.toFixed(2)} (${fmtDate(tr.from.date)} → ${fmtDate(tr.to.date)})`;
      a.unshift({ c: C.danger, ico: 'leaf', lvl: T('From satellite', 'Mula sa satellite', 'Gikan sa satellite'), real: true,
        title: T('Your farm is getting less green', 'Kumukupas ang luntian ng iyong bukid', 'Nikunhod ang kalunhaw sa imong uma'),
        msg: 'NDVI ' + range,
        todo: [T('If you just harvested, this is normal', 'Kung kaaani mo lang, normal ito', 'Kung bag-o lang nag-ani, normal kini'),
               T('If not, check for pests, disease, drought or flooding', 'Kung hindi, suriin kung may peste, sakit, tagtuyot o baha', 'Kung wala, susiha: peste, sakit, hulaw o baha')] });
    }
    return a;
  }

  /* ---------- small renderers ---------- */
  const tag = kind => kind === true
    ? `<span class="tag live">${T('Live data', 'Totoong datos', 'Tinuod nga datos')}</span>`
    : kind === 'sim' ? `<span class="tag sim">${T('Simulated sensors', 'Simulated na sensor', 'Simulated nga sensor')}</span>`
    : kind === 'manual' ? `<span class="tag sim">${T('Your readings', 'Iyong readings', 'Imong readings')}</span>`
    : `<span class="tag">${T('Sample', 'Halimbawa', 'Pananglitan')}</span>`;

  function spark(values, color) {
    const min = Math.min(...values), max = Math.max(...values), r = max - min || 1;
    const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${26 - ((v - min) / r) * 22}`).join(' ');
    return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }

  /* NDVI history chart with coloured bands so the meaning shows without reading numbers. */
  function ndviChart(series) {
    const W = 340, H = 170, l = 30, r = 8, t = 8, b = 24;
    const t0 = asDate(series[0].date).getTime(), t1 = asDate(series[series.length - 1].date).getTime();
    const x = d => l + (t1 === t0 ? (W - l - r) / 2 : ((asDate(d).getTime() - t0) / (t1 - t0)) * (W - l - r));
    const y = v => t + (1 - Math.max(0, Math.min(1, v))) * (H - t - b);
    const bands = [[0, .2, '#efe3d3'], [.2, .4, '#f6efcf'], [.4, .6, '#e6f1d6'], [.6, 1, '#d4ead2']];
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Greenness over the last 6 months', 'Luntian sa nakaraang 6 na buwan', 'Kalunhaw sa milabay nga 6 ka bulan')}">`;
    bands.forEach(([a, z, c]) => { s += `<rect x="${l}" y="${y(z)}" width="${W - l - r}" height="${y(a) - y(z)}" fill="${c}"/>`; });
    [0, .2, .4, .6, .8, 1].forEach(v => { s += `<text x="${l - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`; });
    const path = series.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.ndvi).toFixed(1)}`).join('');
    s += `<path d="${path}" fill="none" stroke="#1f4d29" stroke-width="2.5" stroke-linejoin="round"/>`;
    series.forEach((p, i) => {
      const last = i === series.length - 1;
      s += `<circle cx="${x(p.date)}" cy="${y(p.ndvi)}" r="${last ? 6 : 3.5}" fill="${last ? '#1f4d29' : '#fff'}" stroke="#1f4d29" stroke-width="2"><title>${fmtLong(p.date)}: ${p.ndvi.toFixed(2)}</title></circle>`;
    });
    const d = new Date(t0); d.setDate(1); d.setMonth(d.getMonth() + 1);
    while (d.getTime() <= t1) {
      s += `<text x="${x(d)}" y="${H - 6}" text-anchor="middle">${pick(MONTHS)[d.getMonth()]}</text>`;
      d.setMonth(d.getMonth() + 1);
    }
    return s + '</svg>';
  }

  /* ================= SCREENS ================= */

  /* ---------- watering answer in plain words ---------- */
  const hm = h => { const t = Math.round(h * 60), H = Math.floor(t / 60), M = t % 60;
    return H ? `${H} ${T('h', 'oras', 'ka oras')}${M ? ` ${M} min` : ''}` : `${M} min`; };
  const half = x => { const v = Math.round(x * 2) / 2, w = Math.floor(v); return (w ? w : '') + (v % 1 ? '½' : '') || '½'; };
  const buckets = L => L < 4 ? '' : T(`≈ ${half(L / 10)} bucket${L / 10 > 1.25 ? 's' : ''} (10 L)`, `≈ ${half(L / 10)} timba (10 L)`, `≈ ${half(L / 10)} ka balde (10 L)`);
  const perPlantUnit = crop => crop.sp >= 0.15;   // small-spaced crops (peanut, mungbean) are easier per m²

  function waterWords(p) {
    const r = p.r;
    const time = T('early morning, 6–9 AM', 'maagang umaga, 6–9 AM', 'sayo sa buntag, 6–9 AM');
    if (r.action === 'toowet') return { c: C.sky, ico: 'wave', short: T('Don’t water', 'Huwag magdilig', 'Ayaw bisbisi'),
      title: T('Don’t water — the soil is too wet', 'Huwag magdilig — sobrang basa ang lupa', 'Ayaw bisbisi — basa kaayo ang yuta'),
      when: T('Make sure water can drain out of the field.', 'Tiyaking nakakaagos palabas ang tubig sa bukid.', 'Siguroha nga makaagas ang tubig gikan sa uma.') };
    if (r.action === 'water') return { c: C.sky, ico: 'drop', short: T('Today', 'Ngayon', 'Karon'),
      title: T('Water today', 'Magdilig ngayon', 'Bisbisi karon'),
      when: T(`Best time: ${time}.`, `Pinakamainam: ${time}.`, `Labing maayo: ${time}.`) };
    const d = addDays(r.days), day = `${dayName(d)}, ${fmtDate(d)}`;
    const inN = r.days === 1 ? T('Tomorrow', 'Bukas', 'Ugma') : T(`In ${r.days} days`, `Sa loob ng ${r.days} araw`, `Sa ${r.days} ka adlaw`);
    return { c: C.ok, ico: 'drop', short: day,
      title: T(`Next watering: ${day}`, `Susunod na dilig: ${day}`, `Sunod nga bisbis: ${day}`),
      when: `${inN} · ${time}. ` + T('No need to water before then.', 'Hindi kailangang magdilig bago iyon.', 'Dili kinahanglan magbisbis una niana.') };
  }

  function viewHome() {
    const sat = S.sat, lv = sat ? TF.sat.classify(sat.latest.ndvi) : null, p = plan(), w = waterWords(p), r = p.r;
    const hour = new Date().getHours();
    const hello = hour < 12 ? T('Good morning', 'Magandang umaga', 'Maayong buntag')
                : hour < 18 ? T('Good afternoon', 'Magandang hapon', 'Maayong hapon')
                : T('Good evening', 'Magandang gabi', 'Maayong gabii');
    const top = alerts()[0];
    const amount = r.action === 'toowet' ? w.when
      : perPlantUnit(r.crop) ? T(`${r.perPlant.toFixed(1)} L per plant`, `${r.perPlant.toFixed(1)} L bawat halaman`, `${r.perPlant.toFixed(1)} L matag tanom`)
      : T(`${r.gross.toFixed(0)} L per square metre`, `${r.gross.toFixed(0)} L bawat metro kuwadrado`, `${r.gross.toFixed(0)} L matag metro kuwadrado`);
    const tile = (go, c, ico, label, big, sub, extra = '') => `
      <button class="hometile" style="--c:${c}" data-go="${go}" ${extra}>
        <span class="ico">${icon(ico)}</span>
        <span class="grow"><span class="lbl">${label}</span><strong>${big}</strong><span class="sub">${sub}</span></span>
        <span class="chev" aria-hidden="true">›</span>
      </button>`;
    return `
      <div><div class="title">${hello}!</div>
        <div class="subtitle">${dayName(new Date())}, ${fmtLong(new Date())}</div></div>
      ${tile('water', w.c, w.ico, T('Watering', 'Pagdidilig', 'Pagbisbis'),
        r.action === 'wait' ? w.short : w.title,
        r.action === 'wait' ? `${r.days === 1 ? T('Tomorrow', 'Bukas', 'Ugma') : T(`In ${r.days} days`, `Sa loob ng ${r.days} araw`, `Sa ${r.days} ka adlaw`)} · ${amount}` : amount)}
      ${tile('farm', sat ? GREEN[lv].c : 'var(--leaf)', 'leaf', T('Crop health (satellite)', 'Kalusugan ng tanim (satellite)', 'Kahimsog sa tanom (satellite)'),
        sat ? pick(GREEN[lv].name) : T('Check my farm', 'Suriin ang bukid', 'Susiha akong uma'),
        sat ? `${fmtDate(sat.latest.date)} · NDVI ${sat.latest.ndvi.toFixed(2)}` : T('Tap to see how green your crop is', 'Pindutin para makita ang luntian ng tanim', 'Pindota aron makita ang kalunhaw sa tanom'),
        sat ? '' : 'data-autorun="1"')}
      ${tile('alerts', top.c, top.ico, T('Warnings', 'Babala', 'Pasidaan') + ` (${alerts().length})`, top.title, top.lvl)}
      <button class="btn soil block" data-go="alerts" data-scroll="report">${icon('cam')} ${T('Report crop damage', 'Mag-ulat ng pinsala sa tanim', 'I-report ang kadaot sa tanom')}</button>`;
  }

  function viewFarm() {
    const sat = S.sat, f = S.farm;
    let result = '';
    if (S.satBusy) {
      result = `<div class="card"><h2>${T('Reading satellite...', 'Kinukuha ang satellite...', 'Nagkuha sa satellite...')}</h2>
        <p class="muted" style="margin:8px 0 0">${T('Checking Sentinel-2 images from the last 6 months.',
          'Sinusuri ang mga larawan ng Sentinel-2 sa nakaraang 6 na buwan.',
          'Gisusi ang mga litrato sa Sentinel-2 sa milabay nga 6 ka bulan.')}</p>
        <div class="progress"><i style="width:${Math.round(S.satProg * 100)}%"></i></div></div>`;
    } else if (S.satErr) {
      result = `<div class="card stripe" style="--c:var(--warn)"><h2>${T('Could not load', 'Hindi makuha', 'Wala makuha')}</h2>
        <p style="margin:8px 0 12px">${S.satErr}</p><button class="btn block" data-act="run">${T('Try again', 'Subukan muli', 'Sulayi pag-usab')}</button></div>`;
    } else if (sat) {
      const lv = TF.sat.classify(sat.latest.ndvi), g = GREEN[lv], tr = TF.sat.trend(sat.series);
      const pos = Math.max(0, Math.min(1, sat.latest.ndvi)) * 100;
      const since = tr ? fmtDate(tr.from.date) : '';
      const trTxt = !tr ? '' : Math.abs(tr.delta) < 0.05
        ? T('About the same as last month', 'Halos pareho noong nakaraang buwan', 'Pareho ra sa miaging bulan')
        : tr.delta > 0
          ? T(`Greener (+${tr.delta.toFixed(2)}) since ${since}`, `Mas luntian (+${tr.delta.toFixed(2)}) mula ${since}`, `Milunhaw (+${tr.delta.toFixed(2)}) sukad ${since}`)
          : T(`Less green (${tr.delta.toFixed(2)}) since ${since}`, `Kumupas ang luntian (${tr.delta.toFixed(2)}) mula ${since}`, `Nikunhod (${tr.delta.toFixed(2)}) sukad ${since}`);
      const age = daysAgo(sat.latest.date);
      const ageTxt = age === 0 ? T('today', 'ngayong araw', 'karong adlawa')
        : T(`${age} day${age === 1 ? '' : 's'} ago`, `${age} araw na ang nakalipas`, `${age} ka adlaw ang milabay`);
      result = `
        <div class="card stripe" style="--c:${g.c}">
          ${tag(true)}
          <h2>${T('Crop condition', 'Kalagayan ng tanim', 'Kahimtang sa tanom')}</h2>
          <div class="answer" style="margin-top:10px;--c:${g.c}">
            <div class="big-ico">${icon('leaf')}</div>
            <div><strong>${pick(g.name)}</strong><p>${pick(g.tip)}</p></div>
          </div>
          <div class="meter"><i style="left:${pos}%"></i></div>
          <div class="meter-labels"><span></span><span>${T('Bare', 'Hubad', 'Hawan')}</span><span>${T('Thin', 'Manipis', 'Nipis')}</span><span>${T('Good', 'Maayos', 'Maayo')}</span><span>${T('Very healthy', 'Napakalusog', 'Himsog kaayo')}</span></div>
          <div class="row" style="margin-top:14px">
            <div class="grow"><div class="small muted">NDVI</div><div class="bigval num" style="font-size:34px">${sat.latest.ndvi.toFixed(2)}</div></div>
            <div style="text-align:right" class="small"><b>${fmtLong(sat.latest.date)}</b><br><span class="muted">${ageTxt}</span></div>
          </div>
          ${tr ? `<p style="margin:10px 0 0;font-weight:700;color:${tr.delta <= -0.05 ? 'var(--warn)' : 'var(--leaf)'}">${trTxt}</p>` : ''}
        </div>
        <div class="card chart">
          <h2>${T('Greenness over 6 months', 'Luntian sa loob ng 6 na buwan', 'Kalunhaw sa 6 ka bulan')}</h2>
          <p class="small muted" style="margin:4px 0 8px">${T('Each dot = one clear satellite image. Higher = greener.',
            'Bawat tuldok = isang malinaw na larawan mula sa satellite. Mas mataas = mas luntian.',
            'Matag tuldok = usa ka klaro nga litrato sa satellite. Mas taas = mas lunhaw.')}</p>
          ${ndviChart(sat.series)}
          <details class="how">
            <summary>${T('How is this measured?', 'Paano ito sinusukat?', 'Unsaon kini pagsukod?')}</summary>
            <p class="small">${T('Healthy plants absorb red light and reflect a lot of near-infrared (NIR). NDVI compares the two:',
              'Ang malusog na halaman ay sumisipsip ng pulang liwanag at nagbabalik ng maraming near-infrared (NIR). Pinaghahambing ng NDVI ang dalawa:',
              'Ang tanom nga himsog mosuyop ug pula nga kahayag ug mopabalik ug daghang near-infrared (NIR). Ang NDVI nagkumpara niining duha:')}</p>
            <div class="formula">NDVI = (NIR − Red) / (NIR + Red)
     = (B08 − B04) / (B08 + B04 − 2000)</div>
            <p class="small">${T('The “−2000” removes the +1000 offset in Sentinel-2 L2A data (since 2022). Images where clouds cover the farm (SCL mask) are skipped.',
              'Tinatanggal ng “−2000” ang +1000 na offset sa Sentinel-2 L2A data (mula 2022). Hindi isinasama ang mga larawang natatakpan ng ulap ang bukid (SCL mask).',
              'Ang “−2000” nagtangtang sa +1000 nga offset sa Sentinel-2 L2A data (sukad 2022). Ang mga litrato nga natabunan sa panganod ang uma (SCL mask) wala gilakip.')}</p>
            <table class="kv">
              <tr><td>Satellite</td><td>ESA Sentinel-2 L2A (10 m)</td></tr>
              <tr><td>${T('Images checked', 'Mga larawang sinuri', 'Litrato nga gisusi')}</td><td>${sat.checked}</td></tr>
              <tr><td>${T('Skipped for clouds', 'Nilaktawan dahil sa ulap', 'Gilaktawan tungod sa panganod')}</td><td>${sat.cloudySkipped}</td></tr>
              <tr><td>${T('Farm pixels (latest)', 'Pixel ng bukid (pinakabago)', 'Pixel sa uma (pinakabag-o)')}</td><td>${sat.latest.px}</td></tr>
              <tr><td>${T('NDVI range in farm', 'Saklaw ng NDVI sa bukid', 'Sakop sa NDVI sa uma')}</td><td>${sat.latest.min.toFixed(2)} – ${sat.latest.max.toFixed(2)}</td></tr>
              <tr><td>${T('Source', 'Pinagmulan', 'Tinubdan')}</td><td>Microsoft Planetary Computer</td></tr>
            </table>
          </details>
        </div>`;
    } else {
      result = `<div class="card"><h2>${T('How to use', 'Paano gamitin', 'Unsaon paggamit')}</h2>
        <ol style="margin:8px 0 0;padding-left:22px">
          <li>${T('Go to your farm and press <b>Where am I? (GPS)</b> — or tap the map.',
                  'Pumunta sa iyong bukid at pindutin ang <b>Nasaan ako? (GPS)</b> — o i-tap ang mapa.',
                  'Adto sa imong uma ug pindota ang <b>Asa ko? (GPS)</b> — o tuplok sa mapa.')}</li>
          <li>${T('Choose your farm size.', 'Piliin ang laki ng bukid.', 'Pilia ang gidak-on sa uma.')}</li>
          <li>${T('Press <b>Check greenness</b>.', 'Pindutin ang <b>Suriin ang luntian</b>.', 'Pindota ang <b>Susiha ang kalunhaw</b>.')}</li>
        </ol></div>`;
    }
    const sizes = [0.25, 0.5, 1, 2];
    const srcTxt = f.src === 'gps' ? T('from GPS', 'mula sa GPS', 'gikan sa GPS')
                 : f.src === 'tap' ? T('picked on map', 'pinili sa mapa', 'gipili sa mapa')
                 : T('sample farm (Tilhaong, Consolacion)', 'halimbawang bukid (Tilhaong, Consolacion)', 'pananglitan nga uma (Tilhaong, Consolacion)');
    return `
      <div><div class="title">${T('My Farm', 'Aking Bukid', 'Akong Uma')}</div>
        <div class="subtitle">${T('Satellite + GPS — see how green your crops are',
          'Satellite at GPS — tingnan kung gaano kaluntian ang tanim',
          'Satellite ug GPS — tan-awa ang kalunhaw sa imong tanom')}</div></div>
      <div class="mapwrap"><div id="mapslot"></div></div>
      <button class="btn block" data-act="gps">${icon('gps')} ${T('Where am I? (GPS)', 'Nasaan ako? (GPS)', 'Asa ko? (GPS)')}</button>
      <div class="hint">${iconSized('hand', 18)} ${T('Or tap the map / drag the pin to place your farm.',
        'O i-tap ang mapa / ilipat ang pin para ilagay ang bukid.',
        'O tuplok/ibalhin ang pin sa mapa aron ibutang ang uma.')}</div>
      <div class="card">
        <h2>${T('Farm size', 'Laki ng bukid', 'Gidak-on sa uma')}</h2>
        <div class="chips" style="margin-top:10px">
          ${sizes.map(h => `<button class="chip" data-ha="${h}" aria-pressed="${f.ha === h}">${h} ha</button>`).join('')}
        </div>
        <p class="small muted" style="margin:10px 0 12px">${iconSized('pin', 16, 'vertical-align:-3px')} ${f.lat.toFixed(5)}, ${f.lon.toFixed(5)} · ${srcTxt}</p>
        <button class="btn block" data-act="run" ${S.satBusy ? 'disabled' : ''}>${S.satBusy ? '<span class="spin"></span>' : icon('leaf')} ${T('Check greenness', 'Suriin ang luntian', 'Susiha ang kalunhaw')}</button>
      </div>
      ${result}
      ${hzCard()}`;
  }

  /* "Hazards at your farm" — real elevation + land cover at the pin. */
  function hzCard() {
    const LV = [
      { c: C.ok, t: T('Low', 'Mababa', 'Ubos') }, { c: C.watch, t: T('Moderate', 'Katamtaman', 'Kasarangan') },
      { c: C.warn, t: T('High', 'Mataas', 'Taas') }, { c: C.danger, t: T('Very high', 'Napakataas', 'Taas kaayo') }
    ];
    let body;
    if (S.hzBusy || (!S.hz && !S.hzErr)) body = `<p class="muted" style="margin:8px 0 0">${T('Checking elevation and land cover...', 'Sinusuri ang taas ng lupa at gamit ng lupa...', 'Gisusi ang kataas sa yuta ug gamit sa yuta...')}</p>`;
    else if (S.hzErr) body = `<p style="margin:8px 0 10px">${T('Could not load hazard data. Check the internet.', 'Hindi makuha ang datos ng panganib. Suriin ang internet.', 'Wala makuha ang datos sa peligro. Susiha ang internet.')}</p><button class="btn block" data-act="hz">${T('Try again', 'Subukan muli', 'Sulayi pag-usab')}</button>`;
    else if (S.hz.elev <= 0) body = `<p style="margin:8px 0 0">${T('This spot is in the sea. Move the pin onto your farm.', 'Nasa dagat ang lugar na ito. Ilipat ang pin sa iyong bukid.', 'Naa sa dagat kining dapita. Ibalhin ang pin sa imong uma.')}</p>`;
    else {
      const h = S.hz, e = Math.round(h.elev), pct = v => Math.round(v * 100);
      const floodWhy = T(`${e} m above sea level` + (h.water >= .05 ? ', close to the sea or a river' : '') + (h.rel < 8 ? ', on flat ground where water collects' : h.rel > 60 ? ', on a slope where water runs off' : '') + '.',
                         `${e} m mula sa dagat` + (h.water >= .05 ? ', malapit sa dagat o ilog' : '') + (h.rel < 8 ? ', patag kaya naiipon ang tubig' : h.rel > 60 ? ', nasa dalisdis kaya umaagos ang tubig' : '') + '.',
                         `${e} m gikan sa lebel sa dagat` + (h.water >= .05 ? ', duol sa dagat o suba' : '') + (h.rel < 8 ? ', patag mao nga matigom ang tubig' : h.rel > 60 ? ', bakilid mao nga moagas ang tubig' : '') + '.');
      const droughtWhy = e >= 80
        ? T(`Upland farm (${e} m)` + (h.rel > 60 ? ' on a slope' : '') + ' — rain runs off and the soil dries faster.', `Bukid sa kabundukan (${e} m)` + (h.rel > 60 ? ' sa dalisdis' : '') + ' — umaagos ang ulan at mabilis matuyo ang lupa.', `Uma sa bukid (${e} m)` + (h.rel > 60 ? ' sa bakilid' : '') + ' — moagas ang ulan ug dali mauga ang yuta.')
        : T(`Lowland (${e} m) — rivers and groundwater are closer.`, `Mababang lugar (${e} m) — mas malapit ang ilog at tubig sa ilalim ng lupa.`, `Ubos nga dapit (${e} m) — mas duol ang suba ug tubig sa ilalom sa yuta.`);
      const heatWhy = T(`${pct(h.built)}% of the land within 1 km is houses, roads and buildings.`, `${pct(h.built)}% ng lupa sa loob ng 1 km ay bahay, kalsada at gusali.`, `${pct(h.built)}% sa yuta sulod sa 1 km kay balay, dalan ug building.`);
      const row = (k, why) => { const lv = LV[h[k].lvl], hz = HAZARDS.find(x => x.k === k);
        return `<div class="hzrow" style="--c:${lv.c}"><div class="ico" style="color:${hz.c}">${icon(hz.ico)}</div>
          <div class="grow"><div class="row"><b class="grow">${pick(hz.name)}</b><span class="pill">${lv.t}</span></div>
          <div class="small muted">${why}</div><div class="hzbar"><i style="width:${h[k].s}%"></i></div></div></div>`; };
      body = row('flood', floodWhy) + row('drought', droughtWhy) + row('heat', heatWhy) +
        `<p class="small muted" style="margin:10px 0 0">${T('Estimated from elevation (Copernicus DEM, 30 m) and land cover (ESA WorldCover, 10 m). Not an official hazard map — check MGB and PAGASA advisories.',
          'Tinantiya mula sa taas ng lupa (Copernicus DEM, 30 m) at gamit ng lupa (ESA WorldCover, 10 m). Hindi opisyal na mapa — tingnan ang MGB at PAGASA.',
          'Gibanabana gikan sa kataas sa yuta (Copernicus DEM, 30 m) ug gamit sa yuta (ESA WorldCover, 10 m). Dili opisyal nga mapa — tan-awa ang MGB ug PAGASA.')}</p>`;
    }
    return `<div class="card" id="hzCard">${tag(true)}<h2>${T('Hazards at your farm', 'Panganib sa iyong bukid', 'Peligro sa imong uma')}</h2>${body}</div>`;
  }

  function viewWater() {
    const p = plan(), r = p.r, d = p.d, pm = r.pm, w = waterWords(p), f = (v, n = 1) => (+v).toFixed(n);
    const manual = S.src === 'manual';
    const avail = Math.max(0, r.taw - r.dr), fillPct = r.taw ? (avail / r.taw) * 100 : 0, trigPct = r.taw ? ((r.taw - r.raw) / r.taw) * 100 : 0;
    const devs = manual ? T('typed by you', 'tinype mo', 'imong gi-type') : null;
    const step = (n, title, body) => `<div class="step"><div class="n">${n}</div><div class="grow"><h3>${title}</h3>${body}</div></div>`;
    const opt = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${pick(v.name)}</option>`).join('');
    const mf = S.manual || { tmax: +f(d.tmax), tmin: +f(d.tmin), rhmax: +f(d.rhmax, 0), rhmin: +f(d.rhmin, 0), u2: +f(d.u2), rs: +f(d.rs), rain: +f(d.rain), sm: +f(d.sm) };
    const input = (k, label, unit, step = '0.1') => `<label class="field"><span>${label} <small class="muted">${unit}</small></span><input name="${k}" type="number" inputmode="decimal" step="${step}" value="${mf[k]}" required></label>`;
    const byPlant = perPlantUnit(r.crop);
    const unitAmt = x => byPlant ? `${f(x * r.crop.sp)} L` : `${f(x, 0)} L`;
    const unitName = byPlant ? T('per plant', 'bawat halaman', 'matag tanom') : T('per square metre', 'bawat metro kuwadrado', 'matag metro kuwadrado');
    const days7 = r.plan7.map(x => ({ ...x, date: addDays(x.day) }));
    const methodName = pick(r.method.name).toLowerCase();

    return `
      <div><div class="title">${T('Watering', 'Pagdidilig', 'Pagbisbis')}</div>
        <div class="subtitle">${pick(r.crop.name)} · ${p.dap} ${T('days old', 'araw na', 'ka adlaw na')} · ${S.farm.ha} ha · ${pick(r.method.name)}
          <button class="linkbtn" data-act="settings">${T('Change', 'Baguhin', 'Usba')}</button></div></div>

      <div class="card stripe" style="--c:${w.c}">
        <h2>${T('When to water', 'Kailan magdidilig', 'Kanus-a magbisbis')}</h2>
        <div class="answer" style="margin-top:10px;--c:${w.c}">
          <div class="big-ico">${icon(w.ico)}</div>
          <div><strong>${w.title}</strong><p>${w.when}</p></div>
        </div>
        <div style="margin-top:14px">
          <div class="row small"><b class="grow">${T('Water in the soil now', 'Tubig sa lupa ngayon', 'Tubig sa yuta karon')}</b><span class="num muted">${f(fillPct, 0)}%</span></div>
          <div class="tank"><i style="width:${fillPct}%"></i><b style="left:${trigPct}%"></b></div>
          <p class="small muted" style="margin:6px 0 0">${T('Water before it drops to the orange line.', 'Magdilig bago umabot sa kulay-kahel na linya.', 'Bisbisi una moabot sa kahel nga linya.')}</p>
        </div>
      </div>

      ${r.action !== 'toowet' ? `
      <div class="card">
        <h2>${T('How much each time', 'Gaano karami bawat dilig', 'Pila matag bisbis')}</h2>
        <div class="amt"><span class="ico" style="color:var(--sky)">${icon('drop')}</span>
          <div class="grow"><div class="v num">${unitAmt(r.gross)} <small>${unitName}</small></div>
          <div class="small muted">${byPlant ? buckets(r.perPlant) : T('1 square metre = 1 m × 1 m', '1 metro kuwadrado = 1 m × 1 m', '1 metro kuwadrado = 1 m × 1 m')}</div></div></div>
        <div class="amt"><span class="ico" style="color:var(--leaf)">${icon('home')}</span>
          <div class="grow"><div class="v num">${Math.round(r.litres).toLocaleString()} L <small>${T('whole farm', 'buong bukid', 'tibuok uma')}</small></div>
          <div class="small muted">${S.farm.ha} ha${byPlant ? ` · ≈ ${r.plants.toLocaleString()} ${T('plants', 'halaman', 'ka tanom')}` : ''} · ≈ ${Math.round(r.litres / 200).toLocaleString()} ${T('drums (200 L)', 'drum (200 L)', 'ka drum (200 L)')}</div></div></div>
        <div class="amt"><span class="ico" style="color:var(--soil)">${icon('gauge')}</span>
          <div class="grow"><div class="v num">${hm(r.hours)} <small>${T('pump running', 'tagal ng bomba', 'dagan sa bomba')}</small></div>
          <div class="small muted">${T(`with your ${S.irr.pump} L/s pump and ${methodName}`, `gamit ang ${S.irr.pump} L/s na bomba at ${methodName}`, `gamit ang ${S.irr.pump} L/s nga bomba ug ${methodName}`)}</div></div></div>
        <ul class="tips">
          <li>${T('Water slowly at the base of the plants so it soaks in.', 'Diligan nang dahan-dahan sa puno ng halaman para sumipsip.', 'Bisbisi hinay-hinay sa punoan sa tanom aron mosuhop.')}</li>
          <li>${T('If it takes longer than one morning, continue the next morning.', 'Kung hindi matapos sa isang umaga, ituloy kinabukasan ng umaga.', 'Kung dili mahuman sa usa ka buntag, padayona sa sunod buntag.')}</li>
          <li>${T('If it rains hard, wait — the plan updates by itself.', 'Kung umulan nang malakas, maghintay — kusang nag-a-update ang plano.', 'Kung mokusog ang ulan, hulat — kusang mo-update ang plano.')}</li>
        </ul>
      </div>` : ''}

      <div class="card">
        <h2>${T('This week', 'Ngayong linggo', 'Karong semanaha')}</h2>
        <div class="week7">
          ${days7.map(x => `<div class="d7 ${x.net ? 'on' : ''}"><b>${x.day === 0 ? T('Today', 'Ngayon', 'Karon') : dayName(x.date)}</b><span class="muted">${x.date.getDate()}</span>
            ${x.net ? `${iconSized('drop', 22)}<span class="num">${unitAmt(x.gross)}</span>` : '<span class="dash">–</span>'}</div>`).join('')}
        </div>
        <p class="small muted" style="margin:10px 0 0">${r.action === 'toowet' ? T('No watering needed while the soil is this wet.', 'Walang dilig habang ganito kabasa ang lupa.', 'Walay bisbis samtang basa pa kaayo ang yuta.')
          : `${iconSized('drop', 14, 'vertical-align:-2px;color:var(--sky)')} = ${T('water that day', 'magdilig sa araw na iyon', 'bisbisi nianang adlawa')} (${unitName}). ` +
            (r.every ? T(`After that, about every ${r.every} days.`, `Pagkatapos, mga bawat ${r.every} araw.`, `Human niana, mga matag ${r.every} ka adlaw.`) : '')}</p>
      </div>

      <details class="card solution" ${S.showSteps ? 'open' : ''}>
        <summary><span class="grow">${T('Why? See the calculation', 'Bakit? Tingnan ang kuwenta', 'Ngano? Tan-awa ang kuwenta')}</span>
          <span class="toggle">${S.showSteps ? T('Hide', 'Itago', 'Tagoa') : T('Show', 'Ipakita', 'Ipakita')}</span></summary>
        <div class="chips" role="group" style="margin-top:12px">
          <button class="chip" data-src="station" aria-pressed="${!manual}">${iconSized('chip', 18, 'vertical-align:-4px')} ${T('Sensor station (simulated)', 'Sensor station (simulated)', 'Sensor station (simulated)')}</button>
          <button class="chip" data-src="manual" aria-pressed="${manual}">${iconSized('hand', 18, 'vertical-align:-4px')} ${T('Type my readings', 'I-type ang readings', 'I-type akong readings')}</button>
        </div>
      ${manual ? `<div class="subcard">
        <h2>${T('Your readings (last 24 hours)', 'Iyong readings (huling 24 oras)', 'Imong readings (miaging 24 ka oras)')}</h2>
        <form id="etForm" class="grid2" style="margin-top:12px">
          ${input('tmax', T('Highest temp', 'Pinakamataas na init', 'Pinakataas nga init'), '°C')}
          ${input('tmin', T('Lowest temp', 'Pinakamababang init', 'Pinakaubos nga init'), '°C')}
          ${input('rhmax', T('Highest humidity', 'Pinakamataas na halumigmig', 'Pinakataas nga kaumog'), '%', '1')}
          ${input('rhmin', T('Lowest humidity', 'Pinakamababang halumigmig', 'Pinakaubos nga kaumog'), '%', '1')}
          ${input('u2', T('Average wind', 'Karaniwang hangin', 'Kasagaran nga hangin'), 'm/s')}
          ${input('rs', T('Sunlight (total)', 'Sikat ng araw (kabuuan)', 'Init sa adlaw (tanan)'), 'MJ/m²')}
          ${input('rain', T('Rain', 'Ulan', 'Ulan'), 'mm')}
          ${input('sm', T('Soil moisture', 'Basa ng lupa', 'Kabasa sa yuta'), '%')}
          <button class="btn block" type="submit" style="grid-column:1/-1">${T('Calculate', 'Kuwentahin', 'Kuwentaha')}</button>
        </form>
        <p class="small muted" style="margin:10px 0 0">${T('Tip: average W/m² × 0.0864 = MJ/m² per day.', 'Tip: karaniwang W/m² × 0.0864 = MJ/m² bawat araw.', 'Tip: kasagaran nga W/m² × 0.0864 = MJ/m² matag adlaw.')}</p>
      </div>` : ''}
        <div class="stepper">
          ${step(1, T('Read the sensors (last 24 hours)', 'Basahin ang mga sensor (huling 24 oras)', 'Basaha ang mga sensor (miaging 24 ka oras)'), `
            <table class="kv">
              <tr><td>${T('Highest / lowest temp', 'Pinakamataas / pinakamababang init', 'Pinakataas / pinakaubos nga init')}<br><small class="muted">${devs || 'SHT31'}</small></td><td>${f(d.tmax)} / ${f(d.tmin)} °C</td></tr>
              <tr><td>${T('Highest / lowest humidity', 'Pinakamataas / pinakamababang halumigmig', 'Pinakataas / pinakaubos nga kaumog')}<br><small class="muted">${devs || 'SHT31'}</small></td><td>${f(d.rhmax, 0)} / ${f(d.rhmin, 0)} %</td></tr>
              <tr><td>${T('Average wind', 'Karaniwang hangin', 'Kasagaran nga hangin')} (u₂)<br><small class="muted">${devs || T('Anemometer, 2 m high', 'Anemometer, 2 m taas', 'Anemometer, 2 m kataas')}</small></td><td>${f(d.u2)} m/s</td></tr>
              <tr><td>${T('Sunlight', 'Sikat ng araw', 'Init sa adlaw')} (Rs)<br><small class="muted">${devs || T('Pyranometer', 'Pyranometer', 'Pyranometer')}</small></td><td>${f(d.rs)} MJ/m²</td></tr>
              <tr><td>${T('Rain', 'Ulan', 'Ulan')}<br><small class="muted">${devs || `${T('Rain gauge', 'Rain gauge', 'Rain gauge')}: ${d.tips} tips × ${TF.station.MM_PER_TIP} mm`}</small></td><td>${f(d.rain)} mm</td></tr>
              <tr><td>${T('Soil moisture', 'Basa ng lupa', 'Kabasa sa yuta')} (θ)<br><small class="muted">${devs || 'Capacitive sensor'}</small></td><td>${f(d.sm)} %</td></tr>
            </table>`)}
          ${step(2, T('How much water the air pulls out today (ET₀)', 'Gaano karaming tubig ang hinihila ng hangin ngayon (ET₀)', 'Pila ka tubig ang gibira sa hangin karon (ET₀)'), `
            <p class="small">${T('The Penman–Monteith formula combines heat, dryness of the air, wind and sunlight:', 'Pinagsasama ng Penman–Monteith ang init, tuyong hangin, hangin at sikat ng araw:', 'Gihiusa sa Penman–Monteith ang init, kauga sa hangin, hangin ug init sa adlaw:')}</p>
            <div class="result">ET₀ = <b>${f(pm.et0, 2)} mm/${T('day', 'araw', 'adlaw')}</b></div>
            <p class="small muted">${T(`${f(pm.radTerm / pm.et0 * 100, 0)}% from sunlight, ${f(pm.aeroTerm / pm.et0 * 100, 0)}% from dry air and wind.`, `${f(pm.radTerm / pm.et0 * 100, 0)}% mula sa sikat ng araw, ${f(pm.aeroTerm / pm.et0 * 100, 0)}% mula sa tuyong hangin at hangin.`, `${f(pm.radTerm / pm.et0 * 100, 0)}% gikan sa init sa adlaw, ${f(pm.aeroTerm / pm.et0 * 100, 0)}% gikan sa uga nga hangin.`)}</p>
            <details class="how"><summary>${T('Show the full formula', 'Ipakita ang buong formula', 'Ipakita ang tibuok pormula')}</summary>
              <div class="formula">       0.408 Δ (Rn − G) + γ (900/(T+273)) u₂ (es − ea)
ET₀ = ───────────────────────────────────────────────────
                    Δ + γ (1 + 0.34 u₂)</div>
              <table class="kv">
                <tr><td>T mean = (Tmax + Tmin) / 2</td><td>${f(pm.tmean, 2)} °C</td></tr>
                <tr><td>${T('Air pressure', 'Presyon ng hangin', 'Presyon sa hangin')} P (z = ${d.z} m)</td><td>${f(pm.P, 2)} kPa</td></tr>
                <tr><td>γ (psychrometric)</td><td>${f(pm.gamma, 4)}</td></tr>
                <tr><td>Δ (slope)</td><td>${f(pm.delta, 4)}</td></tr>
                <tr><td>es (saturation)</td><td>${f(pm.es, 3)} kPa</td></tr>
                <tr><td>ea (actual, RHmax/RHmin)</td><td>${f(pm.ea, 3)} kPa</td></tr>
                <tr><td>es − ea</td><td>${f(pm.vpd, 3)} kPa</td></tr>
                <tr><td>Ra (lat ${f(d.lat, 2)}°, ${T('day', 'araw', 'adlaw')} ${d.doy})</td><td>${f(pm.Ra, 2)} MJ/m²</td></tr>
                <tr><td>Rso (clear sky)</td><td>${f(pm.Rso, 2)}</td></tr>
                <tr><td>Rns = 0.77 × Rs</td><td>${f(pm.Rns, 2)}</td></tr>
                <tr><td>Rnl (longwave)</td><td>${f(pm.Rnl, 2)}</td></tr>
                <tr><td>Rn = Rns − Rnl</td><td>${f(pm.Rn, 2)}</td></tr>
                <tr><td>G (daily)</td><td>0</td></tr>
                <tr><td>${T('Sunlight part', 'Bahagi ng araw', 'Bahin sa adlaw')}</td><td>${f(pm.radTerm, 2)} mm</td></tr>
                <tr><td>${T('Wind & dry-air part', 'Bahagi ng hangin', 'Bahin sa hangin')}</td><td>${f(pm.aeroTerm, 2)} mm</td></tr>
                <tr><td><b>ET₀</b></td><td>${f(pm.et0, 2)} mm</td></tr>
              </table>
              <p class="small muted">${T('Checked against FAO-56 Example 18 (all values match).', 'Sinuri laban sa FAO-56 Example 18 (tugma lahat).', 'Gisusi batok sa FAO-56 Example 18 (tanan nagtugma).')}</p>
            </details>`)}
          ${step(3, T('Adjust for your crop (ETc)', 'I-adjust para sa iyong tanim (ETc)', 'I-adjust para sa imong tanom (ETc)'), `
            <p class="small">${pick(r.crop.name)}, ${p.dap} ${T('days after planting', 'araw mula pagtanim', 'ka adlaw human sa pagtanom')} → ${pick(STAGES[r.cs.stage])} → <b>Kc = ${f(r.cs.kc, 2)}</b></p>
            <div class="result">ETc = Kc × ET₀ = ${f(r.cs.kc, 2)} × ${f(pm.et0, 2)} = <b>${f(r.etc, 2)} mm/${T('day', 'araw', 'adlaw')}</b></div>`)}
          ${step(4, T('Count the rain (effective rain)', 'Bilangin ang ulan (epektibong ulan)', 'Ihap ang ulan (epektibong ulan)'), `
            <p class="small">${T('Showers of 5 mm or less mostly dry up on the leaves; of bigger rain, 80% soaks in.', 'Ang ulan na 5 mm pababa ay natutuyo lang sa dahon; sa mas malakas, 80% ang pumapasok sa lupa.', 'Ang ulan nga 5 mm paubos kasagaran mauga ra sa dahon; sa mas kusog, 80% ang mosulod sa yuta.')}</p>
            <div class="result">Pe = ${d.rain > 5 ? `0.8 × ${f(d.rain)}` : `0 (${f(d.rain)} ≤ 5)`} = <b>${f(r.pe)} mm</b></div>
            <div class="result">${T('Net water used', 'Netong tubig na nagamit', 'Neto nga tubig nga nagamit')} = ETc − Pe = <b>${f(r.net)} mm</b></div>`)}
          ${step(5, T('Check the soil (soil moisture sensor)', 'Suriin ang lupa (soil moisture sensor)', 'Susiha ang yuta (soil moisture sensor)'), `
            <p class="small">${pick(r.soil.name)}: ${T('full', 'puno', 'puno')} θfc = ${f(r.soil.fc * 100, 0)}%, ${T('wilting', 'nalalanta', 'malaya')} θwp = ${f(r.soil.wp * 100, 0)}% · ${T('roots', 'ugat', 'gamot')} Zr = ${f(r.cs.zr, 2)} m</p>
            <table class="kv">
              <tr><td>TAW = 1000 (θfc − θwp) Zr</td><td>${f(r.taw)} mm</td></tr>
              <tr><td>${T('Safe level', 'Ligtas na antas', 'Luwas nga lebel')} RAW = p × TAW (p = ${r.crop.p})</td><td>${f(r.raw)} mm</td></tr>
              <tr><td>${T('Dried out now', 'Natuyo ngayon', 'Nauga karon')} Dr = 1000 (θfc − θ) Zr</td><td>${f(r.dr)} mm</td></tr>
            </table>
            <div class="result">${r.action === 'toowet' ? `θ ${f(d.sm)}% > θfc → ${T('too wet', 'sobrang basa', 'basa kaayo')}`
              : `${T('Water on the morning the soil would pass the safe level by evening', 'Magdilig sa umaga ng araw na lalampas sa ligtas na antas pagsapit ng gabi', 'Bisbisi sa buntag sa adlaw nga molapas sa luwas nga lebel pagkagabii')}: Dr + ${r.days} × ETc + ETc ≥ RAW → <b>${r.days === 0 ? T('today', 'ngayon', 'karon') : fmtDate(addDays(r.days))}</b>`}</div>`)}
          ${step(6, T('How much to give', 'Gaano karami ang ibibigay', 'Pila ang ihatag'), r.action === 'toowet'
            ? `<p class="small">${T('No water needed.', 'Hindi kailangan ng tubig.', 'Dili kinahanglan ug tubig.')}</p>`
            : `<p class="small">${T(`Give back what the crop used, at most ${TF.et.SESSION_MAX} mm at a time so it soaks in. With ${methodName} only ${f(r.method.eff * 100, 0)}% reaches the roots.`,
                 `Ibalik ang nagamit ng tanim, hanggang ${TF.et.SESSION_MAX} mm bawat dilig para sumipsip. Sa ${methodName}, ${f(r.method.eff * 100, 0)}% lang ang umaabot sa ugat.`,
                 `Ibalik ang nagamit sa tanom, hangtod ${TF.et.SESSION_MAX} mm matag bisbis aron mosuhop. Sa ${methodName}, ${f(r.method.eff * 100, 0)}% ra ang moabot sa gamot.`)}</p>
              <div class="result">${f(r.netDepth)} mm ÷ ${r.method.eff} = <b>${f(r.gross)} mm</b> = ${f(r.gross)} L/m²</div>
              ${byPlant ? `<div class="result">${f(r.gross)} L/m² × ${r.crop.sp.toFixed(3)} m² (${r.crop.spLabel}) = <b>${f(r.perPlant)} L ${T('per plant', 'bawat halaman', 'matag tanom')}</b></div>` : ''}
              <div class="result">${f(r.gross)} mm × ${S.farm.ha} ha × 10,000 m² = <b>${Math.round(r.litres).toLocaleString()} L</b> ÷ ${S.irr.pump} L/s = <b>${hm(r.hours)}</b></div>`)}
        </div>
      </details>

      <details class="card solution settings" id="settings" ${S.showSettings ? 'open' : ''}>
        <summary><span class="grow">${T('My farm settings', 'Settings ng aking bukid', 'Settings sa akong uma')}</span>
          <span class="toggle">${S.showSettings ? T('Hide', 'Itago', 'Tagoa') : T('Show', 'Ipakita', 'Ipakita')}</span></summary>
        <div class="grid2" style="margin-top:12px">
          <label class="field"><span>${T('Crop', 'Tanim', 'Tanom')}</span><select data-irr="crop">${opt(TF.et.CROPS, S.irr.crop)}</select></label>
          <label class="field"><span>${T('Planting date', 'Petsa ng pagtanim', 'Petsa sa pagtanom')}</span><input data-irr="plant" type="date" value="${S.irr.plant}" max="${isoDay(new Date())}"></label>
          <label class="field"><span>${T('Soil type', 'Uri ng lupa', 'Klase sa yuta')}</span><select data-irr="soil">${opt(TF.et.SOILS, S.irr.soil)}</select></label>
          <label class="field"><span>${T('Watering method', 'Paraan ng pagdilig', 'Paagi sa pagbisbis')}</span><select data-irr="method">${opt(TF.et.METHODS, S.irr.method)}</select></label>
          <label class="field"><span>${T('Pump flow', 'Daloy ng bomba', 'Agas sa bomba')} <small class="muted">L/s</small></span><input data-irr="pump" type="number" min="0.1" step="0.1" value="${S.irr.pump}"></label>
          <div class="field"><span>${T('Farm size', 'Laki ng bukid', 'Gidak-on sa uma')}</span><button class="btn ghost" data-go="farm" style="min-height:46px">${S.farm.ha} ha ›</button></div>
        </div>
        <p class="small muted" style="margin:10px 0 0">${T('Plant spacing used', 'Layo ng tanim na ginamit', 'Gilay-on sa tanom nga gigamit')}: ${r.crop.spLabel}</p>
      </details>`;
  }

  function viewSensor() {
    return `
      <div><div class="title">${T('Farm Sensors', 'Sensor sa Bukid', 'Sensor sa Uma')}</div>
        <div class="subtitle">${T('Readings from the ATIMANI weather & soil station', 'Readings mula sa ATIMANI weather at soil station', 'Readings gikan sa ATIMANI weather ug soil station')}</div></div>

      <div class="card">
        ${tag('sim')}
        <div class="row">
          <div style="color:var(--sky)">${iconSized('chip', 40)}</div>
          <div class="grow"><b>ATIMANI Station</b><div class="small muted">${T('No device connected yet — showing simulated readings. Logs every 10 minutes.',
            'Wala pang device na nakakonekta — simulated na readings ang ipinapakita. Nagtatala bawat 10 minuto.',
            'Wala pay device nga konektado — simulated nga readings ang gipakita. Nagtala matag 10 ka minuto.')}</div></div>
        </div>
      </div>

      <p class="small" style="margin:0"><span class="fbadge">ƒ ${T('Formula', 'Formula', 'Pormula')}</span> = ${T('used to calculate watering', 'ginagamit sa pagkuwenta ng dilig', 'gamiton sa pagkuwenta sa bisbis')}</p>
      <div class="tiles" id="sensorTiles">${sensorTiles()}</div>

      <details class="card solution">
        <summary><span class="grow">${T('Station parts', 'Mga piyesa ng station', 'Mga piyesa sa station')}</span><span class="toggle">${T('Show', 'Ipakita', 'Ipakita')}</span></summary>
        <table class="kv" style="margin-top:8px">
          <tr><td>${T('Controller', 'Controller', 'Controller')}</td><td>Arduino Uno R3 / ESP32</td></tr>
          <tr><td>${T('Air temp & humidity', 'Init at halumigmig', 'Init ug kaumog')}</td><td>SHT31</td></tr>
          <tr><td>${T('Wind speed', 'Bilis ng hangin', 'Kakusog sa hangin')}</td><td>${T('DIY anemometer', 'DIY anemometer', 'DIY anemometer')} (A3144)</td></tr>
          <tr><td>${T('Sunlight', 'Sikat ng araw', 'Init sa adlaw')}</td><td>${T('DIY pyranometer', 'DIY pyranometer', 'DIY pyranometer')} (LM358)</td></tr>
          <tr><td>${T('Rain', 'Ulan', 'Ulan')}</td><td>${T('DIY tipping bucket', 'DIY tipping bucket', 'DIY tipping bucket')}</td></tr>
          <tr><td>${T('Soil moisture', 'Basa ng lupa', 'Kabasa sa yuta')}</td><td>Capacitive v1.2</td></tr>
          <tr><td>${T('Soil temperature', 'Init ng lupa', 'Init sa yuta')}</td><td>DS18B20</td></tr>
          <tr><td>pH</td><td>PH-4502C</td></tr>
          <tr><td>${T('Clock (daily max/min)', 'Orasan (araw-araw na max/min)', 'Orasan (adlaw-adlaw nga max/min)')}</td><td>DS3231</td></tr>
          <tr><td>${T('Display', 'Display', 'Display')}</td><td>LCD 16×2 I2C</td></tr>
        </table>
      </details>`;
  }

  function sensorTiles() {
    const Lg = TF.station.log(), n = Lg.now, d = Lg.day, p = plan();
    const jit = (v, a) => v + (Math.random() - .5) * a;     // tiny wobble so the screen feels live
    const ser = k => Lg.pts.map(x => x[k]);
    let cum = 0; const rainCum = Lg.pts.map(x => (cum += x.rain));
    const ok = C.ok, N = T('Normal', 'Normal', 'Normal');
    const smState = p.r.action === 'water' ? [T('Dry — water it', 'Tuyo — diligan', 'Uga — bisbisi'), C.warn]
                  : p.r.action === 'toowet' ? [T('Too wet', 'Sobrang basa', 'Basa kaayo'), C.sky]
                  : [T('Enough water', 'Sapat ang tubig', 'Igo ang tubig'), ok];
    const tiles = [
      { ico: 'therm', f: true, dev: 'SHT31', name: T('Air temperature', 'Init ng hangin', 'Init sa hangin'), v: jit(n.at, .2).toFixed(1), u: '°C',
        sub: `24h: ${d.tmax.toFixed(1)} / ${d.tmin.toFixed(1)}`, st: n.at >= 35 ? [T('Very hot', 'Napakainit', 'Init kaayo'), C.warn] : [N, ok], sp: ser('at') },
      { ico: 'hum', f: true, dev: 'SHT31', name: T('Humidity', 'Halumigmig', 'Kaumog'), v: jit(n.rh, .6).toFixed(0), u: '%',
        sub: `24h: ${d.rhmax.toFixed(0)} / ${d.rhmin.toFixed(0)}`, st: n.rh > 90 ? [T('Damp — watch for disease', 'Mamasa — bantayan ang sakit', 'Umog — bantayi ang sakit'), C.watch] : [N, ok], sp: ser('rh') },
      { ico: 'wind', f: true, dev: T('Anemometer', 'Anemometer', 'Anemometer'), name: T('Wind speed', 'Bilis ng hangin', 'Kakusog sa hangin'), v: Math.max(0, jit(n.wind, .3)).toFixed(1), u: 'm/s',
        sub: `${(n.wind * 3.6).toFixed(0)} km/h · ${T('avg', 'avg', 'avg')} ${d.u2.toFixed(1)}`, st: n.wind > 10 ? [T('Strong', 'Malakas', 'Kusog'), C.warn] : n.wind < 0.5 ? [T('Calm', 'Kalmado', 'Kalma'), ok] : [T('Breezy', 'Mahangin', 'Huyohoy'), ok], sp: ser('wind') },
      { ico: 'sun', f: true, dev: 'Pyranometer', name: T('Sunlight', 'Sikat ng araw', 'Init sa adlaw'), v: (n.sun > 0 ? Math.max(0, jit(n.sun, 15)) : 0).toFixed(0), u: 'W/m²',
        sub: `24h: ${d.rs.toFixed(1)} MJ/m²`, st: n.sun <= 0 ? [T('Night', 'Gabi', 'Gabii'), 'var(--muted)'] : n.sun > 600 ? [T('Sunny', 'Maaraw', 'Init'), C.watch] : [T('Cloudy', 'Maulap', 'Panganod'), C.sky], sp: ser('sun') },
      { ico: 'rain', f: true, dev: T('Rain gauge', 'Rain gauge', 'Rain gauge'), name: T('Rain (24 h)', 'Ulan (24 oras)', 'Ulan (24 ka oras)'), v: d.rain.toFixed(1), u: 'mm',
        sub: `${d.tips} tips × ${TF.station.MM_PER_TIP} mm`, st: d.rain > 30 ? [T('Heavy', 'Malakas', 'Kusog'), C.warn] : d.rain > 0 ? [T('Light rain', 'Mahinang ulan', 'Gamay nga ulan'), C.sky] : [T('No rain', 'Walang ulan', 'Walay ulan'), ok], sp: rainCum },
      { ico: 'drop', f: true, dev: 'Capacitive', name: T('Soil moisture', 'Basa ng lupa', 'Kabasa sa yuta'), v: jit(n.sm, .1).toFixed(1), u: '%',
        sub: `${T('Full', 'Puno', 'Puno')} ${TF.et.SOILS[S.irr.soil].fc * 100}% · ${T('Wilt', 'Lanta', 'Laya')} ${TF.et.SOILS[S.irr.soil].wp * 100}%`, st: smState, sp: ser('sm') },
      { ico: 'therm', f: false, dev: 'DS18B20', name: T('Soil temperature', 'Init ng lupa', 'Init sa yuta'), v: jit(n.st, .1).toFixed(1), u: '°C',
        sub: T('For planting advice', 'Para sa payo sa pagtanim', 'Para sa tambag sa pagtanom'), st: n.st > 35 ? [T('Too hot', 'Sobrang init', 'Init kaayo'), C.warn] : [N, ok], sp: ser('st') },
      { ico: 'ph', f: false, dev: 'PH-4502C', name: T('Soil pH', 'pH ng lupa', 'pH sa yuta'), v: jit(n.ph, .02).toFixed(1), u: '',
        sub: T('Best: 5.5 – 7.0', 'Pinakamainam: 5.5 – 7.0', 'Labing maayo: 5.5 – 7.0'),
        st: n.ph < 5.5 ? [T('Acidic — add lime', 'Maasim — lagyan ng apog', 'Aslom — butangi ug apog'), C.warn] : n.ph > 7.5 ? ['Alkaline', C.watch] : [T('Good', 'Maayos', 'Maayo'), ok], sp: ser('ph') }
    ];
    return tiles.map(s => `<div class="tile" style="--c:${s.st[1]}">
        <div class="lbl">${icon(s.ico)} <span class="grow">${s.name}</span>${s.f ? '<span class="fbadge">ƒ</span>' : ''}</div>
        <div class="val num">${s.v}<small>${s.u}</small></div><div class="st">${s.st[0]}</div>
        <div class="small muted num">${s.sub}</div>
        ${spark(s.sp, s.st[1])}<div class="dev">${s.dev}</div></div>`).join('');
  }

  const HAZARDS = [
    { k: 'flood', ico: 'wave', c: C.sky, name: { en: 'Flood', fil: 'Baha', ceb: 'Baha' } },
    { k: 'drought', ico: 'crack', c: C.soil, name: { en: 'Drought', fil: 'Tagtuyot', ceb: 'Hulaw' } },
    { k: 'heat', ico: 'therm', c: C.warn, name: { en: 'Heat', fil: 'Init', ceb: 'Kainit' } },
    { k: 'storm', ico: 'storm', c: '#6b5ca5', name: { en: 'Typhoon', fil: 'Bagyo', ceb: 'Bagyo' } },
    { k: 'pest', ico: 'leaf', c: C.ok, name: { en: 'Pests', fil: 'Peste', ceb: 'Peste' } },
    { k: 'other', ico: 'warn', c: C.watch, name: { en: 'Other', fil: 'Iba pa', ceb: 'Uban pa' } }
  ];
  const DMG = [
    { k: 'low', c: C.watch, name: { en: 'Partial\n<30%', fil: 'Bahagya\n<30%', ceb: 'Gamay\n<30%' } },
    { k: 'mid', c: C.warn, name: { en: 'Major\n30–70%', fil: 'Malaki\n30–70%', ceb: 'Dako\n30–70%' } },
    { k: 'high', c: C.danger, name: { en: 'Total\n>70%', fil: 'Lahat\n>70%', ceb: 'Tanan\n>70%' } }
  ];
  const CROPS = [
    { en: 'Corn', fil: 'Mais', ceb: 'Mais' }, { en: 'Rice', fil: 'Palay', ceb: 'Humay' },
    { en: 'Vegetables', fil: 'Gulay', ceb: 'Utanon' }, { en: 'Sweet potato', fil: 'Kamote', ceb: 'Kamote' },
    { en: 'Banana', fil: 'Saging', ceb: 'Saging' }
  ];

  function viewAlerts() {
    const list = alerts(), first = list.find(a => !a.real) || list[0];
    const sms = T(`ATIMANI WARNING: ${first.title} (Consolacion–Danao). ${first.todo[0]}. ${first.todo[1]}. -ATIMANI`,
                  `ATIMANI BABALA: ${first.title} (Consolacion–Danao). ${first.todo[0]}. ${first.todo[1]}. -ATIMANI`,
                  `ATIMANI PASIDAAN: ${first.title} (Consolacion–Danao). ${first.todo[0]}. ${first.todo[1]}. -ATIMANI`);
    const parts = Math.ceil(sms.length / 160);
    const steps = [T('Reported', 'Naiulat', 'Na-report'), T('Checked by MAO', 'Sinuri ng MAO', 'Gisusi sa MAO'), T('Aid received', 'Natanggap ang tulong', 'Nakadawat og tabang')];
    return `
      <div><div class="title">${T('Warnings', 'Babala', 'Pasidaan')}</div>
        <div class="subtitle">${T('Prepare before and recover after a hazard',
          'Maghanda bago at bumangon pagkatapos ng kalamidad',
          'Pag-andam sa dili pa ug human sa kalamidad')}</div></div>

      ${list.map(a => `<div class="card stripe" style="--c:${a.c}">${tag(!!a.real)}
        <div class="alert" style="--c:${a.c}"><div class="ico">${icon(a.ico)}</div>
          <div class="grow"><div class="level">${a.lvl}</div><h3>${a.title}</h3><p style="margin:4px 0 0" class="muted">${a.msg}</p>
          <div style="margin-top:8px;font-weight:700">${T('Do this:', 'Gawin ito:', 'Buhata:')}</div>
          <ul>${a.todo.map(x => `<li>${x}</li>`).join('')}</ul></div></div></div>`).join('')}

      <div class="card">
        ${tag(false)}
        <h2>${T('SMS to farmers', 'SMS sa mga magsasaka', 'SMS sa mga mag-uuma')}</h2>
        <div class="sms" style="margin-top:10px"><div class="from">ATIMANI · ${T('just now', 'ngayon lang', 'karon lang')}</div><div class="bubble">${sms}</div></div>
        <p class="small muted" style="margin:8px 0 10px">${sms.length} ${T('characters', 'titik', 'ka letra')} · ${parts} SMS</p>
        <button class="btn block" data-act="sms">${icon('send')} ${T('Send to 48 farmers', 'Ipadala sa 48 magsasaka', 'Ipadala sa 48 ka mag-uuma')}</button>
      </div>

      <div class="card" id="report">
        <h2>${T('Report crop damage', 'Mag-ulat ng pinsala', 'I-report ang kadaot')}</h2>
        <form id="dmgForm" style="display:grid;gap:14px;margin-top:12px">
          <div class="field"><span>${T('What caused it?', 'Ano ang sanhi?', 'Unsa ang hinungdan?')}</span>
            <div class="choice">${HAZARDS.map(h => `<button type="button" data-hz="${h.k}" style="--c:${h.c}" aria-pressed="${S.hazard === h.k}">${iconSized(h.ico, 24, 'display:block;margin:0 auto 4px')}${pick(h.name)}</button>`).join('')}</div></div>
          <div class="field"><span>${T('How bad is the damage?', 'Gaano kalala ang pinsala?', 'Unsa kadako ang kadaot?')}</span>
            <div class="choice">${DMG.map(l => `<button type="button" data-dmg="${l.k}" style="--c:${l.c};white-space:pre-line" aria-pressed="${S.dmg === l.k}">${pick(l.name)}</button>`).join('')}</div></div>
          <label class="field"><span>${T('Crop', 'Tanim', 'Tanom')}</span>
            <select name="crop">${CROPS.map((c, i) => `<option value="${i}">${pick(c)}</option>`).join('')}</select></label>
          <label class="field"><span>${T('Area affected (hectares)', 'Lawak na naapektuhan (ektarya)', 'Gidak-on nga naapektuhan (ektarya)')}</span>
            <input name="area" type="number" inputmode="decimal" min="0" step="0.05" value="${S.farm.ha}"></label>
          <label class="field"><span>${T('Photo (optional)', 'Larawan (opsyonal)', 'Litrato (kapilian)')}</span>
            <input name="photo" type="file" accept="image/*" capture="environment"></label>
          <button class="btn soil block" type="submit">${icon('send')} ${T('Send report', 'Ipadala ang ulat', 'Ipadala ang report')}</button>
        </form>
      </div>

      ${S.reports.length ? `<div class="card"><h2>${T('My reports', 'Aking mga ulat', 'Akong mga report')}</h2><div style="margin-top:6px">
        ${S.reports.map(r => {
          const h = HAZARDS.find(x => x.k === r.hz) || HAZARDS[5];
          return `<div class="report">${r.img ? `<img src="${r.img}" alt="">` : `<div style="width:52px;height:52px;border-radius:10px;display:grid;place-items:center;background:var(--paper);color:${h.c};flex:none">${icon(h.ico)}</div>`}
            <div class="grow"><b>${pick(h.name)} · ${pick(CROPS[r.crop] || CROPS[0])}</b><div class="small muted">${fmtLong(r.date)} · ${r.area} ha</div>
            <div class="steps">${steps.map((_, i) => `<i class="${i <= r.step ? 'on' : ''}"></i>`).join('')}</div>
            <div class="small" style="margin-top:2px;color:var(--ok);font-weight:700">${steps[r.step]}</div></div></div>`;
        }).join('')}</div></div>` : ''}`;
  }

  /* ================= MAP (Leaflet) ================= */
  let map, farmMarker, farmBox, accCircle, labels, overlay;
  const mapEl = document.createElement('div'); mapEl.id = 'map';
  const HZ_COLORS = { flood: '#2f6f98', drought: '#8a5a3b', heat: '#d86a1c' };

  function initMap() {
    if (map) return;
    const area = L.latLngBounds(TF.hz.BOUNDS);
    // The map is limited to the Consolacion–Danao area.
    map = L.map(mapEl, { zoomControl: false, maxBounds: area.pad(0.05), maxBoundsViscosity: 1, minZoom: 12 })
      .setView([S.farm.lat, S.farm.lon], 16);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 19, minZoom: 12, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' }).addTo(map);
    labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 19, minZoom: 12, opacity: 0.9 }).addTo(map);
    // Dim everything outside the study area so it is clear where the app works.
    const world = [[-90, -180], [-90, 180], [90, 180], [90, -180]];
    const b = TF.hz.BOUNDS, hole = [[b[0][0], b[0][1]], [b[0][0], b[1][1]], [b[1][0], b[1][1]], [b[1][0], b[0][1]]];
    L.polygon([world, hole], { stroke: false, fillColor: '#1d261d', fillOpacity: 0.45, interactive: false }).addTo(map);
    L.rectangle(area, { color: '#ffd84d', weight: 2, dashArray: '6 6', fill: false, interactive: false }).addTo(map);
    farmMarker = L.marker([S.farm.lat, S.farm.lon], { draggable: true, keyboard: true,
      icon: L.divIcon({ className: '', html: `<div style="color:#fff;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))">${iconSized('pin', 40, 'fill:#c0392b')}</div>`, iconSize: [40, 40], iconAnchor: [20, 38] })
    }).addTo(map);
    farmMarker.on('dragend', e => {
      const p = e.target.getLatLng();
      if (!setFarm(p.lat, p.lng, 'tap')) farmMarker.setLatLng([S.farm.lat, S.farm.lon]);
    });
    map.on('click', e => setFarm(e.latlng.lat, e.latlng.lng, 'tap'));
    drawBox();
  }

  function drawBox() {
    if (!map) return;
    const g = TF.sat.plot(S.farm.lat, S.farm.lon, S.farm.ha).geometry.coordinates[0].map(([x, y]) => [y, x]);
    if (farmBox) farmBox.setLatLngs(g);
    else farmBox = L.polygon(g, { color: '#ffd84d', weight: 3, fill: false, interactive: false }).addTo(map);
  }

  const outsideMsg = () => T('That spot is outside the Consolacion–Danao area.', 'Nasa labas ng Consolacion–Danao ang lugar na iyon.', 'Gawas na sa Consolacion–Danao ang maong dapit.');

  /* Move the farm. Returns false (and changes nothing) if the spot is outside the area. */
  function setFarm(lat, lon, src) {
    if (!TF.hz.inArea(lat, lon)) { toast(outsideMsg()); return false; }
    if (abort) abort.abort();
    S.farm = { ...S.farm, lat, lon, src };
    store.set('farm', S.farm);
    S.sat = null; S.satErr = null; S.satBusy = false;
    if (S.layer === 'ndvi') S.layer = 'photo';
    if (farmMarker) farmMarker.setLatLng([lat, lon]);
    drawBox();
    refreshOverlay();
    render();
    runHz();
    return true;
  }

  /* Hazards at the farm pin (real elevation + land-cover data). */
  let hzSeq = 0;
  async function runHz() {
    const seq = ++hzSeq, { lat, lon } = S.farm;
    S.hz = null; S.hzErr = false; S.hzBusy = true;
    if (S.view === 'farm') renderHzCard();
    try { const r = await TF.hz.assess(lat, lon); if (seq !== hzSeq) return; S.hz = r; }
    catch (e) { if (seq !== hzSeq) return; S.hzErr = true; }
    S.hzBusy = false;
    if (S.view === 'farm') renderHzCard();
  }
  function renderHzCard() { const el = $('#hzCard'); if (el) el.outerHTML = hzCard(); }

  function refreshOverlay() {
    if (!map) return;
    if (overlay) { map.removeLayer(overlay); overlay = null; }
    const id = S.sat && S.sat.latest.id;
    if (S.layer === 'ndvi' && id) overlay = L.tileLayer(TF.sat.ndviTiles(id), { maxZoom: 19, maxNativeZoom: 16, opacity: 0.85, attribution: 'Copernicus Sentinel-2 · Microsoft Planetary Computer' });
    if (S.layer in HZ_COLORS) {
      const attr = S.layer === 'heat' ? 'ESA WorldCover 2021' : 'Copernicus DEM GLO-30';
      overlay = L.layerGroup(TF.hz.layers(S.layer).map(l => L.tileLayer(l.url, { bounds: l.bounds, maxZoom: 19, maxNativeZoom: S.layer === 'heat' ? 15 : 13, attribution: attr })));
    }
    if (overlay) { overlay.addTo(map); labels.bringToFront(); }
    if (farmBox) farmBox.bringToFront();
  }

  function renderMapTools() {
    const wrap = mapEl.parentElement; if (!wrap) return;
    $$('.maptools,.legend', wrap).forEach(e => e.remove());
    const has = !!S.sat;
    const tools = [['photo', T('Photo', 'Larawan', 'Litrato')], ['ndvi', T('Greenness', 'Luntian', 'Kalunhaw')],
                   ['flood', pick(HAZARDS[0].name)], ['drought', pick(HAZARDS[1].name)], ['heat', pick(HAZARDS[2].name)]];
    const t = document.createElement('div'); t.className = 'maptools';
    t.innerHTML = tools.map(([k, n]) => `<button class="chip" data-layer="${k}" aria-pressed="${S.layer === k}" ${(!has && k === 'ndvi') ? 'disabled style="opacity:.5"' : ''}>${n}</button>`).join('');
    wrap.appendChild(t);
    const lg = document.createElement('div'); lg.className = 'legend';
    const sw = (c, txt) => `<div><span class="sw" style="background:${c};border-radius:3px"></span>${txt}</div>`;
    if (S.layer === 'ndvi' && has) lg.innerHTML = `<b>NDVI · ${fmtDate(S.sat.latest.date)}</b><div class="bar" style="margin:4px 0 2px"></div><div class="ends"><span>${T('Bare', 'Hubad', 'Hawan')}</span><span>${T('Green', 'Luntian', 'Lunhaw')}</span></div>`;
    else if (S.layer === 'flood') lg.innerHTML = `<b>${T('Low ground (flood-prone)', 'Mababang lupa (binabaha)', 'Ubos nga yuta (bahaon)')}</b>` +
      sw('rgba(8,69,148,.8)', T('below 5 m', 'mababa sa 5 m', 'ubos sa 5 m')) + sw('rgba(33,113,181,.7)', '5–10 m') + sw('rgba(107,174,214,.6)', '10–20 m');
    else if (S.layer === 'drought') lg.innerHTML = `<b>${T('Uplands (dry out faster)', 'Kabundukan (mabilis matuyo)', 'Kabukiran (dali mauga)')}</b>` +
      sw('rgba(214,170,110,.6)', '80–150 m') + sw('rgba(181,128,70,.7)', '150–300 m') + sw('rgba(138,90,59,.8)', T('above 300 m', 'higit 300 m', 'labaw 300 m'));
    else if (S.layer === 'heat') lg.innerHTML = `<b>${T('Built-up areas (hotter)', 'Mataong lugar (mas mainit)', 'Lugar nga daghang balay (mas init)')}</b>` +
      sw('rgba(216,106,28,.8)', T('houses, roads, buildings', 'bahay, kalsada, gusali', 'balay, dalan, building'));
    else lg.innerHTML = `<span style="color:#b58f00">▢</span> ${T('Your farm', 'Iyong bukid', 'Imong uma')} · ${S.farm.ha} ha · <span style="color:#b58f00">┅</span> Consolacion–Danao`;
    wrap.appendChild(lg);
  }

  function gps() {
    if (!('geolocation' in navigator)) return toast(T('This device has no GPS.', 'Walang GPS ang device na ito.', 'Walay GPS kining device.'));
    if (!window.isSecureContext) return toast(T('GPS only works on an https:// link.', 'Gumagana lang ang GPS sa https:// na link.', 'Ang GPS molihok ra sa https:// nga link.'));
    toast(T('Finding your location...', 'Hinahanap ang iyong lokasyon...', 'Gipangita ang imong lokasyon...'));
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude: la, longitude: lo, accuracy } = pos.coords;
      if (!setFarm(la, lo, 'gps')) return;
      map.setView([la, lo], 17);
      if (accCircle) map.removeLayer(accCircle);
      accCircle = L.circle([la, lo], { radius: accuracy, color: '#2f6f98', weight: 1, fillOpacity: 0.12, interactive: false }).addTo(map);
      const m = Math.round(accuracy);
      toast(T(`Found you! (±${m} m)`, `Nahanap ka! (±${m} m)`, `Nakit-an! (±${m} m)`));
    }, err => {
      toast(err.code === 1
        ? T('Location permission denied. Allow it in your browser settings.', 'Hindi pinayagan ang lokasyon. Payagan ito sa settings ng browser.', 'Wala gitugotan ang GPS. Tugoti sa settings sa browser.')
        : T('Could not get a location. Try outdoors.', 'Hindi makuha ang lokasyon. Subukan sa labas.', 'Wala makita ang lokasyon. Sulayi sa gawas.'));
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }

  let abort;
  async function runSat() {
    if (S.satBusy) return;
    const ctrl = abort = new AbortController();
    S.satBusy = true; S.satErr = null; S.satProg = 0.05; render();
    try {
      const res = await TF.sat.track(S.farm.lat, S.farm.lon, S.farm.ha, (d, n) => {
        S.satProg = 0.1 + 0.9 * (d / n);
        const bar = $('.progress i'); if (bar) bar.style.width = Math.round(S.satProg * 100) + '%';
      }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      S.sat = res; S.layer = 'ndvi';
    } catch (e) {
      if (ctrl.signal.aborted) return; // farm moved while loading
      S.satErr = e.message === 'ALL_CLOUDY'
        ? T('Every image in the last 6 months was cloudy over this spot. Try again later.', 'Maulap ang lahat ng larawan sa lugar na ito sa nakaraang 6 na buwan. Subukan muli mamaya.', 'Pulos panganod ang mga litrato niining dapita sulod sa 6 ka bulan. Sulayi pag-usab unya.')
        : e.message === 'NO_PASSES'
        ? T('No satellite images found for this spot.', 'Walang nakitang larawan ng satellite sa lugar na ito.', 'Walay litrato sa satellite niining dapita.')
        : T('No internet, or the satellite server is busy. Please try again.', 'Walang internet o abala ang satellite server. Subukan muli.', 'Walay internet o busy ang satellite server. Sulayi pag-usab.');
    }
    S.satBusy = false;
    render();
    refreshOverlay(); renderMapTools();
    if (S.sat) { const r = $('#view-farm .card.stripe'); r && r.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  /* ================= SHELL ================= */
  const VIEWS = { home: viewHome, farm: viewFarm, water: viewWater, sensor: viewSensor, alerts: viewAlerts };
  const NAV = [
    ['home', 'home', { en: 'Today', fil: 'Ngayon', ceb: 'Karon' }],
    ['farm', 'sat', { en: 'Farm', fil: 'Bukid', ceb: 'Uma' }],
    ['water', 'drop', { en: 'Water', fil: 'Dilig', ceb: 'Bisbis' }],
    ['sensor', 'chip', { en: 'Sensors', fil: 'Sensor', ceb: 'Sensor' }],
    ['alerts', 'bell', { en: 'Alerts', fil: 'Babala', ceb: 'Pasidaan' }]
  ];

  function render() {
    document.documentElement.lang = S.lang === 'fil' ? 'fil' : S.lang === 'ceb' ? 'ceb' : 'en';
    $$('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === S.lang));
    $('#nav').innerHTML = NAV.map(([k, ic, name]) => `<button data-go="${k}" ${S.view === k ? 'aria-current="page"' : ''}>${icon(ic)}<span>${pick(name)}</span>${k === 'alerts' ? `<span class="badge">${alerts().length}</span>` : ''}</button>`).join('');
    for (const k of Object.keys(VIEWS)) {
      const el = $('#view-' + k);
      el.hidden = k !== S.view;
      el.innerHTML = k === S.view ? VIEWS[k]() : '';
    }
    if (S.view === 'farm') {
      $('#mapslot').replaceWith(mapEl);
      initMap();
      requestAnimationFrame(() => map.invalidateSize());
      renderMapTools();
    }
  }

  function go(v, opts = {}) {
    S.view = v; render(); window.scrollTo(0, 0);
    if (opts.scroll) setTimeout(() => { const el = $('#' + opts.scroll); el && el.scrollIntoView({ behavior: 'smooth' }); }, 50);
    if (opts.autorun && !S.sat) runSat();
    history.replaceState(null, '', '#' + v);
  }

  let toastTimer;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  function resizeImage(file) {
    return new Promise(res => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = 160 / Math.max(img.width, img.height), c = document.createElement('canvas');
        c.width = img.width * k; c.height = img.height * k;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => res(null);
      img.src = url;
    });
  }

  /* ---------- events (one delegated listener) ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lang) { S.lang = b.dataset.lang; store.set('lang', S.lang); render(); return; }
    if (b.dataset.go) { go(b.dataset.go, { scroll: b.dataset.scroll, autorun: b.dataset.autorun }); return; }
    if (b.dataset.layer) {
      if (b.disabled) return;
      S.layer = b.dataset.layer; refreshOverlay(); renderMapTools();
      // Sentinel-2 pixels are 10 m, so zoom out a step to keep the picture readable.
      if (S.layer === 'ndvi' && map.getZoom() > 16) map.setZoom(16);
      if (S.layer in HZ_COLORS && map.getZoom() > 15) map.setZoom(15);
      return;
    }
    if (b.dataset.ha) {
      if (abort) abort.abort();
      S.farm.ha = +b.dataset.ha; store.set('farm', S.farm);
      S.sat = null; S.satBusy = false; S.satErr = null;
      if (S.layer === 'ndvi') S.layer = 'photo';
      drawBox(); refreshOverlay(); render(); return;
    }
    if (b.dataset.hz) { S.hazard = b.dataset.hz; $$('[data-hz]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    if (b.dataset.dmg) { S.dmg = b.dataset.dmg; $$('[data-dmg]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    if (b.dataset.src) { S.src = b.dataset.src; store.set('src', S.src); render(); return; }
    const act = b.dataset.act;
    if (act === 'gps') gps();
    if (act === 'run') runSat();
    if (act === 'settings') { S.showSettings = true; const el = $('#settings'); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
    if (act === 'hz') runHz();
    if (act === 'sms') toast(T('Sent to 48 farmers (demo)', 'Naipadala sa 48 magsasaka (demo)', 'Napadala sa 48 ka mag-uuma (demo)'));
  });

  /* Remember whether the calculation steps are shown or hidden. */
  document.addEventListener('toggle', e => {
    if (!e.target.classList || !e.target.classList.contains('solution')) return;
    if (e.target.classList.contains('settings')) S.showSettings = e.target.open;
    else { S.showSteps = e.target.open; store.set('showSteps', S.showSteps); }
    const t = e.target.querySelector('.toggle'); if (t) t.textContent = S.showSteps ? T('Hide', 'Itago', 'Tagoa') : T('Show', 'Ipakita', 'Ipakita');
  }, true);

  /* Farm settings on the Watering screen recalculate straight away. */
  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.irr; if (!k) return;
    let v = e.target.value;
    if (k === 'pump') v = Math.max(0.1, +v || 2);
    if (k === 'plant' && !v) return;
    S.irr = { ...S.irr, [k]: v }; store.set('irr', S.irr);
    const y = window.scrollY; render(); window.scrollTo(0, y);
  });

  document.addEventListener('submit', async e => {
    if (e.target.id === 'etForm') {
      e.preventDefault();
      const fd = new FormData(e.target), m = {};
      for (const k of ['tmax', 'tmin', 'rhmax', 'rhmin', 'u2', 'rs', 'rain', 'sm']) m[k] = parseFloat(fd.get(k));
      const bad = Object.values(m).some(v => !isFinite(v)) || m.tmin > m.tmax || m.rhmin > m.rhmax ||
        m.rhmax > 100 || m.rhmin < 0 || m.u2 < 0 || m.rs < 0 || m.rain < 0 || m.sm < 0 || m.sm > 100;
      if (bad) return toast(T('Check the numbers: lowest must not be higher than highest, humidity 0–100%.', 'Suriin ang numero: hindi dapat mas mataas ang pinakamababa sa pinakamataas; halumigmig 0–100%.', 'Susiha ang numero: ang pinakaubos dili molabaw sa pinakataas; kaumog 0–100%.'));
      S.manual = m; store.set('manual', m);
      const y = window.scrollY; render(); window.scrollTo(0, y);
      return toast(T('Calculated with your readings.', 'Nakuwenta gamit ang iyong readings.', 'Nakuwenta gamit ang imong readings.'));
    }
    if (e.target.id !== 'dmgForm') return;
    e.preventDefault();
    if (!S.hazard || !S.dmg) return toast(T('Choose the cause and how bad the damage is.', 'Piliin ang sanhi at kung gaano kalala ang pinsala.', 'Pilia ang hinungdan ug kadako sa kadaot.'));
    const fd = new FormData(e.target), file = fd.get('photo');
    const img = file && file.size ? await resizeImage(file) : null;
    S.reports.unshift({ hz: S.hazard, lvl: S.dmg, crop: +fd.get('crop'), area: +fd.get('area') || 0,
      date: new Date().toISOString().slice(0, 10), lat: S.farm.lat, lon: S.farm.lon, img, step: 0 });
    S.reports = S.reports.slice(0, 20);
    store.set('reports', S.reports);
    S.hazard = S.dmg = null;
    render();
    toast(T('Thank you! Your report was received.', 'Salamat! Natanggap ang iyong ulat.', 'Salamat! Nadawat ang imong report.'));
  });

  /* Sensor screen refreshes every 3 seconds (the simulated station logs every 10 minutes). */
  setInterval(() => {
    if (S.view !== 'sensor') return;
    const t = $('#sensorTiles'); if (t) t.innerHTML = sensorTiles();
  }, 3000);

  /* ---------- boot ---------- */
  const start = location.hash.slice(1);
  if (VIEWS[start]) S.view = start;
  if (!TF.hz.inArea(S.farm.lat, S.farm.lon)) { S.farm = { ...DEFAULT_FARM }; store.set('farm', S.farm); }
  render();
  runHz();
})();
