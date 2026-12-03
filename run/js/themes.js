// Day / Dusk / Night looks for the run replay. Adapted from the GoSG Bus 3D map (bus/live/js/themes.js):
// recolours the OpenFreeMap "liberty" layers in place; `ribbon` colours the route.

export const THEMES = {
  dusk: {
    bg: '#232838', water: '#16324a', park: '#22352c', wood: '#1f3328', landuse: '#262b3b',
    road: '#3f465c', major: '#4d5068', casing: '#191d29', path: '#3d4458', building: '#525d88', building2d: '#2c3244', aeroway: '#2a3043',
    text: '#d9d3e6', halo: '#1b2030', route: '#ffb04a', network: '#ffae5c',
    light: { anchor: 'map', color: '#ffe0c4', intensity: 0.34, position: [1.5, 225, 58] },
    sky: { 'sky-color': '#27315f', 'horizon-color': '#f0956a', 'fog-color': '#3b3552', 'sky-horizon-blend': 0.55, 'horizon-fog-blend': 0.75, 'fog-ground-blend': 0.7, 'atmosphere-blend': 0.6 },
    ribbon: { c0: '#ffb04a', c1: '#ff4d8d', hot: '#fff3d6', additive: true, ui: 'dark' },
    three: { hemiSky: '#fff1e6', hemiGround: '#5a6078', hemiI: 2.1, sunColor: '#ffc896', sunI: 1.5, busGlow: 0.04, glow: '#ffc46b', tree: 0.55 },
  },
  day: {
    bg: '#eeebe3', water: '#9ccfe2', park: '#cfe3bd', wood: '#bcd9a8', landuse: '#e7e3d8',
    road: '#ffffff', major: '#fff3c9', casing: '#d6d0c2', path: '#ffffff', building: '#e8e3da', building2d: '#ddd6ca',
    text: '#4a4a4a', halo: '#ffffff', route: '#ff7a1a', network: '#1f8a4c',
    light: { anchor: 'map', color: '#ffffff', intensity: 0.45, position: [1.4, 210, 35] },
    sky: { 'sky-color': '#a9d3f5', 'horizon-color': '#f3efe6', 'fog-color': '#eeebe3', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85 },
    ribbon: { c0: '#ff6a00', c1: '#e8175d', hot: '#ffd23f', additive: false, ui: 'light' },
    three: { hemiSky: '#ffffff', hemiGround: '#a39f90', hemiI: 1.6, sunColor: '#fff6e5', sunI: 1.9, busGlow: 0, glow: '#1f8a4c' },
  },
  night: {
    bg: '#141a24', water: '#0c2131', park: '#17261d', wood: '#15231a', landuse: '#171d28',
    road: '#2f3746', major: '#4b4636', casing: '#0e131b', building: '#333b4a', building2d: '#1f2531', path: '#3a4252',
    text: '#b8c4d8', halo: '#121a28', route: '#ffb02e', network: '#ffb02e',
    light: { anchor: 'map', color: '#c9d2e6', intensity: 0.3, position: [1.4, 200, 40] },
    sky: { 'sky-color': '#0a1020', 'horizon-color': '#24304a', 'fog-color': '#121a28', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85 },
    ribbon: { c0: '#33e6ff', c1: '#b26bff', hot: '#ffffff', additive: true, ui: 'dark' },
    three: { hemiSky: '#8aa0d8', hemiGround: '#1a1f2a', hemiI: 0.9, sunColor: '#b8c8ff', sunI: 0.7, busGlow: 0.22, glow: '#ffc46b', tree: 0.6 },
  },
};

export function applyTheme(map, name) {
  const t = THEMES[name];
  const set = (id, prop, value) => { try { map.setPaintProperty(id, prop, value); } catch {} };
  for (const layer of map.getStyle().layers) {
    const { id, type } = layer;
    if (id.startsWith('run-')) continue;
    if (type === 'background') set(id, 'background-color', t.bg);
    else if (id === 'water') set(id, 'fill-color', t.water);
    else if (id === 'park') set(id, 'fill-color', t.park);
    else if (id === 'park_outline') set(id, 'line-color', t.park);
    else if (id.startsWith('landcover_wood') || id.startsWith('landcover_grass')) set(id, 'fill-color', t.wood);
    else if (id.startsWith('landuse')) set(id, 'fill-color', t.landuse);
    else if (id === 'building') set(id, 'fill-color', t.building2d);
    else if (id === 'aeroway_fill') set(id, 'fill-color', t.aeroway || t.landuse);
    else if (id.startsWith('aeroway_')) set(id, 'line-color', t.aeroway ? t.road : t.landuse);
    else if (id === 'building-3d') {
      set(id, 'fill-extrusion-color', t.building);
      set(id, 'fill-extrusion-opacity', name === 'night' ? 0.95 : 0.92);
    } else if (type === 'line' && /^(road|bridge|tunnel)_/.test(id) && id.includes('path')) {
      set(id, 'line-color', t.path);
    } else if (type === 'line' && /^(road|bridge|tunnel)_/.test(id) && !id.includes('rail')) {
      const color = id.includes('casing') ? t.casing : /motorway|trunk_primary/.test(id) ? t.major : t.road;
      set(id, 'line-color', color);
    } else if (type === 'symbol') {
      set(id, 'text-color', t.text);
      set(id, 'text-halo-color', t.halo);
    }
  }
  try { map.setLight(t.light); } catch {}
  try { map.setSky(t.sky); } catch {}
  return t;
}
