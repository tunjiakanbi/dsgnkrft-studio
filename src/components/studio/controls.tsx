import { useId, useRef, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { PrintReadiness } from '../../../shared/types';
import { statusLabel } from '../../../shared/printMath';

/* ---------- Button ---------- */
type ButtonVariant = 'primary' | 'secondary';
export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const styles =
    variant === 'primary'
      ? 'bg-accent-primary text-bg-surface hover:bg-accent-hover'
      : 'bg-bg-subtle text-text-primary hover:bg-border-hairline';
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`}
      {...props}
    />
  );
}

/* ---------- Status pill ---------- */
// Token colors are used for the dot and tint; the label stays text-primary so it meets 4.5:1.
export function StatusPill({ readiness, size = 'md' }: { readiness: PrintReadiness; size?: 'sm' | 'md' }) {
  const ok = readiness.status === 'ready';
  const Icon = ok ? CheckCircle2 : AlertTriangle;
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold text-text-primary ${
        ok ? 'bg-status-success/10' : 'bg-status-warning/12'
      } ${size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'}`}
    >
      <Icon aria-hidden="true" className={`size-3.5 ${ok ? 'text-status-success' : 'text-status-warning'}`} />
      {statusLabel(readiness)}
    </span>
  );
}

/* ---------- Radio group with roving focus (swatches, segmented toggle) ---------- */
interface RadioOption<T extends string> {
  value: T;
  label: string;
}
interface RadioGroupProps<T extends string> {
  label: string;
  options: RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  renderOption: (option: RadioOption<T>, checked: boolean) => ReactNode;
  optionClassName?: (checked: boolean) => string;
}

export function RadioGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
  renderOption,
  optionClassName,
}: RadioGroupProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(0, options.findIndex((o) => o.value === value));

  const onKeyDown = (e: KeyboardEvent) => {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let next: number | undefined;
    if (delta) next = (index + delta + options.length) % options.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = options.length - 1;
    if (next === undefined) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={label} className={className} onKeyDown={onKeyDown}>
      {options.map((o, i) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={o.label}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={optionClassName?.(checked)}
          >
            {renderOption(o, checked)}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Inspector slider row ---------- */
interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}

export function SliderRow({ label, value, min, max, step = 1, format, onChange }: SliderRowProps) {
  const id = useId();
  const fill = `${((value - min) / (max - min)) * 100}%`;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-xs font-medium text-text-secondary">
          {label}
        </label>
        <output htmlFor={id} className="text-xs font-semibold text-text-primary tabular-nums">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-range"
        style={{ '--fill': fill } as CSSProperties}
      />
    </div>
  );
}

export function SectionLabel({ children, as: Tag = 'h2' }: { children: ReactNode; as?: 'h2' | 'h3' }) {
  return <Tag className="text-[11px] font-semibold tracking-[0.08em] text-text-secondary uppercase">{children}</Tag>;
}
