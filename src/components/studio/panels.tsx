import { useId, useState, type DragEvent } from 'react';
import { AlignCenterHorizontal, AlignCenterVertical, Check, Download, LoaderCircle, Save, Upload, X } from 'lucide-react';
import { PLACEMENT_LIMITS } from '../../../shared/catalog';
import { checkFile } from '../../api/client';
import { useSpecRows } from '../../hooks/useSpecRows';
import type { Studio } from '../../hooks/useStudio';
import { formatMm } from '../../../shared/printMath';
import { ArtworkGraphic } from './ArtworkGraphic';
import { Button, RadioGroup, SectionLabel, SliderRow } from './controls';

/* ---------- Upload ---------- */
export function UploadDropzone({ studio, compact = false }: { studio: Studio; compact?: boolean }) {
  const inputId = useId();
  const hintId = useId();
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const upload = studio.design.upload;

  const [progress, setProgress] = useState<number | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file || progress !== null) return;
    const problem = checkFile(file);
    if (problem) return setError(problem);
    setError(null);
    setProgress(0);
    try {
      await studio.uploadArtwork(file, (p) => setProgress(Math.round(p)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProgress(null);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void handleFile(e.dataTransfer.files[0]);
  };

  return (
    <div className="flex flex-col gap-3">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer rounded-[10px] border border-dashed transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-guide-print-area ${
          compact ? 'items-center gap-3 px-3.5 py-3' : 'flex-col items-center gap-1.5 px-4 py-5 text-center'
        } ${dragging ? 'border-guide-print-area bg-guide-print-fill' : 'border-text-muted bg-bg-canvas hover:bg-bg-subtle'}`}
      >
        <span
          className={`grid shrink-0 place-items-center rounded-full border border-border-hairline bg-bg-surface ${compact ? 'size-9' : 'mb-1 size-8'}`}
        >
          {progress === null ? (
            <Upload aria-hidden="true" className="size-4 text-text-primary" />
          ) : (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-guide-print-area" />
          )}
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-text-primary">
            {progress === null ? 'Upload Artwork' : `Uploading… ${progress}%`}
          </span>
          <span id={hintId} className="text-[11px] text-text-secondary">
            PNG / SVG · up to 50 MB{compact ? ' · tap or drop' : ''}
          </span>
        </span>
        <input
          id={inputId}
          type="file"
          accept=".png,.svg,image/png,image/svg+xml"
          aria-describedby={hintId}
          disabled={progress !== null}
          className="sr-only"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      <span role="status" className="sr-only">
        {progress !== null ? `Uploading ${progress}%` : ''}
      </span>
      <p role="alert" className="text-xs text-text-primary empty:hidden">
        {error}
      </p>
      {upload && (
        <div className="flex items-center gap-3 rounded-[10px] border-2 border-guide-print-area bg-bg-canvas p-2">
          <img src={upload.url} alt="" className="size-10 rounded-md bg-bg-surface object-contain" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-text-primary">{upload.fileName}</p>
            <p className="text-[11px] text-text-secondary">
              {upload.isVector ? 'Vector (SVG)' : `${upload.widthPx} × ${upload.heightPx} px`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => studio.updateSide({ upload: null })}
            aria-label={`Remove ${upload.fileName}`}
            className="grid size-8 place-items-center rounded-md text-text-secondary hover:bg-bg-subtle"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Presets ---------- */
export function PresetPicker({ studio, columns }: { studio: Studio; columns: 2 | 4 }) {
  const { design } = studio;
  return (
    <div className="flex flex-col gap-3">
      <SectionLabel as="h3">Preset graphics</SectionLabel>
      <ul className={`grid gap-2.5 ${columns === 4 ? 'grid-cols-4' : 'grid-cols-2 gap-3'}`}>
        {studio.catalog.presets.map((preset) => {
          const active = !design.upload && preset.id === design.presetId;
          return (
            <li key={preset.id}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => studio.updateSide({ presetId: preset.id, upload: null })}
                className={`grid aspect-square w-full place-items-center rounded-[10px] bg-bg-canvas p-[17%] transition-colors hover:bg-bg-subtle ${
                  active ? 'outline-2 -outline-offset-2 outline-guide-print-area' : 'border border-border-hairline'
                }`}
              >
                <ArtworkGraphic preset={preset} upload={null} className="size-full" />
                <span className="sr-only">{preset.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- Garment color ---------- */
export function ColorPicker({ studio, showFabric = false }: { studio: Studio; showFabric?: boolean }) {
  const headingId = useId();
  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId}>
      <div className="flex items-center justify-between">
        <h2 id={headingId} className="text-[13px] font-semibold text-text-primary">
          Garment Color
        </h2>
        <span className="text-xs text-text-secondary">{studio.colorway.name}</span>
      </div>
      <RadioGroup
        label="Garment color"
        value={studio.colorway.id}
        onChange={studio.setColorId}
        options={studio.catalog.colorways.map((c) => ({ value: c.id, label: c.name }))}
        className="flex flex-wrap gap-2.5 max-md:gap-3.5"
        optionClassName={(checked) =>
          `rounded-full p-[3px] transition-shadow ${checked ? 'bg-bg-surface ring-2 ring-accent-primary' : ''}`
        }
        renderOption={(o) => (
          <span
            aria-hidden="true"
            className="block size-7 rounded-full border border-border-hairline max-md:size-8"
            style={{ backgroundColor: `var(--color-garment-${o.value}, ${studio.catalog.colorways.find((c) => c.id === o.value)?.hex})` }}
          />
        )}
      />
      {showFabric && (
        <p className="text-xs text-text-secondary">
          {studio.garment.fabric} · {studio.garment.weightGsm} GSM · {studio.garment.method} print
        </p>
      )}
    </section>
  );
}

/* ---------- Placement ---------- */
export function PlacementControls({ studio, showHeading = true }: { studio: Studio; showHeading?: boolean }) {
  const headingId = useId();
  const { placement } = studio.design;
  const set = studio.updatePlacement;
  return (
    <section className="flex flex-col gap-4" aria-labelledby={showHeading ? headingId : undefined} aria-label={showHeading ? undefined : 'Placement'}>
      {showHeading && (
        <h2 id={headingId} className="text-[13px] font-semibold text-text-primary">
          Placement
        </h2>
      )}
      <SliderRow
        label="Artwork Scale"
        {...PLACEMENT_LIMITS.scale}
        value={placement.scale}
        format={(v) => `${v}%`}
        onChange={(scale) => set({ scale })}
      />
      <SliderRow
        label="Horizontal Offset"
        {...PLACEMENT_LIMITS.offsetX}
        value={placement.offsetX}
        format={formatMm}
        onChange={(offsetX) => set({ offsetX })}
      />
      <SliderRow
        label="Vertical Offset"
        {...PLACEMENT_LIMITS.offsetY}
        value={placement.offsetY}
        format={formatMm}
        onChange={(offsetY) => set({ offsetY })}
      />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => set({ offsetX: 0 })} disabled={placement.offsetX === 0}>
          <AlignCenterVertical aria-hidden="true" className="size-4" /> Center X
        </Button>
        <Button variant="secondary" onClick={() => set({ offsetY: 0 })} disabled={placement.offsetY === 0}>
          <AlignCenterHorizontal aria-hidden="true" className="size-4" /> Center Y
        </Button>
      </div>
    </section>
  );
}

/* ---------- Print specs ---------- */
export function SpecList({ studio, layout = 'list' }: { studio: Studio; layout?: 'list' | 'grid' }) {
  const rows = useSpecRows(studio);
  if (layout === 'grid')
    return (
      <dl className="grid flex-1 grid-cols-3 gap-x-5 gap-y-2.5">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[11px] text-text-secondary">{k}</dt>
            <dd className="text-xs font-medium text-text-primary">{v}</dd>
          </div>
        ))}
      </dl>
    );
  return (
    <dl className="flex flex-col gap-1.5 max-md:gap-2.5">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 text-xs max-md:text-[13px]">
          <dt className="text-text-secondary">{k}</dt>
          <dd className="text-right font-medium text-text-primary">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ExportButton({ studio, className = '' }: { studio: Studio; className?: string }) {
  const busy = studio.busy === 'export';
  return (
    <Button onClick={studio.exportSpec} disabled={busy} aria-busy={busy} className={className}>
      {busy ? (
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        <Download aria-hidden="true" className="size-4" />
      )}
      Export Print Spec
    </Button>
  );
}

export function SaveButton({ studio, className = '', compact = false }: { studio: Studio; className?: string; compact?: boolean }) {
  const busy = studio.busy === 'save';
  const saved = !studio.dirty;
  return (
    <Button
      variant="secondary"
      onClick={() => void studio.saveDesign()}
      disabled={busy || saved}
      aria-busy={busy}
      className={className}
    >
      {busy ? (
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
      ) : saved ? (
        <Check aria-hidden="true" className="size-4 text-status-success" />
      ) : (
        <Save aria-hidden="true" className="size-4" />
      )}
      {compact ? (saved ? 'Saved' : 'Save') : saved ? 'Saved' : studio.current ? 'Save changes' : 'Save design'}
    </Button>
  );
}
