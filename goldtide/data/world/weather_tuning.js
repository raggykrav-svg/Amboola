// Numeric look and gameplay effects for each weather preset in data/catalog/weather_presets.js (doc 3.8).
// cloud/rain/storm/haze/fog 0..1; grip multiplies tire grip; air=false grounds helicopters; span=false closes the Saffron Span.
// hours: [from, to] window when the forecast may pick it; weight: how often; dur: game hours [min, max]; blend: real seconds.
export const WEATHER_TUNING = {
  'weather.clear_hot': { cloud: 0.06, rain: 0, storm: 0, haze: 0.2, fog: 0, wind: 0.2, grip: 1, exposure: 1.06, weight: 3, hours: [9, 17], dur: [2, 5], blend: 120 },
  'weather.clear_mild': { cloud: 0.12, rain: 0, storm: 0, haze: 0, fog: 0, wind: 0.3, grip: 1, exposure: 1, weight: 2, hours: [0, 24], dur: [2, 6], blend: 120 },
  'weather.humid_haze': { cloud: 0.25, rain: 0, storm: 0, haze: 0.75, fog: 0.15, wind: 0.1, grip: 1, exposure: 1.02, weight: 1.5, hours: [8, 18], dur: [1.5, 4], blend: 150 },
  'weather.partly_cloudy': { cloud: 0.42, rain: 0, storm: 0, haze: 0.1, fog: 0, wind: 0.35, grip: 1, exposure: 1, weight: 4, hours: [0, 24], dur: [1.5, 5], blend: 120 },
  'weather.overcast': { cloud: 0.88, rain: 0, storm: 0.15, haze: 0.25, fog: 0.05, wind: 0.4, grip: 1, exposure: 0.92, weight: 1.5, hours: [0, 24], dur: [1, 4], blend: 150 },
  'weather.sea_breeze_clouds': { cloud: 0.62, rain: 0, storm: 0.1, haze: 0.1, fog: 0, wind: 0.6, grip: 1, exposure: 1, weight: 2.5, hours: [12, 18], dur: [1, 2.5], blend: 120 },
  'weather.light_rain': { cloud: 0.85, rain: 0.35, storm: 0.3, haze: 0.2, fog: 0.12, wind: 0.5, grip: 0.9, exposure: 0.92, weight: 1.5, hours: [0, 24], dur: [0.5, 1.5], blend: 90 },
  'weather.squall': { cloud: 0.97, rain: 0.9, storm: 0.72, haze: 0.3, fog: 0.3, wind: 0.95, grip: 0.8, exposure: 0.85, weight: 1.6, hours: [13, 19], dur: [0.25, 0.5], blend: 45, spanClose: true },
  'weather.thunder_storm': { cloud: 1, rain: 1, storm: 1, haze: 0.3, fog: 0.35, wind: 0.85, grip: 0.76, exposure: 0.8, weight: 0.8, hours: [14, 22], dur: [0.4, 1], blend: 60, lightning: true, air: false, spanClose: true },
  'weather.flood_king': { cloud: 0.55, rain: 0.15, storm: 0.1, haze: 0.1, fog: 0.05, wind: 0.4, grip: 0.92, exposure: 1, weight: 0.4, hours: [6, 20], dur: [1, 2], blend: 150, kingTide: 0.65 },
  'weather.fog_dawn': { cloud: 0.3, rain: 0, storm: 0, haze: 0.55, fog: 0.85, wind: 0.05, grip: 0.97, exposure: 1, weight: 2.5, hours: [4.5, 8.5], dur: [1, 2.5], blend: 120 },
  'weather.heat_advisory': { cloud: 0, rain: 0, storm: 0, haze: 0.55, fog: 0.05, wind: 0.05, grip: 0.98, exposure: 1.1, weight: 0.5, hours: [10, 17], dur: [2, 4], blend: 180 },
  'weather.wildfire_smoke': { cloud: 0.3, rain: 0, storm: 0.05, haze: 0.95, fog: 0.45, wind: 0.3, grip: 1, exposure: 0.95, weight: 0.25, hours: [9, 19], dur: [1, 3], blend: 180, air: false, tint: '#b48a5a' },
  'weather.post_storm': { cloud: 0.45, rain: 0, storm: 0, haze: 0, fog: 0, wind: 0.3, grip: 0.95, exposure: 1.04, weight: 0, hours: [0, 24], dur: [1, 2], blend: 120, wetStart: 0.6 },
  'weather.night_clear': { cloud: 0.1, rain: 0, storm: 0, haze: 0.05, fog: 0, wind: 0.2, grip: 1, exposure: 1, weight: 2, hours: [20, 5], dur: [2, 5], blend: 120 },
  'weather.night_rain': { cloud: 0.85, rain: 0.55, storm: 0.35, haze: 0.2, fog: 0.15, wind: 0.5, grip: 0.86, exposure: 0.95, weight: 1, hours: [20, 4], dur: [0.5, 1.5], blend: 90 },
};
