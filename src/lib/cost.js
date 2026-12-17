/**
 * ต้นทุนการผลิตและจุดคุ้มทุน ของผลิตภัณฑ์ 1 รายการ (ตัวเลขของการผลิต 1 รอบ)
 * รายการต้นทุนเก็บในชีตเป็นข้อความอ่านง่าย: "ค่าน้ำ: 120 | ค่าไฟ: 300"
 */
export const VAR_COSTS = ['วัตถุดิบ / เมล็ดพันธุ์', 'ค่าจ้างแรงงาน', 'ค่าบรรจุภัณฑ์', 'ค่าน้ำ', 'ค่าไฟ', 'ค่าแรงงานตนเอง'];
export const FIXED_COSTS = ['ค่าเสื่อมราคาโรงเรือน', 'ค่าเสื่อมราคาเครื่องจักร / อุปกรณ์'];
export const YIELD_UNITS = ['กิโลกรัม', 'ถุง', 'ขวด', 'กล่อง', 'ชิ้น', 'ผืน', 'แพ็ก'];

const SEP = ' | ';
const tidy = s => String(s ?? '').replace(/[|:]/g, '/').trim();

/** "1,250.5" → 1250.5 ; empty or not a number → NaN */
export const num = v => {
  const s = String(v ?? '').replace(/,/g, '').trim();
  return s === '' ? NaN : Number(s);
};
/** keeps only what a money/quantity box may hold */
export const numInput = v => String(v ?? '').replace(/[^\d.,]/g, '');

export function decodeCosts(value) {
  return String(value || '').split(SEP).filter(s => s.trim()).map(p => {
    const k = p.lastIndexOf(':');
    return k < 0 ? { label: p.trim(), amount: '' } : { label: p.slice(0, k).trim(), amount: p.slice(k + 1).trim() };
  });
}
export const encodeCosts = rows => rows.map(r => `${tidy(r.label)}: ${String(r.amount ?? '').trim()}`).join(SEP);

export const sumCosts = value => decodeCosts(value).reduce((s, r) => s + (Number.isFinite(num(r.amount)) ? num(r.amount) : 0), 0);
export const badCosts = value => decodeCosts(value).some(r => r.amount !== '' && !(num(r.amount) >= 0));

/** "บาท/ถุง" → "ถุง" */
export const unitOf = priceUnit => (/บาท\s*\/\s*(.+)/.exec(priceUnit || '') || [])[1]?.trim() || '';
export const yieldUnit = it => it.cost_yield_unit || unitOf(it.price_unit) || 'กิโลกรัม';

export const hasCost = it => !!(decodeCosts(it.cost_variable).length || decodeCosts(it.cost_fixed).length || String(it.cost_yield || '').trim() || String(it.cost_area_rai || '').trim());

/**
 * ① ต้นทุนผันแปร  ② ต้นทุนคงที่  ③ ผลผลิต  ④ ราคาขาย
 * ต้นทุนต่อหน่วย = (① + ②) ÷ ③
 * จุดคุ้มทุน = ② ÷ (④ − ①÷③)   (สูตรมาตรฐาน: หารด้วยกำไรต่อหน่วยหลังหักต้นทุนผันแปร)
 */
export function costSummary(it) {
  const v = sumCosts(it.cost_variable), f = sumCosts(it.cost_fixed), y = num(it.cost_yield), p = num(it.price);
  const okY = y > 0, okP = p > 0;
  const unitCost = okY ? (v + f) / y : null;
  const varUnit = okY ? v / y : null;
  let state = 'ok', breakeven = null;
  if (!okY) state = 'need-yield';
  else if (!okP) state = 'need-price';
  else if (p <= varUnit) state = 'loss';
  else if (!(f > 0)) state = 'need-fixed';
  else breakeven = f / (p - varUnit);
  const profit = okY && okP ? p * y - v - f : null;
  return { v, f, y, p, unitCost, varUnit, breakeven, state, profit };
}

/** summary columns written next to the raw entries so the sheet reads on its own */
export function costColumns(it) {
  if (!hasCost(it)) return { cost_yield_unit: '', cost_variable_total: '', cost_fixed_total: '', cost_per_unit: '', breakeven_qty: '' };
  const s = costSummary(it);
  const r2 = x => (x == null ? '' : String(Math.round(x * 100) / 100));
  return {
    cost_yield_unit: yieldUnit(it),
    cost_variable_total: r2(s.v),
    cost_fixed_total: r2(s.f),
    cost_per_unit: r2(s.unitCost),
    breakeven_qty: s.breakeven == null ? '' : String(Math.ceil(s.breakeven - 1e-9)),
  };
}
