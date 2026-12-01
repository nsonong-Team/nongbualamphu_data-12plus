import seed from './seed.json';

// The Apps Script web app URL is public by design (anyone may read/write), so it ships as the default.
// Set VITE_GAS_URL to override it, or VITE_GAS_URL=demo for the offline demo mode.
const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbxjRr8tBoEA1FoNot--w6RJvjOyU5ZKQdW0nRDQP8EnX6He7s7EkZg2m90udo8ArDeO/exec';
const ENV_URL = (import.meta.env.VITE_GAS_URL || '').trim();
const GAS_URL = ENV_URL === 'demo' ? '' : ENV_URL || DEFAULT_GAS_URL;
export const DEMO = !GAS_URL;
const LS_KEY = 'nbl12plus-demo-v1';

/* ---------- Google Apps Script backend ---------- */

async function gasGet() {
  const res = await fetch(GAS_URL, { method: 'GET' });
  const body = await res.json();
  if (!body.ok) throw new Error(body.error || 'โหลดข้อมูลไม่สำเร็จ');
  return body.data;
}

async function gasPost(payload) {
  // text/plain avoids a CORS preflight, which Apps Script web apps cannot answer.
  const res = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
  const body = await res.json();
  if (!body.ok) throw new Error(body.error || 'บันทึกไม่สำเร็จ');
  return body;
}

/* ---------- Demo mode: browser storage, labeled sample figures ---------- */

function rng(seedNum) {
  let s = seedNum;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function sampleReports(enterprises) {
  const r = rng(42);
  const out = [];
  let n = 0;
  const units = { P01: ['ข้าวหอมมรกต', 'กิโลกรัม', 200], P12: ['สารกาแฟ', 'กิโลกรัม', 350] };
  for (const e of enterprises) {
    const [item, unit, price] = units[e.product_id] || ['ผลผลิต', 'กิโลกรัม', 100];
    const base = 80 + Math.round(r() * 400);
    for (let m = 1; m <= 10; m++) {
      if (r() < 0.12) continue; // some months left unreported on purpose
      const qty = Math.round(base * (0.7 + r() * 0.6));
      out.push({ id: 'RS' + ++n, enterprise_id: e.id, product_id: e.product_id, period: 'monthly', year: '2569', month: String(m),
        item, quantity: String(qty), unit, revenue: String(qty * price), forecast_next: String(Math.round(qty * (0.9 + r() * 0.3))),
        note: '', reporter: 'ข้อมูลตัวอย่าง', updated_at: new Date(2026, m - 1, 25).toISOString() });
    }
    for (const y of ['2567', '2568']) {
      const qty = base * 11 + Math.round(r() * 800);
      out.push({ id: 'RS' + ++n, enterprise_id: e.id, product_id: e.product_id, period: 'yearly', year: y, month: '', item, quantity: String(qty), unit,
        revenue: String(qty * price), forecast_next: '', note: '', reporter: 'ข้อมูลตัวอย่าง', updated_at: new Date(2026, 0, 5).toISOString() });
    }
  }
  return out;
}

function demoLoad() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* storage unavailable: fall back to fresh seed */ }
  const db = { products: seed.products, enterprises: seed.enterprises, reports: sampleReports(seed.enterprises) };
  demoSave(db);
  return db;
}

function demoSave(db) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(db)); } catch { /* ignore */ }
}

export function resetDemo() {
  try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
}

const PREFIX = { products: 'P', enterprises: 'E', reports: 'R' };
let demoDb = null;

/* ---------- Public API ---------- */

export async function loadAll() {
  if (DEMO) { demoDb = demoLoad(); return structuredClone(demoDb); }
  return gasGet();
}

export async function upsert(table, record) {
  if (!DEMO) return (await gasPost({ action: 'upsert', table, record })).record;
  const rec = { ...record, updated_at: new Date().toISOString() };
  if (!rec.id) rec.id = PREFIX[table] + Math.random().toString(16).slice(2, 10);
  const list = demoDb[table];
  const i = list.findIndex(x => x.id === rec.id);
  if (i >= 0) list[i] = rec; else list.push(rec);
  demoSave(demoDb);
  return rec;
}

export async function bulkInsert(table, records) {
  if (!DEMO) return (await gasPost({ action: 'bulk', table, records })).records;
  const out = [];
  for (const r of records) out.push(await upsert(table, r));
  return out;
}

export async function remove(table, id) {
  if (!DEMO) { await gasPost({ action: 'delete', table, id }); return; }
  demoDb[table] = demoDb[table].filter(x => x.id !== id);
  demoSave(demoDb);
}

export { seed };
