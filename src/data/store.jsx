import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from './api.js';
import { YEARS } from '../lib/format.js';
import { legacyCerts, legacyItems } from '../lib/enterprise.js';

const Ctx = createContext(null);
const EDITOR_KEY = 'nbl12plus-editor';

export function DataProvider({ children }) {
  const [db, setDb] = useState({ products: [], enterprises: [], items: [], certs: [], reports: [] });
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  // ผู้ที่เข้าสู่ระบบด้วย PIN (จำไว้จนปิดเบราว์เซอร์) — แก้ไข/ลบได้เฉพาะเมื่อเข้าสู่ระบบ
  const [editor, setEditor] = useState(() => { try { return (api.hasPin() && sessionStorage.getItem(EDITOR_KEY)) || ''; } catch { return ''; } });
  const login = useCallback(async pin => {
    const name = await api.verifyPin(pin.trim());
    api.setPin(pin.trim());
    try { sessionStorage.setItem(EDITOR_KEY, name); } catch { /* ignore */ }
    setEditor(name);
    return name;
  }, []);
  const logout = useCallback(() => {
    api.setPin('');
    try { sessionStorage.removeItem(EDITOR_KEY); } catch { /* ignore */ }
    setEditor('');
  }, []);
  // PIN ที่จำไว้ใช้ไม่ได้แล้ว (เช่นผู้ดูแลเปลี่ยน PIN): ออกจากระบบให้ แล้วส่ง error ต่อให้หน้าจอแสดง
  const guard = useCallback(fn => async (...a) => {
    try { return await fn(...a); } catch (e) {
      if (['PIN_WRONG', 'PIN_NOT_SET', 'PIN_LOCKED'].includes(e.code)) logout();
      throw e;
    }
  }, [logout]);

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

  const save = useCallback(guard(async (table, record) => {
    const saved = await api.upsert(table, record);
    setDb(prev => {
      const list = prev[table].slice();
      const i = list.findIndex(x => x.id === saved.id);
      if (i >= 0) list[i] = saved; else list.push(saved);
      return { ...prev, [table]: list };
    });
    return saved;
  }), [guard]);

  /** Saves several rows of one table in a single request (e.g. a year of monthly reports). */
  const saveMany = useCallback(guard(async (table, records) => {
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
  }), [guard]);

  const saveEnterprise = useCallback(guard(async (record, items, certs) => {
    const res = await api.saveEnterprise(record, items, certs);
    const id = res.record.id;
    setDb(prev => ({
      ...prev,
      enterprises: prev.enterprises.some(x => x.id === id) ? prev.enterprises.map(x => (x.id === id ? res.record : x)) : [...prev.enterprises, res.record],
      items: [...prev.items.filter(x => x.enterprise_id !== id), ...res.items],
      certs: [...prev.certs.filter(x => x.enterprise_id !== id), ...res.certs],
    }));
    return res.record;
  }), [guard]);

  const removeRec = useCallback(guard(async (table, id) => {
    await api.remove(table, id);
    setDb(prev => {
      const next = { ...prev, [table]: prev[table].filter(x => x.id !== id) };
      if (table === 'enterprises') for (const t of ['items', 'certs']) next[t] = prev[t].filter(x => x.enterprise_id !== id);
      return next;
    });
  }), [guard]);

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
    return { ...db, years, itemsOf, certsOf, saveEnterprise, saveMany, editor, login, logout, status, error, reload, save, remove: removeRec, importSeed, productById, enterpriseById, demo: api.DEMO };
  }, [db, editor, login, logout, status, error, reload, save, saveMany, saveEnterprise, removeRec, importSeed]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useData = () => useContext(Ctx);
