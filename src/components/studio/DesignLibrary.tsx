import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Copy, Download, FilePlus2, FolderOpen, Pencil, Send, Trash2, Undo2, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { PrintJob, PrintJobStatus, SavedDesign } from '../../../shared/types';
import type { Studio } from '../../hooks/useStudio';
import { Button } from './controls';
import { GarmentCanvas } from './GarmentCanvas';

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
function timeAgo(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [unit, size] of steps) if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  return 'just now';
}

const iconButton =
  'grid size-9 place-items-center rounded-lg text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary disabled:opacity-40';

/** A button that asks once more before it deletes. */
function ConfirmDelete({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(t);
  }, [armed]);
  return armed ? (
    <button
      type="button"
      onClick={onConfirm}
      className="rounded-lg bg-status-warning/12 px-2.5 py-1.5 text-xs font-semibold text-text-primary hover:bg-status-warning/20"
    >
      Confirm delete
    </button>
  ) : (
    <button type="button" aria-label={label} onClick={() => setArmed(true)} className={iconButton}>
      <Trash2 aria-hidden="true" className="size-4" />
    </button>
  );
}

function DesignItem({ studio, design }: { studio: Studio; design: SavedDesign }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(design.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const editingThis = studio.current?.id === design.id;
  const colorway = studio.catalog.colorways.find((c) => c.id === design.colorwayId) ?? studio.catalog.colorways[0];
  const preset = studio.catalog.presets.find((p) => p.id === design.sides.Front.presetId) ?? studio.catalog.presets[0];

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const submit = async () => {
    if (name.trim() && name !== design.name && !(await studio.renameDesign(design.id, name))) return;
    setEditing(false);
  };

  return (
    <li
      className={`flex items-center gap-3 rounded-xl border p-3 ${
        editingThis ? 'border-guide-print-area bg-guide-print-fill' : 'border-border-hairline bg-bg-surface'
      }`}
    >
      <div className="grid w-14 shrink-0 place-items-center rounded-lg bg-bg-canvas p-1.5" aria-hidden="true">
        <GarmentCanvas
          colorway={colorway}
          side="Front"
          activePreset={preset}
          upload={design.sides.Front.upload}
          placement={design.sides.Front.placement}
          showPrintGuides={false}
        />
      </div>
      <div className="min-w-0 flex-1">
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <label className="sr-only" htmlFor={`rename-${design.id}`}>
              Design name
            </label>
            <input
              id={`rename-${design.id}`}
              ref={inputRef}
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => void submit()}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setName(design.name);
                  setEditing(false);
                }
              }}
              className="w-full rounded-md border border-guide-print-area bg-bg-surface px-2 py-1 text-[13px] font-semibold"
            />
          </form>
        ) : (
          <p className="truncate text-[13px] font-semibold text-text-primary">{design.name}</p>
        )}
        <p className="truncate text-xs text-text-secondary">
          {editingThis ? 'Editing · ' : ''}
          {colorway.name} · updated {timeAgo(design.updatedAt)}
        </p>
      </div>
      <div className="flex shrink-0 items-center">
        {!editingThis && (
          <button
            type="button"
            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-text-primary hover:bg-bg-subtle"
            onClick={() => {
              studio.openDesign(design);
              studio.closeLibrary();
            }}
          >
            Open<span className="sr-only"> {design.name}</span>
          </button>
        )}
        <button type="button" aria-label={`Rename ${design.name}`} onClick={() => setEditing(true)} className={iconButton}>
          <Pencil aria-hidden="true" className="size-4" />
        </button>
        <button type="button" aria-label={`Duplicate ${design.name}`} onClick={() => void studio.duplicateDesign(design.id)} className={iconButton}>
          <Copy aria-hidden="true" className="size-4" />
        </button>
        <ConfirmDelete label={`Delete ${design.name}`} onConfirm={() => void studio.deleteDesign(design.id)} />
      </div>
    </li>
  );
}

const STATUS_STYLE: Record<PrintJobStatus, string> = {
  draft: 'bg-bg-subtle text-text-secondary',
  ready: 'bg-status-success/10 text-text-primary',
  sent: 'bg-accent-primary text-bg-surface',
};
const STATUS_LABEL: Record<PrintJobStatus, string> = { draft: 'Draft', ready: 'Ready', sent: 'Sent to print' };

function JobItem({ studio, job }: { studio: Studio; job: PrintJob }) {
  const colorway = studio.catalog.colorways.find((c) => c.id === job.colorwayId);
  const problems = job.spec.sides.filter((s) => s.readiness.status !== 'ready');
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border-hairline bg-bg-surface p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="size-4 shrink-0 rounded-full border border-border-hairline"
            style={{ backgroundColor: colorway?.hex }}
          />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-text-primary">{job.designName}</p>
            <p className="text-xs text-text-secondary">
              {colorway?.name} · exported {timeAgo(job.createdAt)}
            </p>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLE[job.status]}`}>
          {STATUS_LABEL[job.status]}
        </span>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-text-primary">
        {job.printReady ? (
          <>
            <CheckCircle2 aria-hidden="true" className="size-3.5 text-status-success" /> Both sides print-ready
          </>
        ) : (
          <>
            <AlertTriangle aria-hidden="true" className="size-3.5 text-status-warning" />
            {problems.map((p) => `${p.side}: ${p.readiness.status === 'low-dpi' ? `low DPI (${p.readiness.effectiveDpi})` : 'outside safe area'}`).join(' · ')}
          </>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {job.status === 'draft' && (
          <Button variant="secondary" className="px-3 py-1.5 text-xs" disabled={!job.printReady} onClick={() => void studio.setJobStatus(job.id, 'ready')}>
            <CheckCircle2 aria-hidden="true" className="size-3.5" /> Mark ready
          </Button>
        )}
        {job.status === 'ready' && (
          <>
            <Button className="px-3 py-1.5 text-xs" onClick={() => void studio.setJobStatus(job.id, 'sent')}>
              <Send aria-hidden="true" className="size-3.5" /> Send to print
            </Button>
            <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => void studio.setJobStatus(job.id, 'draft')}>
              <Undo2 aria-hidden="true" className="size-3.5" /> Back to draft
            </Button>
          </>
        )}
        <span className="ml-auto flex items-center">
          <button type="button" aria-label={`Download spec for ${job.designName}`} onClick={() => studio.downloadJob(job)} className={iconButton}>
            <Download aria-hidden="true" className="size-4" />
          </button>
          <ConfirmDelete label={`Delete print job for ${job.designName}`} onConfirm={() => void studio.deleteJob(job.id)} />
        </span>
      </div>
    </li>
  );
}

const TABS = ['Designs', 'Print queue'] as const;
type Tab = (typeof TABS)[number];

/** "My Designs": saved designs and the print queue. A side drawer, or a full-screen sheet on mobile. */
export function DesignLibrary({ studio }: { studio: Studio }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>('Designs');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (studio.libraryOpen && !dialog.open) dialog.showModal();
    if (!studio.libraryOpen && dialog.open) dialog.close();
  }, [studio.libraryOpen]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = (TABS.indexOf(tab) + 1) % TABS.length;
    setTab(TABS[next]);
    tabRefs.current[next]?.focus();
  };

  const counts: Record<Tab, number> = { Designs: studio.savedDesigns.length, 'Print queue': studio.printJobs.length };

  return (
    <dialog
      ref={ref}
      onClose={studio.closeLibrary}
      onClick={(e) => e.target === e.currentTarget && studio.closeLibrary()}
      aria-labelledby={`${baseId}-title`}
      className="mt-0 mr-0 mb-0 ml-auto h-dvh max-h-none w-[min(440px,100vw)] max-w-none bg-bg-canvas p-0 text-text-primary shadow-[-24px_0_48px_rgba(17,24,39,0.16)] backdrop:bg-text-primary/45"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between border-b border-border-hairline bg-bg-surface px-5 py-3.5">
          <h2 id={`${baseId}-title`} className="flex items-center gap-2 text-base font-semibold">
            <FolderOpen aria-hidden="true" className="size-5" /> My Designs
          </h2>
          <button type="button" onClick={studio.closeLibrary} aria-label="Close My Designs" className={iconButton}>
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>
        <div role="tablist" aria-label="My Designs" onKeyDown={onKeyDown} className="flex border-b border-border-hairline bg-bg-surface px-3">
          {TABS.map((t, i) => {
            const selected = t === tab;
            return (
              <button
                key={t}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${i}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(t)}
                className={`flex-1 border-b-2 py-3 text-[13px] transition-colors ${
                  selected ? 'border-accent-primary font-semibold text-text-primary' : 'border-transparent font-medium text-text-secondary'
                }`}
              >
                {t} <span className="text-text-secondary">({counts[t]})</span>
              </button>
            );
          })}
        </div>
        <div id={`${baseId}-panel`} role="tabpanel" aria-labelledby={`${baseId}-tab-${TABS.indexOf(tab)}`} className="flex-1 overflow-y-auto p-4">
          {studio.loading ? (
            <p className="p-4 text-center text-[13px] text-text-secondary">Loading…</p>
          ) : tab === 'Designs' ? (
            <div className="flex flex-col gap-3">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  studio.newDesign();
                  studio.closeLibrary();
                }}
              >
                <FilePlus2 aria-hidden="true" className="size-4" /> New design
              </Button>
              {studio.savedDesigns.length === 0 ? (
                <p className="p-4 text-center text-[13px] text-text-secondary">No saved designs yet. Use Save to keep one here.</p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {studio.savedDesigns.map((d) => (
                    <DesignItem key={d.id} studio={studio} design={d} />
                  ))}
                </ul>
              )}
            </div>
          ) : studio.printJobs.length === 0 ? (
            <p className="p-4 text-center text-[13px] text-text-secondary">
              Nothing in the queue. Export Print Spec adds a job here.
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {studio.printJobs.map((j) => (
                <JobItem key={j.id} studio={studio} job={j} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
