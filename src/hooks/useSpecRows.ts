import { GARMENT, PRINT_AREA_IN } from '../data/studioPresets';
import type { Studio } from './useStudio';

/** Label/value rows for the Print Specs card, list and grid. */
export function useSpecRows(studio: Studio): [string, string][] {
  const { design, preset, readiness, side } = studio;
  const upload = design.upload;
  return [
    ['Method', `${GARMENT.method} · ${side === 'Front' ? 'Front chest' : 'Upper back'}`],
    ['Print area', `${PRINT_AREA_IN.width}" × ${PRINT_AREA_IN.height}"`],
    ['Artwork', upload ? (upload.isVector ? 'Vector SVG' : `${upload.widthPx} × ${upload.heightPx} px`) : preset.dimensions],
    ['Printed size', `${readiness.printWidthIn.toFixed(1)}" × ${readiness.printHeightIn.toFixed(1)}"`],
    ['Resolution', `${readiness.effectiveDpi} DPI`],
    ['Fabric', `${GARMENT.fabric} · ${GARMENT.weightGsm} GSM`],
  ];
}
