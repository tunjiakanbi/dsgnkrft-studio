import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { AssetRail } from './components/studio/AssetRail';
import { Button, RadioGroup, StatusPill } from './components/studio/controls';
import { GarmentCanvas } from './components/studio/GarmentCanvas';
import { Inspector } from './components/studio/Inspector';
import { MockupPreviewModal } from './components/studio/MockupPreviewModal';
import { DEFAULT_PLACEMENT, GARMENT, GARMENT_COLORWAYS, PRESET_ARTWORKS } from './data/studioPresets';
import { buildPrintSpec, downloadJson, getPrintReadiness } from './lib/printMath';
import type { GarmentColorId, PlacementState, PrintSide, SideDesign, UploadedArtwork } from './types/studio';

const SIDES: PrintSide[] = ['Front', 'Back'];
const initialDesigns: Record<PrintSide, SideDesign> = {
  Front: { presetId: PRESET_ARTWORKS[0].id, upload: null, placement: DEFAULT_PLACEMENT },
  Back: { presetId: PRESET_ARTWORKS[3].id, upload: null, placement: { ...DEFAULT_PLACEMENT, offsetY: 0 } },
};

export default function App() {
  const [colorId, setColorId] = useState<GarmentColorId>('vintage-black');
  const [side, setSide] = useState<PrintSide>('Front');
  const [designs, setDesigns] = useState(initialDesigns);
  const [previewOpen, setPreviewOpen] = useState(false);

  const colorway = GARMENT_COLORWAYS.find((c) => c.id === colorId)!;
  const design = designs[side];
  const preset = PRESET_ARTWORKS.find((p) => p.id === design.presetId) ?? PRESET_ARTWORKS[0];
  const readiness = useMemo(() => getPrintReadiness(design), [design]);

  // Release object URLs for uploads that are no longer used, and all of them on unmount.
  const liveUrls = useRef(new Set<string>());
  useEffect(() => {
    const current = new Set(SIDES.map((s) => designs[s].upload?.url).filter(Boolean) as string[]);
    liveUrls.current.forEach((url) => !current.has(url) && URL.revokeObjectURL(url));
    liveUrls.current = current;
  }, [designs]);
  useEffect(() => () => liveUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const updateSide = (patch: Partial<SideDesign>) =>
    setDesigns((d) => ({ ...d, [side]: { ...d[side], ...patch } }));
  const updatePlacement = (patch: Partial<PlacementState>) =>
    setDesigns((d) => ({ ...d, [side]: { ...d[side], placement: { ...d[side].placement, ...patch } } }));

  const exportSpec = () => {
    const date = new Date().toISOString().slice(0, 10);
    downloadJson(buildPrintSpec(colorway, designs), `dsgnkrft-print-spec-${colorway.id}-${date}.json`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg-canvas font-sans text-text-primary">
      <header className="relative flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline bg-bg-surface px-6 py-2.5 lg:h-14 lg:flex-nowrap lg:py-0">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-bold tracking-tight">dsgnkrft Studio</h1>
          <span className="rounded-full bg-bg-subtle px-2.5 py-1 text-xs font-medium text-text-secondary">
            {GARMENT.name} · {GARMENT.weightGsm} GSM
          </span>
        </div>

        <RadioGroup
          label="Print side"
          value={side}
          onChange={setSide}
          options={SIDES.map((s) => ({ value: s, label: `${s} side` }))}
          className="flex gap-0.5 rounded-lg bg-bg-subtle p-[3px] lg:absolute lg:left-1/2 lg:-translate-x-1/2"
          optionClassName={(checked) =>
            `rounded-md px-[18px] py-1.5 text-[13px] transition-colors ${
              checked
                ? 'bg-bg-surface font-semibold text-text-primary shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                : 'font-medium text-text-secondary hover:text-text-primary'
            }`
          }
          renderOption={(o) => o.value}
        />

        <div className="flex items-center gap-3">
          <StatusPill readiness={readiness} />
          <Button onClick={() => setPreviewOpen(true)}>
            <Eye aria-hidden="true" className="size-4" /> Preview Mockup
          </Button>
        </div>
      </header>

      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[260px_1fr_320px]">
        <AssetRail
          presetId={design.presetId}
          upload={design.upload}
          onSelectPreset={(presetId) => updateSide({ presetId, upload: null })}
          onUpload={(upload: UploadedArtwork) => updateSide({ upload })}
          onClearUpload={() => updateSide({ upload: null })}
        />

        <main className="order-first flex flex-col items-center justify-center gap-6 p-6 lg:order-none">
          <GarmentCanvas
            colorway={colorway}
            side={side}
            activePreset={preset}
            upload={design.upload}
            placement={design.placement}
            className="max-w-[460px]"
          />
          <p className="text-xs font-medium text-text-secondary">
            {side} · DTG {side === 'Front' ? 'chest' : 'back'} print · 12" × 16" safe area
          </p>
        </main>

        <Inspector
          colorway={colorway}
          onColorChange={setColorId}
          placement={design.placement}
          onPlacementChange={updatePlacement}
          readiness={readiness}
          preset={preset}
          upload={design.upload}
          onExport={exportSpec}
          side={side}
        />
      </div>

      <MockupPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        onExport={exportSpec}
        colorway={colorway}
        side={side}
        design={design}
        preset={preset}
        readiness={readiness}
      />
    </div>
  );
}
