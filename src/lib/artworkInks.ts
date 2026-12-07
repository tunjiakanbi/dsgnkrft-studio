import type { GarmentColorway } from '../../shared/types';

/** Ink colors that keep artwork legible on light and dark fabrics. */
export function artworkInks(colorway?: GarmentColorway) {
  const dark = colorway?.isDarkFabric ?? false;
  const ink = dark ? 'var(--color-garment-off-white)' : 'var(--color-text-primary)';
  const accent =
    colorway?.id === 'terracotta' ? 'var(--color-garment-vintage-black)' : 'var(--color-garment-terracotta)';
  const subtle = dark ? '#E5E7EB' : accent;
  return { ink, accent, subtle };
}
