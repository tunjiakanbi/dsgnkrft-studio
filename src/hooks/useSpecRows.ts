import type { Studio } from './useStudio';

/** Label/value rows for the Print Specs card, list and grid. */
export function useSpecRows(studio: Studio): [string, string][] {
  const { design, preset, readiness, side, garment } = studio;
  const upload = design.upload;
  return [
    ['Method', `${garment.method} · ${side === 'Front' ? 'Front chest' : 'Upper back'}`],
    ['Print area', `${garment.printAreaIn.width}" × ${garment.printAreaIn.height}"`],
    ['Artwork', upload ? (upload.isVector ? 'Vector SVG' : `${upload.widthPx} × ${upload.heightPx} px`) : preset.dimensions],
    ['Printed size', `${readiness.printWidthIn.toFixed(1)}" × ${readiness.printHeightIn.toFixed(1)}"`],
    ['Resolution', `${readiness.effectiveDpi} DPI`],
    ['Fabric', `${garment.fabric} · ${garment.weightGsm} GSM`],
  ];
}
