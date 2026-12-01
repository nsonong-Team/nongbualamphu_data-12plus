/**
 * ระบบข้อมูลสินค้าอัตลักษณ์ 12Plus+ — Google Apps Script backend
 *
 * วิธีติดตั้ง (ดูรายละเอียดใน README.md):
 * 1. สร้าง Google Sheet ใหม่ → ส่วนขยาย → Apps Script → วางไฟล์นี้แทนโค้ดเดิม
 * 2. เลือกฟังก์ชัน setup แล้วกด Run (ครั้งแรกจะขอสิทธิ์) → จะสร้างชีต products / enterprises / reports
 * 3. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone
 * 4. คัดลอก Web app URL ไปใส่ VITE_GAS_URL ของเว็บ
 */

var TABLES = {
  products: ['id', 'name', 'items', 'sort'],
  enterprises: ['id', 'product_id', 'district', 'name', 'address', 'phone', 'processed_products',
    'processing_type', 'price', 'price_unit', 'raw_source', 'highlights', 'method', 'monthly_capacity',
    'certified_products', 'standards', 'sales_place', 'online_channel', 'online_link', 'problems',
    'updated_by', 'updated_at'],
  reports: ['id', 'enterprise_id', 'product_id', 'period', 'year', 'month', 'item', 'quantity', 'unit',
    'revenue', 'forecast_next', 'note', 'reporter', 'updated_at'],
};
var PREFIX = { products: 'P', enterprises: 'E', reports: 'R' };

// Google Sheet ที่ใช้เก็บข้อมูล (เปลี่ยนได้ที่ Project Settings → Script properties → SHEET_ID)
var DEFAULT_SHEET_ID = '1uaAq9XjyxwgLZvltwfbiY9nZUbbtwiUAjnYrAQPnbjk';

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID') || DEFAULT_SHEET_ID;
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function setup() {
  var ss = ss_();
  Object.keys(TABLES).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var cols = TABLES[name];
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
    // keep ids/years/phones as text so Sheets does not reformat them
    sh.getRange(2, 1, sh.getMaxRows() - 1, cols.length).setNumberFormat('@');
  });
  var first = ss.getSheetByName('Sheet1') || ss.getSheetByName('แผ่น1');
  if (first && ss.getSheets().length > 1) ss.deleteSheet(first);
}

function read_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('ไม่พบชีต ' + name + ' (ให้รันฟังก์ชัน setup ก่อน)');
  var values = sh.getDataRange().getDisplayValues();
  var head = values.shift() || [];
  return values.filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var o = {};
    head.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  try {
    return json_({ ok: true, data: { products: read_('products'), enterprises: read_('enterprises'), reports: read_('reports') } });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

/** POST body (text/plain JSON): {action:'upsert'|'delete'|'bulk', table, record|records|id} */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    var table = body.table;
    if (!TABLES[table]) throw new Error('ไม่รู้จักตาราง ' + table);
    if (body.action === 'upsert') return json_({ ok: true, record: upsert_(table, body.record) });
    if (body.action === 'bulk') return json_({ ok: true, records: (body.records || []).map(function (r) { return upsert_(table, r); }) });
    if (body.action === 'delete') { remove_(table, body.id); return json_({ ok: true }); }
    throw new Error('ไม่รู้จักคำสั่ง ' + body.action);
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function upsert_(table, rec) {
  var sh = ss_().getSheetByName(table);
  var cols = TABLES[table];
  if (cols.indexOf('updated_at') >= 0) rec.updated_at = new Date().toISOString();
  var ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(function (r) { return String(r[0]); });
  var row = rec.id ? ids.indexOf(String(rec.id)) + 1 : 0;
  if (!rec.id) rec.id = PREFIX[table] + Utilities.getUuid().slice(0, 8);
  var line = cols.map(function (c) { return rec[c] == null ? '' : String(rec[c]); });
  if (row > 1) sh.getRange(row, 1, 1, cols.length).setValues([line]);
  else sh.appendRow(line);
  var out = {};
  cols.forEach(function (c, i) { out[c] = line[i]; });
  return out;
}

function remove_(table, id) {
  var sh = ss_().getSheetByName(table);
  var ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(function (r) { return String(r[0]); });
  var row = ids.indexOf(String(id)) + 1;
  if (row > 1) sh.deleteRow(row);
}
