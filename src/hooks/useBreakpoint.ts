import { useSyncExternalStore } from 'react';

export type Breakpoint = 'mobile' | 'tablet' | 'desktop';

// Matches Tailwind's md (48rem = 768px) and lg (64rem = 1024px) breakpoints.
const TABLET = '(min-width: 48rem)';
const DESKTOP = '(min-width: 64rem)';

function read(): Breakpoint {
  if (typeof window === 'undefined') return 'desktop';
  if (window.matchMedia(DESKTOP).matches) return 'desktop';
  if (window.matchMedia(TABLET).matches) return 'tablet';
  return 'mobile';
}

function subscribe(onChange: () => void) {
  const queries = [TABLET, DESKTOP].map((q) => window.matchMedia(q));
  queries.forEach((q) => q.addEventListener('change', onChange));
  return () => queries.forEach((q) => q.removeEventListener('change', onChange));
}

/** Current layout breakpoint: mobile < 768px ≤ tablet < 1024px ≤ desktop. */
export function useBreakpoint(): Breakpoint {
  return useSyncExternalStore(subscribe, read, () => 'desktop');
}
