import { useId, useState, type DragEvent } from 'react';
import { Upload, X } from 'lucide-react';
import { PRESET_ARTWORKS } from '../../data/studioPresets';
import type { UploadedArtwork } from '../../types/studio';
import { ArtworkGraphic } from './ArtworkGraphic';
import { SectionLabel } from './controls';

const ACCEPTED = ['image/png', 'image/svg+xml'];
const MAX_BYTES = 50 * 1024 * 1024;

function readArtwork(file: File): Promise<UploadedArtwork> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () =>
      resolve({
        url,
        fileName: file.name,
        mimeType: file.type,
        widthPx: img.naturalWidth,
        heightPx: img.naturalHeight,
        isVector: file.type === 'image/svg+xml',
      });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file could not be read as an image.'));
    };
    img.src = url;
  });
}

interface AssetRailProps {
  presetId: string;
  upload: UploadedArtwork | null;
  onSelectPreset: (id: string) => void;
  onUpload: (artwork: UploadedArtwork) => void;
  onClearUpload: () => void;
}

export function AssetRail({ presetId, upload, onSelectPreset, onUpload, onClearUpload }: AssetRailProps) {
  const inputId = useId();
  const hintId = useId();
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) return setError('Use a PNG or SVG file.');
    if (file.size > MAX_BYTES) return setError('Files must be 50 MB or smaller.');
    try {
      onUpload(await readArtwork(file));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void handleFile(e.dataTransfer.files[0]);
  };

  return (
    <aside
      aria-label="Artwork"
      className="flex flex-col gap-4 border-border-hairline bg-bg-surface p-5 lg:border-r"
    >
      <SectionLabel>Artwork</SectionLabel>

      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-[10px] border border-dashed px-4 py-5 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-guide-print-area ${
          dragging ? 'border-guide-print-area bg-guide-print-fill' : 'border-text-muted bg-bg-canvas hover:bg-bg-subtle'
        }`}
      >
        <span className="mb-1 grid size-8 place-items-center rounded-full border border-border-hairline bg-bg-surface">
          <Upload aria-hidden="true" className="size-4 text-text-primary" />
        </span>
        <span className="text-[13px] font-semibold text-text-primary">Upload Artwork</span>
        <span id={hintId} className="text-[11px] text-text-secondary">
          PNG / SVG · up to 50 MB
        </span>
        <input
          id={inputId}
          type="file"
          accept=".png,.svg,image/png,image/svg+xml"
          aria-describedby={hintId}
          className="sr-only"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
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
            onClick={onClearUpload}
            aria-label={`Remove ${upload.fileName}`}
            className="grid size-7 place-items-center rounded-md text-text-secondary hover:bg-bg-subtle"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      <SectionLabel>Preset graphics</SectionLabel>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
        {PRESET_ARTWORKS.map((preset) => {
          const active = !upload && preset.id === presetId;
          return (
            <li key={preset.id}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelectPreset(preset.id)}
                className={`flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[10px] bg-bg-canvas p-3 transition-colors hover:bg-bg-subtle ${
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
    </aside>
  );
}
