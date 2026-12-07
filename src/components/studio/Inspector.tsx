import { AlignCenterHorizontal, AlignCenterVertical, Download } from 'lucide-react';
import { GARMENT, GARMENT_COLORWAYS, PLACEMENT_LIMITS, PRINT_AREA_IN } from '../../data/studioPresets';
import { formatMm } from '../../lib/printMath';
import type { GarmentColorId, GarmentColorway, PlacementState, PresetArtwork, PrintReadiness, PrintSide, UploadedArtwork } from '../../types/studio';
import { Button, RadioGroup, SliderRow, StatusPill } from './controls';

interface InspectorProps {
  colorway: GarmentColorway;
  onColorChange: (id: GarmentColorId) => void;
  placement: PlacementState;
  onPlacementChange: (patch: Partial<PlacementState>) => void;
  readiness: PrintReadiness;
  preset: PresetArtwork;
  upload: UploadedArtwork | null;
  onExport: () => void;
  side: PrintSide;
}

export function Inspector({
  colorway,
  onColorChange,
  placement,
  onPlacementChange,
  readiness,
  preset,
  upload,
  onExport,
  side,
}: InspectorProps) {
  const specs: [string, string][] = [
    ['Method', `${GARMENT.method} · ${side === 'Front' ? 'Front chest' : 'Upper back'}`],
    ['Print area', `${PRINT_AREA_IN.width}" × ${PRINT_AREA_IN.height}"`],
    ['Artwork', upload ? (upload.isVector ? 'Vector SVG' : `${upload.widthPx} × ${upload.heightPx} px`) : preset.dimensions],
    ['Printed size', `${readiness.printWidthIn.toFixed(1)}" × ${readiness.printHeightIn.toFixed(1)}"`],
    ['Resolution', `${readiness.effectiveDpi} DPI`],
    ['Fabric', `${GARMENT.fabric} · ${GARMENT.weightGsm} GSM`],
  ];

  return (
    <aside
      aria-label="Inspector"
      className="flex flex-col gap-6 border-border-hairline bg-bg-surface p-6 lg:border-l"
    >
      <section className="flex flex-col gap-3" aria-labelledby="garment-color-heading">
        <div className="flex items-center justify-between">
          <h2 id="garment-color-heading" className="text-[13px] font-semibold text-text-primary">
            Garment Color
          </h2>
          <span className="text-xs text-text-secondary">{colorway.name}</span>
        </div>
        <RadioGroup
          label="Garment color"
          value={colorway.id}
          onChange={onColorChange}
          options={GARMENT_COLORWAYS.map((c) => ({ value: c.id, label: c.name }))}
          className="flex gap-2.5"
          optionClassName={(checked) =>
            `rounded-full p-[3px] transition-shadow ${checked ? 'bg-bg-surface ring-2 ring-accent-primary' : ''}`
          }
          renderOption={(o) => (
            <span
              aria-hidden="true"
              className="block size-7 rounded-full border border-border-hairline"
              style={{ backgroundColor: `var(--color-garment-${o.value})` }}
            />
          )}
        />
      </section>

      <hr className="border-border-hairline" />

      <section className="flex flex-col gap-4" aria-labelledby="placement-heading">
        <h2 id="placement-heading" className="text-[13px] font-semibold text-text-primary">
          Placement
        </h2>
        <SliderRow
          id="artwork-scale"
          label="Artwork Scale"
          {...PLACEMENT_LIMITS.scale}
          value={placement.scale}
          format={(v) => `${v}%`}
          onChange={(scale) => onPlacementChange({ scale })}
        />
        <SliderRow
          id="horizontal-offset"
          label="Horizontal Offset"
          {...PLACEMENT_LIMITS.offsetX}
          value={placement.offsetX}
          format={formatMm}
          onChange={(offsetX) => onPlacementChange({ offsetX })}
        />
        <SliderRow
          id="vertical-offset"
          label="Vertical Offset"
          {...PLACEMENT_LIMITS.offsetY}
          value={placement.offsetY}
          format={formatMm}
          onChange={(offsetY) => onPlacementChange({ offsetY })}
        />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => onPlacementChange({ offsetX: 0 })} disabled={placement.offsetX === 0}>
            <AlignCenterVertical aria-hidden="true" className="size-4" /> Center X
          </Button>
          <Button variant="secondary" onClick={() => onPlacementChange({ offsetY: 0 })} disabled={placement.offsetY === 0}>
            <AlignCenterHorizontal aria-hidden="true" className="size-4" /> Center Y
          </Button>
        </div>
      </section>

      <hr className="border-border-hairline" />

      <section
        className="mt-auto flex flex-col gap-2.5 rounded-[10px] border border-border-hairline bg-bg-canvas p-4"
        aria-labelledby="print-specs-heading"
      >
        <div className="flex items-center justify-between">
          <h2 id="print-specs-heading" className="text-[13px] font-semibold text-text-primary">
            Print Specs
          </h2>
          <StatusPill readiness={readiness} size="sm" />
        </div>
        <dl className="flex flex-col gap-1.5">
          {specs.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 text-xs">
              <dt className="text-text-secondary">{k}</dt>
              <dd className="text-right font-medium text-text-primary">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Button onClick={onExport} className="w-full">
        <Download aria-hidden="true" className="size-4" /> Export Print Spec
      </Button>
    </aside>
  );
}
