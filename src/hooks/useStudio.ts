import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PLACEMENT, GARMENT_COLORWAYS, PRESET_ARTWORKS } from '../data/studioPresets';
import { buildPrintSpec, downloadJson, getPrintReadiness } from '../lib/printMath';
import type { GarmentColorId, PlacementState, PrintSide, SideDesign } from '../types/studio';

export const SIDES: PrintSide[] = ['Front', 'Back'];

const initialDesigns: Record<PrintSide, SideDesign> = {
  Front: { presetId: PRESET_ARTWORKS[0].id, upload: null, placement: DEFAULT_PLACEMENT },
  Back: { presetId: PRESET_ARTWORKS[3].id, upload: null, placement: { ...DEFAULT_PLACEMENT, offsetY: 0 } },
};

/** All customizer state, shared by the mobile, tablet and desktop layouts. */
export function useStudio() {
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

  return {
    colorway,
    setColorId,
    side,
    setSide,
    design,
    preset,
    readiness,
    updateSide,
    updatePlacement,
    exportSpec,
    previewOpen,
    openPreview: () => setPreviewOpen(true),
    closePreview: () => setPreviewOpen(false),
  };
}

export type Studio = ReturnType<typeof useStudio>;
