import { useEffect, useRef, useState } from 'react';

const PREFIX = 'nbl12plus-draft:';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Keeps an unsaved form in this browser, so closing the tab or losing the connection
 * does not lose what was typed. Restores it when the same form opens again.
 */
export function useDraft(key, value, setValue, initial) {
  const [restoredAt, setRestoredAt] = useState(null);
  const skip = useRef(true);
  const initialRef = useRef(initial);
  initialRef.current = initial;

  useEffect(() => {
    skip.current = true;
    setRestoredAt(null);
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw) {
        const d = JSON.parse(raw);
        if (d?.data && !same(d.data, initialRef.current)) { setValue(d.data); setRestoredAt(d.at); }
      }
    } catch { /* storage unavailable: drafts simply don't persist */ }
  }, [key, setValue]);

  useEffect(() => {
    if (skip.current) { skip.current = false; return undefined; }
    const t = setTimeout(() => {
      try {
        if (same(value, initialRef.current)) localStorage.removeItem(PREFIX + key);
        else localStorage.setItem(PREFIX + key, JSON.stringify({ data: value, at: Date.now() }));
      } catch { /* ignore */ }
    }, 400);
    return () => clearTimeout(t);
  }, [key, value]);

  const clear = () => {
    try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
    skip.current = true;
    setRestoredAt(null);
  };
  const discard = () => { clear(); setValue(initialRef.current); };
  return { restoredAt, clear, discard };
}
