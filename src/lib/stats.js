/** Aggregations shared by Home and Dashboard. Values in the sheet are strings. */
export const n = v => (v === '' || v == null || isNaN(+v) ? 0 : +v);

export function monthly(reports, year) {
  return reports.filter(r => r.period === 'monthly' && String(r.year) === String(year));
}

/** Latest month (1-12) in `year` that has at least one monthly report, else 0. */
export function latestMonth(reports, year) {
  return monthly(reports, year).reduce((m, r) => Math.max(m, n(r.month)), 0);
}

/** Set of enterprise ids that reported for product/month/year. */
export function reporters(reports, year, month) {
  const s = new Set();
  for (const r of reports) if (r.period === 'monthly' && String(r.year) === String(year) && n(r.month) === month) s.add(r.enterprise_id);
  return s;
}

/** Most common unit across rows (for showing a quantity total honestly). */
export function mainUnit(rows) {
  const c = {};
  rows.forEach(r => { if (r.unit) c[r.unit] = (c[r.unit] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

/** Sum quantity only over rows that use `unit`, so mixed units never get added together. */
export const qtyIn = (rows, unit) => rows.filter(r => r.unit === unit).reduce((s, r) => s + n(r.quantity), 0);
