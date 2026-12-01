import { useEffect, useRef } from 'react';

/** Scrolls a horizontal tab row so its selected tab is visible, without moving the page. */
export function useRevealSelectedTab(dep) {
  const ref = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    const reveal = behavior => {
      const row = ref.current;
      const tab = row?.querySelector('[aria-selected="true"]');
      if (!row || !tab) return;
      const r = row.getBoundingClientRect();
      const t = tab.getBoundingClientRect();
      if (t.left < r.left) row.scrollBy({ left: t.left - r.left - 16, behavior });
      else if (t.right > r.right - 28) row.scrollBy({ left: t.right - r.right + 44, behavior });
    };
    if (first.current) {
      // first paint: jump, then re-measure once the icon/Thai fonts have changed tab widths
      first.current = false;
      reveal('auto');
      document.fonts?.ready.then(() => reveal('auto'));
    } else {
      reveal('smooth');
    }
  }, [dep]);
  return ref;
}
