import { ARTWORK_BASE_IN, PRINT_AREA_IN } from '../../../shared/catalog';
import type { GarmentColorway, PlacementState, PresetArtwork, PrintSide, UploadedArtwork } from '../../../shared/types';
import { ArtworkGraphic } from './ArtworkGraphic';

interface GarmentCanvasProps {
  colorway: GarmentColorway;
  side: PrintSide;
  activePreset: PresetArtwork;
  upload: UploadedArtwork | null;
  placement: PlacementState;
  showPrintGuides?: boolean;
  className?: string;
}

/* Silhouette in a 460 × 540 box, matching the Figma "T-Shirt Silhouette" vector. */
const BODY =
  'L 366 28 L 460 100 L 424 196 L 370 170 L 370 522 Q 370 540 352 540 L 108 540 Q 90 540 90 522 L 90 170 L 36 196 L 0 100 L 94 28 Z';
const SILHOUETTE: Record<PrintSide, { body: string; collar: string }> = {
  Front: { body: `M 168 8 C 182 50 278 50 292 8 ${BODY}`, collar: 'M 162 6 C 177 58 283 58 298 6' },
  Back: { body: `M 168 8 C 182 24 278 24 292 8 ${BODY}`, collar: 'M 162 6 C 177 30 283 30 298 6' },
};

/* Print zone position inside the garment box (Figma: 220 × 280 at 120, 92). */
const ZONE = { left: 120 / 460, top: 92 / 540, width: 220 / 460, height: 280 / 540 };
const MM_PER_IN = 25.4;
const pct = (n: number) => `${n * 100}%`;

export function GarmentCanvas({
  colorway,
  side,
  activePreset,
  upload,
  placement,
  showPrintGuides = true,
  className = '',
}: GarmentCanvasProps) {
  const shape = SILHOUETTE[side];
  const s = placement.scale / 100;
  const artWidth = (ARTWORK_BASE_IN * s) / PRINT_AREA_IN.width; // share of zone width
  const artHeight = (ARTWORK_BASE_IN * s) / PRINT_AREA_IN.height; // share of zone height
  const left = 0.5 + placement.offsetX / MM_PER_IN / PRINT_AREA_IN.width;
  const top = 0.5 + placement.offsetY / MM_PER_IN / PRINT_AREA_IN.height;

  return (
    <figure
      className={`relative aspect-[460/540] w-full ${className}`}
      aria-label={`${colorway.name} ${side.toLowerCase()} view`}
    >
      <svg
        viewBox="0 -4 460 548"
        className="absolute inset-0 h-full w-full overflow-visible drop-shadow-[0_24px_48px_rgba(17,24,39,0.16)]"
        aria-hidden="true"
      >
        <path
          d={shape.body}
          fill={`var(--color-garment-${colorway.id}, ${colorway.hex})`}
          strokeLinejoin="round"
          className="motion-safe:transition-[fill] motion-safe:duration-[180ms] motion-safe:ease-out"
        />
        <path
          d={shape.collar}
          fill="none"
          stroke={colorway.isDarkFabric ? '#FFFFFF' : '#111827'}
          strokeOpacity={colorway.isDarkFabric ? 0.16 : 0.12}
          strokeWidth="7"
          strokeLinecap="round"
        />
      </svg>

      <div
        className={`absolute ${showPrintGuides ? 'border-[1.5px] border-dashed border-guide-print-area bg-guide-print-fill' : ''}`}
        style={{ left: pct(ZONE.left), top: pct(ZONE.top), width: pct(ZONE.width), height: pct(ZONE.height) }}
      >
        {showPrintGuides && (
          <>
            <span className="absolute top-1.5 left-2 rounded-[3px] bg-bg-surface/90 px-1 py-px text-[10px] font-medium text-guide-print-area" aria-hidden="true">
              12" × 16" · 300 DPI
            </span>
            {['-top-1 -left-1', '-top-1 -right-1', '-bottom-1 -left-1', '-bottom-1 -right-1'].map((pos) => (
              <span
                key={pos}
                aria-hidden="true"
                className={`absolute ${pos} size-2 rounded-[1.5px] border-[1.5px] border-guide-print-area bg-bg-surface`}
              />
            ))}
          </>
        )}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 motion-safe:transition-[left,top,width,height] motion-safe:duration-150"
          style={{ left: pct(left), top: pct(top), width: pct(artWidth), height: pct(artHeight) }}
        >
          <ArtworkGraphic preset={activePreset} upload={upload} colorway={colorway} />
        </div>
      </div>
    </figure>
  );
}
