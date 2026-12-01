import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from './api.js';
import { YEARS } from '../lib/format.js';

const Ctx = createContext(null);

export function DataProvider({ children }) {
  const [db, setDb] = useState({ products: [], enterprises: [], reports: [] });
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setStatus('loading');
    try {
      const data = await api.loadAll();
      setDb({ products: data.products || [], enterprises: data.enterprises || [], reports: data.reports || [] });
      setStatus('ready');
    } catch (e) {
      setError(e.message);
      setStatus('error');
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const save = useCallback(async (table, record) => {
    const saved = await api.upsert(table, record);
    setDb(prev => {
      const list = prev[table].slice();
      const i = list.findIndex(x => x.id === saved.id);
      if (i >= 0) list[i] = saved; else list.push(saved);
      return { ...prev, [table]: list };
    });
    return saved;
  }, []);

  const removeRec = useCallback(async (table, id) => {
    await api.remove(table, id);
    setDb(prev => ({ ...prev, [table]: prev[table].filter(x => x.id !== id) }));
  }, []);

  const importSeed = useCallback(async () => {
    if (!db.products.length) await api.bulkInsert('products', api.seed.products);
    const have = new Set(db.enterprises.map(e => e.name));
    const todo = api.seed.enterprises.filter(e => !have.has(e.name));
    if (todo.length) await api.bulkInsert('enterprises', todo);
    await reload();
  }, [db, reload]);

  const value = useMemo(() => {
    const productById = Object.fromEntries(db.products.map(p => [p.id, p]));
    const enterpriseById = Object.fromEntries(db.enterprises.map(e => [e.id, e]));
    // every year that has data, plus the recent years, newest first (for filters; forms keep YEARS)
    const years = [...new Set([...YEARS, ...db.reports.map(r => String(r.year).trim()).filter(y => /^\d{4}$/.test(y))])]
      .sort((a, b) => b - a);
    // the same group may be listed once per product line; tell same-name rows apart by what they make
    const nameCount = {};
    for (const e of db.enterprises) { const k = String(e.name).trim(); nameCount[k] = (nameCount[k] || 0) + 1; }
    const enterpriseTag = e => (e && nameCount[String(e.name).trim()] > 1 ? (String(e.processed_products || "").trim() || "ยังไม่ระบุผลิตภัณฑ์") : "");
    return { ...db, years, enterpriseTag, status, error, reload, save, remove: removeRec, importSeed, productById, enterpriseById, demo: api.DEMO };
  }, [db, status, error, reload, save, removeRec, importSeed]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useData = () => useContext(Ctx);
