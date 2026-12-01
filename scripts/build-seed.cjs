// Builds src/data/seed.json from the downloaded Excel templates in data/raw.
// Usage: node scripts/build-seed.cjs <path-to-node_modules-with-xlsx>
const path = require('path');
const XLSX = require(path.join(process.argv[2] || 'node_modules', 'xlsx'));
const fs = require('fs');
const RAW = path.join(__dirname, '..', 'data', 'raw');
const clean = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim();

const idx = XLSX.utils.sheet_to_json(XLSX.readFile(path.join(RAW, 'สรุปรายการข้อมูลมูลค่าเพิ่ม 12Plus+.xlsx')).Sheets.Sheet1, { header: 1 });
const products = idx.slice(1).filter(r => r[0]).map(r => ({
  id: 'P' + String(r[0]).padStart(2, '0'), name: clean(r[1]), items: clean(r[2]), sort: Number(r[0]),
}));
const byNo = Object.fromEntries(products.map(p => [p.sort, p.id]));

const FIELDS = ['district','name','address','phone','processed_products','processing_type','price','price_unit','raw_source','highlights','method','monthly_capacity','certified_products','standards','sales_place','online_channel','online_link','problems'];
const enterprises = []; let n = 0;
const dir = path.join(RAW, 'ตารางเก็บข้อมูล');
for (const f of fs.readdirSync(dir)) {
  const productId = byNo[parseInt(f, 10)];
  const wb = XLSX.readFile(path.join(dir, f));
  const seen = new Set();
  const add = (o) => { if (!o.name || seen.has(o.name) || /^กลุ่มที่ \d/.test(o.name)) return; seen.add(o.name);
    enterprises.push({ id: 'E' + String(++n).padStart(4, '0'), product_id: productId, ...Object.fromEntries(FIELDS.map(k => [k, ''])), ...o, updated_by: 'นำเข้าจากแบบฟอร์ม Excel', updated_at: '' }); };
  const net = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: null });
  for (const r of net.slice(3)) { if (!r || !r[2]) continue;
    const o = {}; FIELDS.forEach((k, i) => o[k] = clean(r[i + 1]));
    if (o.raw_source.startsWith('เช่น')) o.raw_source = '';
    if (o.sales_place.endsWith('...')) o.sales_place = o.sales_place.replace(/\s*\.\.\.$/, '');
    o.district = o.district.replace(/^อ\.\s*/, ''); add(o); }
  // Groups / farmers listed only in the monthly sheet
  const mon = XLSX.utils.sheet_to_json(wb.Sheets['เก็บข้อมูลรายเดือน'], { header: 1, defval: null });
  const h = mon.findIndex(r => r && r[0] === 'ลำดับ');
  const sub = clean((mon[1] || [])[0]).match(/อำเภอ(\S+)/);
  for (const r of mon.slice(h + 1)) { if (!r || typeof r[0] !== 'number' || !r[1]) continue;
    add({ name: clean(r[1]), district: sub ? sub[1] : '' }); }
}
const out = path.join(__dirname, '..', 'src', 'data', 'seed.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ products, enterprises }, null, 1));
console.log('products', products.length, 'enterprises', enterprises.length);
console.log(Object.entries(enterprises.reduce((a, e) => (a[e.product_id] = (a[e.product_id] || 0) + 1, a), {})));
console.log([...new Set(enterprises.map(e => e.district))]);
