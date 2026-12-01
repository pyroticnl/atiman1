# ATIMANI — Climate-smart farm monitoring (prototype)

A simple, farmer-friendly prototype for farms from **Consolacion to Danao City, Cebu**
(Consolacion, Liloan, Compostela, Danao), made for the research paper
*"Agricultural vulnerability to extreme climate conditions."*
Language can be switched at any time: **Filipino · English · Bisaya** (top-right).

## What is real, what is simulated, what is sample

| Screen | Paper solution | Status |
|---|---|---|
| **Farm / Bukid / Uma** | 1. GIS hazard mapping + satellite monitoring | **REAL** — GPS, Sentinel-2 greenness (NDVI), flood / drought / heat estimate at the pin |
| **Water / Dilig / Bisbis** | 2. Smart irrigation | **REAL formula** (FAO-56 Penman–Monteith, validated) fed by **simulated** sensor readings — or your own typed readings |
| **Sensors** | 3. IoT soil & weather station | **Simulated** readings shaped like a real Cebu day, for the group's exact equipment |
| Alerts / Babala / Pasidaan | 4. Early warning & recovery | Sample warnings + SMS preview; damage reports save on the phone; a real "less green" warning appears if the satellite sees a drop |

Cards are labelled **Live data**, **Simulated sensors**, **Your readings** or **Sample**.

## 1. Satellite greenness (Farm screen)

GPS (or tap / drag the pin) → choose farm size → **Check greenness**. The app searches the last
6 months of **ESA Sentinel-2 L2A** images (10 m) via **Microsoft Planetary Computer** (free, no key),
keeps the clearest image per 8-day window, skips passes where clouds cover > 30 % of the farm (SCL
mask) and reports the farm's median **NDVI = (B08 − B04) / (B08 + B04 − 2000)** (the −2000 removes
Sentinel-2's +1000 offset since 2022).

| NDVI | Shown as |
|---|---|
| < 0.05 | Water / flooded |
| 0.05 – 0.2 | Bare soil / no crop |
| 0.2 – 0.4 | Thin — young or stressed |
| 0.4 – 0.6 | Good greenness |
| ≥ 0.6 | Very green and healthy |

## 2. Hazards at the farm (Farm screen)

The map is **limited to Consolacion–Danao** (10.35–10.60 °N, 123.84–124.07 °E); spots outside are
refused. Wherever the pin is placed, the app reads real data at that spot:

- **Copernicus DEM GLO-30** (30 m elevation; two 1° tiles because the coast lies on 124 °E)
- **ESA WorldCover 2021** (10 m land cover)

| Hazard | Index based on | Map layer |
|---|---|---|
| Flood | Low elevation (≤ 5 / 10 / 20 / 40 m), flat ground, sea/river/wetland within ~1 km | Land below 5, 10, 20 m |
| Drought | Upland elevation (≥ 30 / 80 / 150 / 300 m), steep slope (> 60 m relief within ~300 m) | Land above 80, 150, 300 m |
| Heat | Share of built-up land within ~1 km; lowland vs upland | Built-up areas |

Levels: Low < 25, Moderate < 50, High < 75, Very high ≥ 75 (0–100 index).
This is a transparent research **index, not an official hazard map** — compare with MGB geohazard
maps / Project NOAH and PAGASA. The DEM is a surface model (includes trees/buildings), so ground
under dense trees or towns can read a few metres high.

## 3. Smart irrigation (Water screen) — how the answer is reached

The calculation steps are **optional**: tap **Show / Ipakita** under "How we got this answer".

1. **Read the sensors (24 h):** Tmax/Tmin, RHmax/RHmin (SHT31 + DS3231 clock), mean wind u₂
   (anemometer, 2 m), sunlight Rs in MJ/m² (pyranometer, Σ W/m² × seconds ÷ 10⁶), rain
   (tipping bucket, tips × 0.64 mm), soil moisture θ (capacitive).
2. **ET₀ — FAO-56 Penman–Monteith (eq. 6)** with every intermediate value shown (P, γ, Δ, es, ea, Ra,
   Rso, Rns, Rnl, Rn, G = 0).
3. **ETc = Kc × ET₀**, Kc from the crop and days after planting (FAO-56 Kc curve).
4. **Effective rain:** showers ≤ 5 mm ignored, 80 % of larger rain counted (adjustable assumption).
5. **Soil check:** TAW = 1000 (θfc − θwp) Zr, RAW = p × TAW, depletion Dr = 1000 (θfc − θ) Zr.
   Water when Dr ≥ RAW; otherwise days left ≈ (RAW − Dr) ÷ ETc.
6. **Amount:** depth ÷ irrigation efficiency (drip 90 %, sprinkler 75 %, furrow/hose 60 %);
   litres = mm × area (1 mm on 1 m² = 1 L); pump hours = litres ÷ pump L/s.

### What the farmer sees (Watering screen)

1. **When to water** — "Next watering: Sat, 5 Dec · in 4 days · early morning, 6–9 AM" (or "Water today",
   or "Don't water — soil is too wet"), with a soil-water bar and the orange "water before here" line.
2. **How much each time** — litres **per plant** (with buckets of 10 L), litres for the **whole farm**
   (and 200 L drums), and **how long to run the pump**.
3. **This week** — 7-day strip; water days are marked with the amount, then "about every N days".
4. **Why? See the calculation** (hidden until tapped) and **My farm settings** (hidden until tapped).

Planning rule: water on the morning of the day the soil would pass the safe level (RAW) by evening;
each time give back what the crop used, at most 25 mm so it soaks in; repeat when the soil reaches
that level again. Litres per plant = mm × area per plant (typical spacing, e.g. corn 75 × 25 cm).

Farm settings (crop, planting date, soil, method, pump flow) change the answer instantly.
**Type my readings** lets you enter real measurements (e.g. from the station's LCD) instead.

**Validation:** `node test/validate-et.js` checks the engine against **FAO-56 Example 18**
(Brussels, 6 July) — es, ea, Δ, γ, Ra, Rso, Rns, Rnl, Rn and ET₀ all match (ET₀ 3.88 vs 3.9).

## Connecting the real station later

`assets/js/station.js` produces simulated 10-minute readings. Replace `TF.station.log()` with
readings from the ESP32 (same field names: `at, rh, wind, sun, rain, sm, st, ph`) — nothing else
in the app has to change.

## Running it

GPS only works on **https://** or **localhost**. Easiest: **GitHub Pages**
(upload the files → Settings → Pages → Deploy from branch `main`, root).
Locally: `python3 -m http.server 8000` → http://localhost:8000.
`dist/atimani.html` is the whole app in one file (rebuild with `node build.js`); it still needs
internet for maps and satellite data.

## Files

```
index.html                 page shell + language switch
assets/css/app.css         design (phone first, big buttons, traffic-light colours)
assets/js/satellite.js     REAL: Sentinel-2 search, cloud check, farm NDVI, map tiles
assets/js/hazards.js       REAL: flood / drought / heat index from DEM + WorldCover, area limits
assets/js/et.js            FAO-56 Penman–Monteith, Kc, soil water balance, irrigation decision
assets/js/station.js       SIMULATED weather & soil station (replace with the real device)
assets/js/app.js           screens, GPS, map, translations (Filipino / English / Bisaya)
assets/vendor/leaflet/     Leaflet 1.9.4 map library (BSD-2 licence)
test/validate-et.js        formula check against FAO-56 Example 18
dist/atimani.html        single-file build
build.js                   makes the single-file build
```

## Limitations (for the paper)

- The high-resolution "Photo" map is Esri's basemap mosaic, taken months to years ago (e.g. Tilhaong
  Feb 2026, Danao city Apr 2025); recent changes such as new buildings may not appear. Sentinel-2
  greenness is recent (every few days) but only 10 m sharp.
- NDVI shows greenness, not the cause of a problem — a drop means "go and check the field".
- Small farms (< ~0.25 ha) cover only a few 10 m pixels; rainy-season clouds leave gaps of weeks.
- Hazard levels are an elevation/land-cover index, not official MGB/PAGASA hazard maps.
- Sensor readings are simulated until the station is built; warnings and SMS are samples.
- Effective-rain rule and crop parameters are textbook values — calibrate them in the field.
- Bisaya and Filipino text should be checked by a native speaker.

## Data credits

Contains modified Copernicus Sentinel data and Copernicus DEM (ESA), ESA WorldCover 2021, accessed via
Microsoft Planetary Computer. Imagery © Esri, Maxar, Earthstar Geographics. Map library: Leaflet.
Allen, R.G., Pereira, L.S., Raes, D., Smith, M. (1998). FAO Irrigation and Drainage Paper 56.
