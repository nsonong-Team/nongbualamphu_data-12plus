/* Group (enterprise) form: choice lists, list encoding, and the bridge from the older single-product records. */

export const OTHER = 'อื่น ๆ';

export const ONLINE = ['Facebook', 'LINE / LINE OA', 'TikTok / TikTok Shop', 'Shopee', 'Lazada', 'เว็บไซต์ของกลุ่ม', OTHER];
export const OFFLINE = ['หน้าร้านของกลุ่ม/ผู้ประกอบการ', 'ตลาดชุมชน / ตลาดท้องถิ่น', 'ร้านค้าปลีก / ร้านค้าส่ง', 'ศูนย์จำหน่ายสินค้า OTOP',
  'งานแสดงสินค้า / งานประจำจังหวัด', 'ห้างสรรพสินค้า / ซูเปอร์มาร์เก็ต', 'จำหน่ายผ่านตัวแทน', OTHER];
export const PROBLEMS = ['วัตถุดิบไม่เพียงพอ / ราคาสูง', 'ต้นทุนการผลิตสูง', 'ขาดเงินทุนหมุนเวียน', 'ขาดแรงงาน / ทักษะในการผลิต',
  'ขาดเครื่องมือและเทคโนโลยี', 'ปัญหาด้านมาตรฐานผลิตภัณฑ์', 'บรรจุภัณฑ์ยังไม่เหมาะสม', 'ขาดช่องทางการจำหน่าย', 'ปัญหาด้านการขนส่ง', OTHER];
export const SUPPORTS = ['สนับสนุนเงินทุน / แหล่งเงินทุน', 'สนับสนุนเครื่องมือและอุปกรณ์', 'พัฒนาทักษะและองค์ความรู้', 'พัฒนาคุณภาพและมาตรฐานผลิตภัณฑ์',
  'พัฒนาบรรจุภัณฑ์และตราสินค้า', 'ส่งเสริมการตลาดออนไลน์', 'เพิ่มช่องทางและสถานที่จำหน่าย', 'ประชาสัมพันธ์ผลิตภัณฑ์', 'เชื่อมโยงเครือข่ายผู้ประกอบการ', OTHER];
export const STANDARDS = ['OTOP', 'อย.', 'มผช.', 'GAP', 'GMP', 'Organic Thailand', 'PGS', 'GI', 'ฮาลาล', 'HACCP'];
export const RAW_SOURCES = ['ปลูกเอง / ผลิตเอง', 'รับซื้อจากสมาชิกกลุ่ม', 'รับซื้อจากเกษตรกรในพื้นที่', 'ซื้อจากนอกพื้นที่'];
export const PROCESSING = ['ไม่แปรรูป (ขายสด)', 'บรรจุถุง / บรรจุภัณฑ์', 'บรรจุถุงสุญญากาศ', 'อบแห้ง', 'คั่ว', 'บด / ป่น', 'แปรรูปเป็นอาหาร', 'แปรรูปเป็นเครื่องดื่ม'];

/**
 * A ticked list with optional detail per choice, kept readable in the sheet:
 * "Facebook: เพจกลุ่มข้าว | ตลาดชุมชน / ตลาดท้องถิ่น | อื่น ๆ: ขายส่งโรงสี"
 */
export function decodeList(text) {
  return String(text || '').split('|').map(s => s.trim()).filter(Boolean).map(part => {
    const i = part.indexOf(': ');
    return i < 0 ? { label: part, detail: '' } : { label: part.slice(0, i).trim(), detail: part.slice(i + 2).trim() };
  });
}
export function encodeList(list) {
  return list.map(x => (x.detail.trim() ? `${x.label}: ${x.detail.trim()}` : x.label)).join(' | ');
}
/** Before saving: drop blank extra rows, keeping one entry for a ticked choice with nothing typed. */
export function tidyList(text) {
  const list = decodeList(text);
  return encodeList(list.filter((x, i) => x.detail || !list.some((y, j) => y.label === x.label && (y.detail || j < i))));
}

/**
 * Reads any earlier way a product's processing / raw source was stored into the tick-list format:
 * a single choice ("คั่ว"), a choice with rows ("คั่ว: a | b"), typed text ("ตากแห้ง | บดผง") or old free text.
 * Rows that are not a known choice belong to the choice before them, or to อื่น ๆ.
 */
export function toChoices(text, options, { otherOnly = false } = {}) {
  let last = null;
  const out = [];
  const bare = s => s.replace(/\s/g, '');
  for (const x of decodeList(text)) {
    const known = options.find(o => bare(o) === bare(x.label)); // "ปลูกเอง/ผลิตเอง" = "ปลูกเอง / ผลิตเอง"
    if (known) {
      last = known;
      // lists without detail rows: keep a typed detail visible under อื่น ๆ instead of hiding it
      if (otherOnly && known !== OTHER && x.detail) out.push({ label: known, detail: '' }, { label: OTHER, detail: `${known}: ${x.detail}` });
      else out.push({ ...x, label: known });
      continue;
    }
    const detail = x.detail ? `${x.label}: ${x.detail}` : x.label;
    out.push({ label: otherOnly || !last ? OTHER : last, detail: otherOnly && last && last !== OTHER ? `${last}: ${detail}` : detail });
  }
  return encodeList(out);
}

/** One-line summary of a tick list: "คั่ว (สด, คั่วกลาง), บดผง". */
export function showChoices(text) {
  const groups = new Map();
  for (const x of decodeList(text)) {
    if (!groups.has(x.label)) groups.set(x.label, []);
    if (x.detail) groups.get(x.label).push(x.detail);
  }
  return [...groups].map(([label, d]) => (label === OTHER ? d.join(', ') || OTHER : d.length ? `${label} (${d.join(', ')})` : label)).join(', ');
}

/** Short text for tables: the "other" entry shows what was typed. */
export function listLabels(text) {
  return [...new Set(decodeList(text).map(x => (x.label === OTHER && x.detail ? x.detail : x.label)))];
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const split = s => String(s || '').split(/[,，]/).map(x => x.trim()).filter(Boolean);

/* ---------- older records: one set of product fields per group ---------- */

export function legacyItems(e) {
  const names = split(e.processed_products);
  const shared = { price: e.price || '', price_unit: e.price_unit || '', monthly_capacity: e.monthly_capacity || '',
    processing_type: e.processing_type || '', raw_source: e.raw_source || '', highlights: e.highlights || '', method: e.method || '' };
  const any = names.length || Object.values(shared).some(Boolean);
  if (!any) return [];
  return (names.length ? names : ['']).map((name, i) => ({ id: `legacy-${e.id}-${i}`, enterprise_id: e.id, name, ...shared, legacy: true }));
}

export function legacyCerts(e, items) {
  const standards = split(e.standards);
  if (!standards.length) return [];
  const certified = split(e.certified_products);
  const item = items.find(it => certified.includes(it.name)) || items[0];
  return standards.map((standard, i) => ({ id: `legacy-c-${e.id}-${i}`, enterprise_id: e.id, item_id: item?.id || '', standard,
    cert_no: '', issued_date: '', expiry_date: '', legacy: true }));
}

/** New-style sales and problem lists, filled from the older free-text fields when empty. */
export function legacyLists(e) {
  const out = {};
  if (!e.online_channels && (e.online_channel || e.online_link)) {
    const names = split(e.online_channel);
    const known = names.map(n => ONLINE.find(o => o.toLowerCase().startsWith(n.toLowerCase())) || null);
    const list = names.map((n, i) => ({ label: known[i] || OTHER, detail: known[i] ? '' : n }));
    if (e.online_link) { if (list.length) list[0].detail = list[0].detail || e.online_link; else list.push({ label: OTHER, detail: e.online_link }); }
    out.online_channels = encodeList(list);
  }
  if (!e.offline_channels && e.sales_place) {
    // "หน้าร้าน, ตลาดชุมชน" → the matching ticks; anything unknown goes to อื่น ๆ
    const rest = [];
    const ticks = new Set();
    for (const part of split(e.sales_place)) {
      const hit = OFFLINE.find(o => o !== OTHER && o.includes(part.split(/[\s/]/)[0]));
      if (hit) ticks.add(hit); else rest.push(part);
    }
    const list = OFFLINE.filter(o => ticks.has(o)).map(label => ({ label, detail: '' }));
    if (rest.length) list.push({ label: OTHER, detail: rest.join(', ') });
    out.offline_channels = encodeList(list);
  }
  if (!e.problem_detail && !e.problem_list && e.problems) out.problem_detail = e.problems;
  return out;
}
