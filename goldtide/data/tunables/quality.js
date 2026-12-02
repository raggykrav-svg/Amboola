// Graphics presets (doc 7.5, 10.3). 'mid' is the documented target; 'low' must stay readable in rain at dusk.
// If a system is too expensive, reduce simulation radius before visual quality (doc 1.7) - peds/traffic counts live here.
export const QUALITY = {
  low: { name: 'low', pixelRatio: 0.75, shadows: 'low', bloom: false, antialias: false, drawDistance: 1300, propDistance: 520, rainDrops: 1600, peds: 24, traffic: 16, parked: 14, simRadius: 150 },
  mid: { name: 'mid', pixelRatio: 1.0, shadows: 'mid', bloom: true, antialias: true, drawDistance: 2100, propDistance: 820, rainDrops: 3600, peds: 44, traffic: 28, parked: 24, simRadius: 190 },
  high: { name: 'high', pixelRatio: 1.5, shadows: 'high', bloom: true, antialias: true, drawDistance: 2900, propDistance: 1100, rainDrops: 6000, peds: 64, traffic: 40, parked: 34, simRadius: 230 },
};
export function autoQuality() {
  const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  if (mobile) return cores >= 8 ? 'mid' : 'low';
  return cores >= 8 ? 'high' : 'mid';
}
