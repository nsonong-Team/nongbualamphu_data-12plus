import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from './api.js';
import { YEARS } from '../lib/format.js';
import { legacyCerts, legacyItems } from '../lib/enterprise.js';

const Ctx = createContext(null);

export function DataProvider({ children }) {
  const [db, setDb] = useState({ products: [], enterprises: [], items: [], certs: [], reports: [] });
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setStatus('loading');
    try {
      const data = await api.loadAll();
      setDb({ products: data.products || [], enterprises: data.enterprises || [], items: data.items || [], certs: data.certs || [], reports: data.reports || [] });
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

  /** Saves several rows of one table in a single request (e.g. a year of monthly reports). */
  const saveMany = useCallback(async (table, records) => {
    const saved = await api.bulkInsert(table, records);
    setDb(prev => {
      const list = prev[table].slice();
      for (const r of saved) {
        const i = list.findIndex(x => x.id === r.id);
        if (i >= 0) list[i] = r; else list.push(r);
      }
      return { ...prev, [table]: list };
    });
    return saved;
  }, []);

  const saveEnterprise = useCallback(async (record, items, certs) => {
    const res = await api.saveEnterprise(record, items, certs);
    const id = res.record.id;
    setDb(prev => ({
      ...prev,
      enterprises: prev.enterprises.some(x => x.id === id) ? prev.enterprises.map(x => (x.id === id ? res.record : x)) : [...prev.enterprises, res.record],
      items: [...prev.items.filter(x => x.enterprise_id !== id), ...res.items],
      certs: [...prev.certs.filter(x => x.enterprise_id !== id), ...res.certs],
    }));
    return res.record;
  }, []);

  const removeRec = useCallback(async (table, id) => {
    await api.remove(table, id);
    setDb(prev => {
      const next = { ...prev, [table]: prev[table].filter(x => x.id !== id) };
      if (table === 'enterprises') for (const t of ['items', 'certs']) next[t] = prev[t].filter(x => x.enterprise_id !== id);
      return next;
    });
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
    // products and certifications of each group (falls back to the single-product fields of older records)
    const byOwner = rows => rows.reduce((m, r) => ((m[r.enterprise_id] ||= []).push(r), m), {});
    const itemMap = byOwner([...db.items].sort((a, b) => a.sort - b.sort));
    const certMap = byOwner([...db.certs].sort((a, b) => a.sort - b.sort));
    const itemsOf = e => (e ? itemMap[e.id] || legacyItems(e) : []);
    const certsOf = e => (e ? certMap[e.id] || (itemMap[e.id] ? [] : legacyCerts(e, itemsOf(e))) : []);
    return { ...db, years, itemsOf, certsOf, saveEnterprise, saveMany, status, error, reload, save, remove: removeRec, importSeed, productById, enterpriseById, demo: api.DEMO };
  }, [db, status, error, reload, save, saveMany, saveEnterprise, removeRec, importSeed]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useData = () => useContext(Ctx);
