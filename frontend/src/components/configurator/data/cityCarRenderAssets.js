import { TINTING_FARI } from './tinting';
// City Car: all artwork is aligned to the original 9000 x 5500 coordinate system.
// Source bounds exclude the separate 20px black strip at the top of the front PNG.
// Center both views on the visible vehicle, not on the transparent canvas.
export const CITY_CAR_CANVAS = { width: 9000, height: 5500 };
export const CITY_CAR_VIEW_BOX = {
  front: [124, 496, 8600, 4700],
  rear: [132, 680, 8600, 4700],
};

const root = '/assets/vehicles/city-car/v1';
const mask = (zone, view) => `${root}/masks/${zone}/${view}.png`;
export const CITY_CAR_MASKS = {
  cofano: { front: mask('cofano', 'front') },
  specchietti: { front: mask('specchietti', 'front'), rear: mask('specchietti', 'rear') },
  tetto: { front: mask('tetto', 'front'), rear: mask('tetto', 'rear') },
};
const tint = (zone, level) => ({
  front: `${root}/tint/${zone}/front/${level}.png`,
  rear: `${root}/tint/${zone}/rear/${level}.png`,
});
// VLT (visible light transmission), not percentage of darkening.
export const CITY_CAR_GLASS = { v5: tint('vetri', 5), v15: tint('vetri', 15), v20: tint('vetri', 20) };
// Original rear lamp PNGs: front/rear identify camera perspective, not lamp location.
// These and CITY_CAR_GLASS are composited directly with their original alpha, without recoloring.
export const CITY_CAR_LIGHTS = Object.fromEntries([25, 35, 50].map(n => [n, tint('fari', n)]));
const graphic = (id, views) => ({ id, views: Object.fromEntries(views.map(view => [view, `${root}/graphics/${id}/${view}.png`])) });
export const CITY_CAR_GRAPHICS = [
  ...Array.from({ length: 6 }, (_, i) => graphic(`side-${i+1}`, ['front', 'rear'])),
  ...['esagoni', 'pneumatico', 'stella', 'striscia-singola', 'striscia-doppia', 'doppia-striscia-lato'].map(id => graphic(id, ['front'])),
];
export const CITY_CAR_WHITE_BASE = {
  front: '/assets/vehicles/city-car/base/colors/Hatchback bianco.png',
  rear: '/assets/vehicles/city-car/base/colors/bianco-rear.png',
};

// A catalog color can use a single neutral mask instead of one PNG per color.
// Use catalog swatch hex values; on-screen color remains approximate. Special finishes need their own material renderer.
export function makeCityCarColorLayer(zoneId, view, hex) {
  const src = CITY_CAR_MASKS[zoneId]?.[view];
  return src && /^#[0-9a-f]{6}$/i.test(hex) ? { mask: src, hex, source: CITY_CAR_WHITE_BASE[view] } : null;
}

export function getCityCarWrapOverlays(zoneSelections = {}, view) {
  return ['cofano', 'tetto', 'specchietti'].flatMap(zoneId => {
    const variant = zoneSelections[zoneId];
    if (!variant) return [];
    // Legacy images remain the default until the verified 3M product catalog is connected.
    const layer = variant.renderMode === 'mask' ? makeCityCarColorLayer(zoneId, view, variant.hex) : variant.views?.[view];
    return layer ? [layer] : [];
  });
}

export function getCityCarGlassOverlays(tinting, view) {
  const glass = CITY_CAR_GLASS[tinting?.vetri]?.[view];
  const lightCode = TINTING_FARI.find(option => option.id === tinting?.fari)?.assetCode;
  const light = CITY_CAR_LIGHTS[lightCode]?.[view];
  return [glass, light].filter(Boolean);
}

// Approximate diffuse recoloring in sRGB. Source shading stays visible; not a calibrated film sample.
export function colorMatrixForHex(hex) {
  const channels = hex.match(/[0-9a-f]{2}/gi).map(c => parseInt(c, 16) / 255);
  return [...channels.map(c => [0.2126 * c, 0.7152 * c, 0.0722 * c, 0, 0].join(' ')), '0 0 0 1 0'].join(' ');
}
