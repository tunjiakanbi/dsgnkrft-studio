import {
  ARTWORK_BASE_IN,
  GARMENT,
  PRESET_ARTWORKS,
  PRINT_AREA_IN,
  TARGET_DPI,
} from '../data/studioPresets';
import type {
  GarmentColorway,
  PrintReadiness,
  PrintSide,
  SideDesign,
  UploadedArtwork,
} from '../types/studio';

const MM_PER_IN = 25.4;

/** Printed size of the artwork, in inches, for the current scale. */
export function printedSizeIn(upload: UploadedArtwork | null, scale: number) {
  const box = ARTWORK_BASE_IN * (scale / 100);
  if (!upload || upload.widthPx === 0 || upload.heightPx === 0) return { width: box, height: box };
  const ratio = upload.widthPx / upload.heightPx;
  return ratio >= 1 ? { width: box, height: box / ratio } : { width: box * ratio, height: box };
}

export function getPrintReadiness(design: SideDesign): PrintReadiness {
  const { upload, placement } = design;
  const size = printedSizeIn(upload, placement.scale);

  // Presets and SVG uploads are vector, so they print at full resolution at any scale.
  const effectiveDpi =
    !upload || upload.isVector ? TARGET_DPI : Math.floor(upload.widthPx / size.width);

  const cx = placement.offsetX / MM_PER_IN;
  const cy = placement.offsetY / MM_PER_IN;
  const withinSafeArea =
    Math.abs(cx) + size.width / 2 <= PRINT_AREA_IN.width / 2 + 0.001 &&
    Math.abs(cy) + size.height / 2 <= PRINT_AREA_IN.height / 2 + 0.001;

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

function sideSpec(side: PrintSide, design: SideDesign) {
  const readiness = getPrintReadiness(design);
  const preset = PRESET_ARTWORKS.find((p) => p.id === design.presetId);
  return {
    side,
    artwork: design.upload
      ? {
          source: 'upload',
          fileName: design.upload.fileName,
          mimeType: design.upload.mimeType,
          pixels: design.upload.isVector ? null : { width: design.upload.widthPx, height: design.upload.heightPx },
        }
      : { source: 'preset', id: preset?.id, name: preset?.name, dimensions: preset?.dimensions },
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

export function buildPrintSpec(colorway: GarmentColorway, designs: Record<PrintSide, SideDesign>) {
  return {
    schema: 'dsgnkrft.print-spec/v1',
    generatedAt: new Date().toISOString(),
    garment: {
      name: GARMENT.name,
      fabric: GARMENT.fabric,
      weightGsm: GARMENT.weightGsm,
      colorway: { id: colorway.id, name: colorway.name, hex: colorway.hex },
    },
    method: GARMENT.method,
    printArea: {
      widthIn: PRINT_AREA_IN.width,
      heightIn: PRINT_AREA_IN.height,
      targetDpi: TARGET_DPI,
      canvasPx: { width: PRINT_AREA_IN.width * TARGET_DPI, height: PRINT_AREA_IN.height * TARGET_DPI },
    },
    sides: (['Front', 'Back'] as const).map((s) => sideSpec(s, designs[s])),
  };
}

export function downloadJson(data: unknown, fileName: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
