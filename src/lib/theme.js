import { useEffect, useState } from 'react';

const KEY = 'nbl12plus-theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

function stored() {
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}

/** Effective theme ('light' | 'dark'); follows the device until the viewer picks one. */
export function useTheme() {
  const [choice, setChoice] = useState(stored);
  const [system, setSystem] = useState(() => (media().matches ? 'dark' : 'light'));

  useEffect(() => {
    const m = media();
    const on = e => setSystem(e.matches ? 'dark' : 'light');
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);

  const theme = choice || system;
  useEffect(() => {
    const root = document.documentElement;
    if (choice) root.dataset.theme = choice; else delete root.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a0f1a' : '#1b2a4a');
  }, [choice, theme]);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    // picking the device's own theme returns to "follow device"
    const value = next === system ? '' : next;
    try { if (value) localStorage.setItem(KEY, value); else localStorage.removeItem(KEY); } catch { /* ignore */ }
    setChoice(value);
  };
  return { theme, toggle };
}
