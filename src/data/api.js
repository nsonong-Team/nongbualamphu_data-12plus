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

/* ---------- PIN for editing and deleting (checked by Apps Script on every write) ---------- */

const PIN_KEY = 'nbl12plus-pin';
let pin = (() => { try { return sessionStorage.getItem(PIN_KEY) || ''; } catch { return ''; } })();
export const PIN_MESSAGES = {
  PIN_REQUIRED: 'ต้องเข้าสู่ระบบด้วย PIN ก่อน จึงจะแก้ไขหรือลบข้อมูลได้',
  PIN_WRONG: 'PIN ไม่ถูกต้อง',
  PIN_LOCKED: 'ใส่ PIN ผิดหลายครั้ง ระบบล็อกไว้ 10 นาที ลองใหม่ภายหลัง',
  PIN_NOT_SET: 'ผู้ดูแลยังไม่ได้ตั้ง PIN ในระบบ (Apps Script → Script properties → EDIT_PINS)',
};
/** Error whose message is readable Thai; .code keeps the server code (PIN_REQUIRED …). */
function apiError(raw, fallback) {
  const e = new Error(PIN_MESSAGES[raw] || raw || fallback);
  e.code = PIN_MESSAGES[raw] ? raw : '';
  return e;
}
export function setPin(p) {
  pin = p || '';
  try { if (pin) sessionStorage.setItem(PIN_KEY, pin); else sessionStorage.removeItem(PIN_KEY); } catch { /* ignore */ }
}
export const hasPin = () => !!pin;

async function gasPost(payload) {
  // text/plain avoids a CORS preflight, which Apps Script web apps cannot answer.
  const res = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(pin ? { ...payload, pin } : payload) });
  const body = await res.json();
  if (!body.ok) throw apiError(body.error, 'บันทึกไม่สำเร็จ');
  return body;
}

/** Checks a PIN with the server; returns the holder's name. */
export async function verifyPin(p) {
  if (!/^\d{6}$/.test(p)) throw apiError('PIN_WRONG');
  if (DEMO) return 'ผู้ทดสอบ (โหมดสาธิต)';
  const res = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'verifyPin', pin: p }) });
  const body = await res.json();
  if (!body.ok) throw apiError(body.error, 'ตรวจ PIN ไม่สำเร็จ');
  return body.name;
}

// demo mode imitates the server rule: changing or deleting an existing row needs a PIN
function demoGuard(table, id) {
  if (!pin && id && demoDb[table].some(x => x.id === id)) throw apiError('PIN_REQUIRED');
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
  const db = { products: seed.products, enterprises: seed.enterprises, items: [], certs: [], reports: sampleReports(seed.enterprises) };
  demoSave(db);
  return db;
}

function demoSave(db) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(db)); } catch { /* ignore */ }
}

export function resetDemo() {
  try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
}

const PREFIX = { products: 'P', enterprises: 'E', items: 'I', certs: 'C', reports: 'R' };
export const newId = table => PREFIX[table] + Math.random().toString(16).slice(2, 10);
let demoDb = null;

/* ---------- Public API ---------- */

export async function loadAll() {
  if (DEMO) { demoDb = { items: [], certs: [], ...demoLoad() }; return structuredClone(demoDb); }
  return gasGet();
}

export async function upsert(table, record) {
  if (!DEMO) return (await gasPost({ action: 'upsert', table, record })).record;
  demoGuard(table, record.id);
  const rec = { ...record, updated_at: new Date().toISOString() };
  if (!rec.id) rec.id = newId(table);
  const list = demoDb[table];
  const i = list.findIndex(x => x.id === rec.id);
  if (i >= 0) list[i] = rec; else list.push(rec);
  demoSave(demoDb);
  return rec;
}

export async function bulkInsert(table, records) {
  if (!DEMO) return (await gasPost({ action: 'bulk', table, records })).records;
  records.forEach(r => demoGuard(table, r.id));
  const out = [];
  for (const r of records) out.push(await upsert(table, r));
  return out;
}

/** Saves a group with all of its products and certifications; children not sent are removed. */
export async function saveEnterprise(record, items, certs) {
  if (!DEMO) {
    const r = await gasPost({ action: 'saveEnterprise', record, items, certs });
    return { record: r.record, items: r.items, certs: r.certs };
  }
  demoGuard('enterprises', record.id);
  const rec = await upsert('enterprises', record);
  const now = new Date().toISOString();
  const kids = (table, rows) => {
    const out = rows.map((r, i) => ({ ...r, id: r.id || newId(table), enterprise_id: rec.id, sort: String(i + 1), updated_at: now }));
    demoDb[table] = [...demoDb[table].filter(x => x.enterprise_id !== rec.id), ...out];
    return out;
  };
  const res = { record: rec, items: kids('items', items), certs: kids('certs', certs) };
  demoSave(demoDb);
  return res;
}

export async function remove(table, id) {
  if (!DEMO) { await gasPost({ action: 'delete', table, id }); return; }
  if (!pin) throw apiError('PIN_REQUIRED');
  demoDb[table] = demoDb[table].filter(x => x.id !== id);
  if (table === 'enterprises') for (const t of ['items', 'certs']) demoDb[t] = demoDb[t].filter(x => x.enterprise_id !== id);
  demoSave(demoDb);
}

export { seed };

/** Uploads a group photo (base64 without the data: prefix). Returns a URL to show it. */
export async function uploadPhoto({ data, mime, name }) {
  if (DEMO) return `data:${mime};base64,${data}`;
  const r = await gasPost({ action: 'uploadPhoto', data, mime, name });
  return r.url;
}
