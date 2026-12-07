import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Eye, FolderOpen } from 'lucide-react';
import { SIDES, type Studio } from '../../hooks/useStudio';
import { Button, RadioGroup, SectionLabel, StatusPill } from './controls';
import { GarmentCanvas } from './GarmentCanvas';
import { ColorPicker, ExportButton, PlacementControls, PresetPicker, SaveButton, SpecList, UploadDropzone } from './panels';

/* ---------- Shared pieces ---------- */
/** Brand plus the name of the design being edited and whether it has unsaved changes. */
function Brand({ studio, showDesign = true }: { studio: Studio; showDesign?: boolean }) {
  const name = studio.current?.name ?? 'Untitled design';
  return (
    <div className="flex min-w-0 items-center gap-3">
      <h1 className="shrink-0 text-base font-bold tracking-tight">dsgnkrft Studio</h1>
      {showDesign && (
        <span className="flex min-w-0 items-center gap-2 rounded-full bg-bg-subtle px-2.5 py-1 text-xs">
          <span className="truncate font-medium text-text-primary">{name}</span>
          <span className="shrink-0 text-text-secondary" aria-live="polite">
            {studio.dirty ? '· Unsaved' : '· Saved'}
          </span>
        </span>
      )}
    </div>
  );
}

function LibraryButton({ studio, iconOnly = false }: { studio: Studio; iconOnly?: boolean }) {
  return (
    <Button
      variant="secondary"
      onClick={studio.openLibrary}
      aria-haspopup="dialog"
      aria-label={iconOnly ? 'My Designs' : undefined}
      className={iconOnly ? 'px-2.5' : ''}
    >
      <FolderOpen aria-hidden="true" className="size-4" />
      {!iconOnly && 'My Designs'}
    </Button>
  );
}

function SideToggle({ studio, className = '' }: { studio: Studio; className?: string }) {
  return (
    <RadioGroup
      label="Print side"
      value={studio.side}
      onChange={studio.setSide}
      options={SIDES.map((s) => ({ value: s, label: `${s} side` }))}
      className={`flex gap-0.5 rounded-lg bg-bg-subtle p-[3px] ${className}`}
      optionClassName={(checked) =>
        `rounded-md px-[18px] py-1.5 text-[13px] transition-colors ${
          checked
            ? 'bg-bg-surface font-semibold text-text-primary shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
            : 'font-medium text-text-secondary hover:text-text-primary'
        }`
      }
      renderOption={(o) => o.value}
    />
  );
}

function Stage({ studio, className, caption = true }: { studio: Studio; className: string; caption?: boolean }) {
  return (
    <>
      <GarmentCanvas
        colorway={studio.colorway}
        side={studio.side}
        activePreset={studio.preset}
        upload={studio.design.upload}
        placement={studio.design.placement}
        className={className}
      />
      {caption && (
        <p className="text-xs font-medium text-text-secondary">
          {studio.side} · DTG {studio.side === 'Front' ? 'chest' : 'back'} print · 12" × 16" safe area
        </p>
      )}
    </>
  );
}

function PreviewButton({ studio, label = 'Preview Mockup' }: { studio: Studio; label?: string }) {
  return (
    <Button onClick={studio.openPreview} aria-haspopup="dialog">
      <Eye aria-hidden="true" className="size-4" /> {label}
    </Button>
  );
}

function PrintSpecsCard({ studio }: { studio: Studio }) {
  const headingId = useId();
  return (
    <section
      className="flex flex-col gap-2.5 rounded-[10px] border border-border-hairline bg-bg-canvas p-4"
      aria-labelledby={headingId}
    >
      <div className="flex items-center justify-between">
        <h2 id={headingId} className="text-[13px] font-semibold text-text-primary">
          Print Specs
        </h2>
        <StatusPill readiness={studio.readiness} size="sm" />
      </div>
      <SpecList studio={studio} />
    </section>
  );
}

/* ---------- Desktop (≥ 1024px): three columns ---------- */
export function DesktopWorkspace({ studio }: { studio: Studio }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-border-hairline bg-bg-surface px-6">
        <Brand studio={studio} />
        <SideToggle studio={studio} />
        <div className="flex items-center justify-end gap-2.5">
          <span className="max-xl:hidden">
            <StatusPill readiness={studio.readiness} />
          </span>
          <LibraryButton studio={studio} iconOnly />
          <SaveButton studio={studio} compact />
          <PreviewButton studio={studio} />
        </div>
      </header>
      <div className="grid flex-1 grid-cols-[260px_1fr_320px]">
        <aside aria-label="Artwork" className="flex flex-col gap-4 border-r border-border-hairline bg-bg-surface p-5">
          <SectionLabel>Artwork</SectionLabel>
          <UploadDropzone studio={studio} />
          <PresetPicker studio={studio} columns={2} />
        </aside>
        <main className="flex flex-col items-center justify-center gap-6 p-6">
          <Stage studio={studio} className="max-w-[460px]" />
        </main>
        <aside aria-label="Inspector" className="flex flex-col gap-6 border-l border-border-hairline bg-bg-surface p-6">
          <ColorPicker studio={studio} />
          <hr className="border-border-hairline" />
          <PlacementControls studio={studio} />
          <hr className="border-border-hairline" />
          <div className="mt-auto flex flex-col gap-6">
            <PrintSpecsCard studio={studio} />
            <ExportButton studio={studio} className="w-full" />
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ---------- Tablet (768–1023px): stage on top, two-column panel below ---------- */
export function TabletWorkspace({ studio }: { studio: Studio }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center justify-between gap-4 border-b border-border-hairline bg-bg-surface px-6">
        <Brand studio={studio} />
        <div className="flex shrink-0 items-center gap-2.5">
          <LibraryButton studio={studio} iconOnly />
          <SaveButton studio={studio} compact />
          <PreviewButton studio={studio} />
        </div>
      </header>
      <main className="flex flex-col items-center gap-5 px-6 pt-5 pb-6">
        <SideToggle studio={studio} />
        <Stage studio={studio} className="max-w-[368px]" />
      </main>
      <section aria-label="Controls" className="flex flex-col gap-6 border-t border-border-hairline bg-bg-surface p-6">
        <div className="grid grid-cols-2 gap-8">
          <div className="flex flex-col gap-3.5">
            <SectionLabel>Artwork</SectionLabel>
            <UploadDropzone studio={studio} compact />
            <PresetPicker studio={studio} columns={4} />
          </div>
          <div className="flex flex-col gap-4">
            <ColorPicker studio={studio} />
            <hr className="border-border-hairline" />
            <PlacementControls studio={studio} />
          </div>
        </div>
        <section
          aria-label="Print specs"
          className="flex items-center gap-6 rounded-[10px] border border-border-hairline bg-bg-canvas px-5 py-4"
        >
          <div className="flex flex-col gap-2">
            <h2 className="text-[13px] font-semibold text-text-primary">Print Specs</h2>
            <StatusPill readiness={studio.readiness} size="sm" />
          </div>
          <SpecList studio={studio} layout="grid" />
          <ExportButton studio={studio} />
        </section>
      </section>
    </div>
  );
}

/* ---------- Mobile (< 768px): stage plus a tabbed bottom sheet ---------- */
const TABS = ['Color', 'Artwork', 'Placement', 'Specs'] as const;
type Tab = (typeof TABS)[number];

export function MobileWorkspace({ studio }: { studio: Studio }) {
  const [tab, setTab] = useState<Tab>('Color');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();

  // Arrow keys, Home and End move between tabs, as in the ARIA tabs pattern.
  const onKeyDown = (e: KeyboardEvent) => {
    const i = TABS.indexOf(tab);
    const next =
      e.key === 'ArrowRight' ? (i + 1) % TABS.length
      : e.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? TABS.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next]);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-14 items-center justify-between gap-2 border-b border-border-hairline bg-bg-surface px-4">
        <Brand studio={studio} showDesign={false} />
        <div className="flex items-center gap-2">
          <LibraryButton studio={studio} iconOnly />
          <PreviewButton studio={studio} label="Preview" />
        </div>
      </header>
      <div className="flex items-center justify-between px-4 py-2.5">
        <SideToggle studio={studio} />
        <StatusPill readiness={studio.readiness} size="sm" />
      </div>
      <main className="flex flex-1 items-start justify-center px-4 pt-1 pb-6">
        <Stage studio={studio} className="max-w-[276px]" caption={false} />
      </main>

      <section
        aria-label="Customize"
        className="sticky bottom-0 flex flex-col rounded-t-[20px] bg-bg-surface pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(17,24,39,0.1)]"
      >
        <span aria-hidden="true" className="mx-auto h-1 w-9 rounded-full bg-border-hairline" />
        <div role="tablist" aria-label="Customize" onKeyDown={onKeyDown} className="flex border-b border-border-hairline px-2 pt-1.5">
          {TABS.map((t, i) => {
            const selected = t === tab;
            return (
              <button
                key={t}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                id={`${baseId}-tab-${t}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${t}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(t)}
                className={`flex-1 border-b-2 pt-3 pb-2.5 text-[13px] transition-colors ${
                  selected
                    ? 'border-accent-primary font-semibold text-text-primary'
                    : 'border-transparent font-medium text-text-secondary'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
        <div
          role="tabpanel"
          id={`${baseId}-panel-${tab}`}
          aria-labelledby={`${baseId}-tab-${tab}`}
          tabIndex={0}
          className="flex min-h-[204px] flex-col gap-3.5 px-5 py-4 focus-visible:outline-offset-[-2px]"
        >
          {tab === 'Color' && <ColorPicker studio={studio} showFabric />}
          {tab === 'Artwork' && (
            <>
              <UploadDropzone studio={studio} compact />
              <PresetPicker studio={studio} columns={4} />
            </>
          )}
          {tab === 'Placement' && <PlacementControls studio={studio} showHeading={false} />}
          {tab === 'Specs' && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-text-primary">Print Specs</h2>
                <StatusPill readiness={studio.readiness} size="sm" />
              </div>
              <SpecList studio={studio} />
            </>
          )}
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2 px-5 pt-1">
          <SaveButton studio={studio} compact />
          <ExportButton studio={studio} className="w-full" />
        </div>
      </section>
    </div>
  );
}
