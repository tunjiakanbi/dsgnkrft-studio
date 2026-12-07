import type { Catalog, Garment, GarmentColorway, PlacementState, PresetArtwork } from './types.js';

/*
 * The starting catalog. The API seeds these rows into Postgres and serves them from there,
 * so new garments, colorways or presets can be added in the database without a code change.
 * The React app also bundles this copy to render instantly before the API answers.
 */

export const GARMENTS: Garment[] = [
  {
    id: 'heavyweight-tee',
    name: 'Heavyweight Tee',
    fabric: 'Heavyweight cotton',
    weightGsm: 240,
    method: 'DTG',
    printAreaIn: { width: 12, height: 16 },
  },
];

export const GARMENT_COLORWAYS: GarmentColorway[] = [
  { id: 'vintage-black', name: 'Vintage Black', hex: '#18181B', isDarkFabric: true },
  { id: 'off-white', name: 'Off-White', hex: '#FAF9F6', isDarkFabric: false },
  { id: 'heather-ash', name: 'Heather Ash', hex: '#D1D5DB', isDarkFabric: false },
  { id: 'forest-olive', name: 'Forest Olive', hex: '#2F3E34', isDarkFabric: true },
  { id: 'terracotta', name: 'Terracotta', hex: '#B4533C', isDarkFabric: true },
];

export const PRESET_ARTWORKS: PresetArtwork[] = [
  { id: 'dsgn-crest', name: 'DSGN KRFT Crest', dimensions: '3600 × 4800 px', dpi: 300, type: 'crest' },
  { id: 'studio-arch', name: 'Studio 2026 Arch', dimensions: '3600 × 4800 px', dpi: 300, type: 'arch' },
  { id: 'geo-badge', name: 'Geometric Stamp', dimensions: '3600 × 4800 px', dpi: 300, type: 'grid' },
  { id: 'dk-monogram', name: 'DK Heavy Monogram', dimensions: '3600 × 4800 px', dpi: 300, type: 'monogram' },
];

export const DEFAULT_CATALOG: Catalog = { garments: GARMENTS, colorways: GARMENT_COLORWAYS, presets: PRESET_ARTWORKS };

/** The garment the editor shows. */
export const GARMENT = GARMENTS[0];

/** DTG chest print area, in inches. */
export const PRINT_AREA_IN = GARMENT.printAreaIn;
export const TARGET_DPI = 300;
/** Width of the artwork box at 100% scale, in inches (square box). */
export const ARTWORK_BASE_IN = 8;

export const PLACEMENT_LIMITS = {
  scale: { min: 50, max: 125, step: 1 },
  offsetX: { min: -30, max: 30, step: 1 },
  offsetY: { min: -30, max: 35, step: 1 },
} as const;

export const DEFAULT_PLACEMENT: PlacementState = { scale: 100, offsetX: 0, offsetY: 12 };

/** Upload rules, checked in the browser and again by the API. */
export const UPLOAD_RULES = {
  maxBytes: 50 * 1024 * 1024,
  mimeTypes: ['image/png', 'image/svg+xml'] as const,
};
