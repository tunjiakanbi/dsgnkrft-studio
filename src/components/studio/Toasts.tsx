import { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { Studio } from '../../hooks/useStudio';

const ICONS = { success: CheckCircle2, error: AlertTriangle, info: Info };
const ICON_COLOR = { success: 'text-status-success', error: 'text-status-warning', info: 'text-guide-print-area' };

/** Short confirmations and errors. Announced politely; errors assertively. */
export function Toasts({ studio }: { studio: Studio }) {
  // A popover sits in the top layer, so toasts stay visible above open dialogs. Re-showing it
  // moves it above a dialog that opened later.
  const ref = useRef<HTMLDivElement>(null);
  const count = studio.toasts.length;
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (count) el.showPopover();
  }, [count, studio.libraryOpen, studio.previewOpen]);

  return (
    <div
      ref={ref}
      popover="manual"
      className="pointer-events-none fixed inset-x-0 top-auto bottom-4 m-0 flex w-auto flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 max-md:top-3 max-md:bottom-auto"
    >
      {studio.toasts.map((t) => {
        const Icon = ICONS[t.tone];
        return (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl bg-accent-primary py-2.5 pr-2 pl-3.5 text-[13px] font-medium text-bg-surface shadow-[0_12px_32px_rgba(17,24,39,0.24)]"
          >
            <Icon aria-hidden="true" className={`size-4 shrink-0 ${ICON_COLOR[t.tone]}`} />
            <span>{t.message}</span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => studio.dismissToast(t.id)}
              className="grid size-7 place-items-center rounded-md text-bg-surface/70 hover:bg-white/10 hover:text-bg-surface"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
