import { ARTWORK_BASE_IN, TARGET_DPI } from './catalog.js';
import type {
  Garment,
  GarmentColorway,
  PresetArtwork,
  PrintReadiness,
  PrintSide,
  PrintSpec,
  PrintSpecSide,
  SideDesign,
  UploadedArtwork,
} from './types.js';
import { PRINT_SIDES } from './types.js';

const MM_PER_IN = 25.4;
const DEFAULT_AREA = { width: 12, height: 16 };

/** Printed size of the artwork, in inches, for the current scale. */
export function printedSizeIn(upload: UploadedArtwork | null, scale: number) {
  const box = ARTWORK_BASE_IN * (scale / 100);
  if (!upload || upload.widthPx === 0 || upload.heightPx === 0) return { width: box, height: box };
  const ratio = upload.widthPx / upload.heightPx;
  return ratio >= 1 ? { width: box, height: box / ratio } : { width: box * ratio, height: box };
}

export function getPrintReadiness(design: SideDesign, printArea = DEFAULT_AREA): PrintReadiness {
  const { upload, placement } = design;
  const size = printedSizeIn(upload, placement.scale);

  // Presets and SVG uploads are vector, so they print at full resolution at any scale.
  const effectiveDpi = !upload || upload.isVector ? TARGET_DPI : Math.floor(upload.widthPx / size.width);

  const cx = placement.offsetX / MM_PER_IN;
  const cy = placement.offsetY / MM_PER_IN;
  const withinSafeArea =
    Math.abs(cx) + size.width / 2 <= printArea.width / 2 + 0.001 &&
    Math.abs(cy) + size.height / 2 <= printArea.height / 2 + 0.001;

  const status = !withinSafeArea ? 'outside-safe-area' : effectiveDpi < TARGET_DPI ? 'low-dpi' : 'ready';
  return { status, effectiveDpi, printWidthIn: size.width, printHeightIn: size.height, withinSafeArea };
}

export function statusLabel(r: PrintReadiness): string {
  if (r.status === 'outside-safe-area') return 'Outside safe area';
  if (r.status === 'low-dpi') return `Low DPI · ${r.effectiveDpi}`;
  return '300 DPI Ready';
}

export const formatMm = (mm: number) => `${mm > 0 ? '+' : mm < 0 ? '−' : ''}${Math.abs(mm)} mm`;
const round = (n: number) => Math.round(n * 100) / 100;

function sideSpec(side: PrintSide, design: SideDesign, presets: PresetArtwork[], printArea: Garment['printAreaIn']): PrintSpecSide {
  const readiness = getPrintReadiness(design, printArea);
  const preset = presets.find((p) => p.id === design.presetId) ?? presets[0];
  const upload = design.upload;
  return {
    side,
    artwork: upload
      ? {
          source: 'upload',
          id: upload.id,
          fileName: upload.fileName,
          mimeType: upload.mimeType,
          url: upload.url,
          pixels: upload.isVector ? null : { width: upload.widthPx, height: upload.heightPx },
        }
      : { source: 'preset', id: preset.id, name: preset.name, dimensions: preset.dimensions },
    placement: {
      scalePercent: design.placement.scale,
      offsetXmm: design.placement.offsetX,
      offsetYmm: design.placement.offsetY,
      printedSizeIn: { width: round(readiness.printWidthIn), height: round(readiness.printHeightIn) },
    },
    readiness: {
      status: readiness.status,
      effectiveDpi: readiness.effectiveDpi,
      withinSafeArea: readiness.withinSafeArea,
    },
  };
}

export function buildPrintSpec(
  garment: Garment,
  colorway: GarmentColorway,
  sides: Record<PrintSide, SideDesign>,
  presets: PresetArtwork[],
  now = new Date(),
): PrintSpec {
  return {
    schema: 'dsgnkrft.print-spec/v1',
    generatedAt: now.toISOString(),
    garment: {
      id: garment.id,
      name: garment.name,
      fabric: garment.fabric,
      weightGsm: garment.weightGsm,
      colorway: { id: colorway.id, name: colorway.name, hex: colorway.hex },
    },
    method: garment.method,
    printArea: {
      widthIn: garment.printAreaIn.width,
      heightIn: garment.printAreaIn.height,
      targetDpi: TARGET_DPI,
      canvasPx: { width: garment.printAreaIn.width * TARGET_DPI, height: garment.printAreaIn.height * TARGET_DPI },
    },
    sides: PRINT_SIDES.map((s) => sideSpec(s, sides[s], presets, garment.printAreaIn)),
  };
}

export const specIsPrintReady = (spec: PrintSpec) => spec.sides.every((s) => s.readiness.status === 'ready');
