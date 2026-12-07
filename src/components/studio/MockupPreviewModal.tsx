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
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(760px,calc(100vw-2rem))] overflow-auto rounded-xl bg-bg-surface p-0 text-text-primary shadow-[0_24px_48px_rgba(17,24,39,0.16)] backdrop:bg-text-primary/45 md:max-lg:w-[640px] max-md:h-dvh max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:rounded-none"
    >
      <div className="flex min-h-full flex-col gap-5 p-6 max-md:p-0">
        <header className="flex items-start justify-between gap-4 max-md:items-center max-md:border-b max-md:border-border-hairline max-md:px-4 max-md:py-2.5">
          <div>
            <h2 id="mockup-title" className="text-lg font-semibold max-md:text-base">
              Mockup Preview
            </h2>
            <p id="mockup-subtitle" className="text-[13px] text-text-secondary max-md:sr-only">
              {GARMENT.name} · {colorway.name} · {side}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="grid size-8 place-items-center rounded-lg max-md:size-9 bg-bg-subtle text-text-secondary hover:bg-border-hairline"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>

        <div className="grid flex-1 gap-6 max-md:grid-rows-[auto_1fr] max-md:gap-0 md:grid-cols-[300px_1fr] lg:grid-cols-[420px_1fr]">
          <div className="grid place-items-center rounded-xl bg-bg-canvas px-10 py-8 max-md:rounded-none max-md:px-12 max-md:py-6 md:max-lg:px-5 md:max-lg:py-7">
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

          <div className="flex flex-col gap-4 max-md:border-t max-md:border-border-hairline max-md:px-5 max-md:pt-5 max-md:pb-[max(1.75rem,env(safe-area-inset-bottom))]">
            <div className="self-start">
              <StatusPill readiness={readiness} />
            </div>
            <dl className="flex flex-col gap-3 max-md:grid max-md:grid-cols-2 max-md:gap-x-4">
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
