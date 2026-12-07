import { useEffect, useRef } from 'react';
import { Download, X } from 'lucide-react';
import { GARMENT, PRINT_AREA_IN } from '../../data/studioPresets';
import { formatMm } from '../../lib/printMath';
import type { GarmentColorway, PresetArtwork, PrintReadiness, PrintSide, SideDesign } from '../../types/studio';
import { GarmentCanvas } from './GarmentCanvas';
import { Button, StatusPill } from './controls';

interface MockupPreviewModalProps {
  open: boolean;
  onClose: () => void;
  onExport: () => void;
  colorway: GarmentColorway;
  side: PrintSide;
  design: SideDesign;
  preset: PresetArtwork;
  readiness: PrintReadiness;
}

/** Native <dialog> gives us a focus trap, Escape to close and an inert background. */
export function MockupPreviewModal({
  open,
  onClose,
  onExport,
  colorway,
  side,
  design,
  preset,
  readiness,
}: MockupPreviewModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const details: [string, string][] = [
    ['Garment', GARMENT.name],
    ['Colorway', colorway.name],
    ['Placement', `${side} · ${design.placement.scale}% · ${formatMm(design.placement.offsetY)} vertical`],
    ['Print area', `${PRINT_AREA_IN.width}" × ${PRINT_AREA_IN.height}"`],
    ['Artwork', design.upload ? design.upload.fileName : `${preset.name} · ${preset.dimensions}`],
  ];

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="mockup-title"
      aria-describedby="mockup-subtitle"
      className="m-auto w-[min(760px,calc(100vw-2rem))] max-h-[calc(100vh-2rem)] overflow-auto rounded-xl bg-bg-surface p-0 text-text-primary shadow-[0_24px_48px_rgba(17,24,39,0.16)] backdrop:bg-text-primary/45"
    >
      <div className="flex flex-col gap-5 p-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 id="mockup-title" className="text-lg font-semibold">
              Mockup Preview
            </h2>
            <p id="mockup-subtitle" className="text-[13px] text-text-secondary">
              {GARMENT.name} · {colorway.name} · {side}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="grid size-8 place-items-center rounded-lg bg-bg-subtle text-text-secondary hover:bg-border-hairline"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>

        <div className="grid gap-6 md:grid-cols-[420px_1fr]">
          <div className="grid place-items-center rounded-xl bg-bg-canvas px-10 py-8">
            <GarmentCanvas
              colorway={colorway}
              side={side}
              activePreset={preset}
              upload={design.upload}
              placement={design.placement}
              showPrintGuides={false}
              className="max-w-[340px]"
            />
          </div>

          <div className="flex flex-col gap-4">
            <div className="self-start">
              <StatusPill readiness={readiness} />
            </div>
            <dl className="flex flex-col gap-3">
              {details.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-text-secondary">{k}</dt>
                  <dd className="text-[13px] font-medium break-words">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-auto flex flex-col gap-2 pt-2">
              <Button onClick={onExport}>
                <Download aria-hidden="true" className="size-4" /> Export Print Spec
              </Button>
              <Button variant="secondary" onClick={onClose} autoFocus>
                Back to Editor
              </Button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
