/**
 * ระบบข้อมูลสินค้าอัตลักษณ์ 12Plus+ — Google Apps Script backend
 *
 * วิธีติดตั้ง (ดูรายละเอียดใน README.md):
 * 1. สร้าง Google Sheet ใหม่ → ส่วนขยาย → Apps Script → วางไฟล์นี้แทนโค้ดเดิม
 * 2. เลือกฟังก์ชัน setup แล้วกด Run (ครั้งแรกจะขอสิทธิ์) → จะสร้างชีต products / enterprises / items / certs / reports
 *    (อัปเดตจากเวอร์ชันเก่า: ไม่ต้องรัน setup ก็ได้ ระบบจะเพิ่มชีตและคอลัมน์ใหม่ให้เองตอนบันทึกครั้งแรก)
 * 3. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone
 * 4. คัดลอก Web app URL ไปใส่ VITE_GAS_URL ของเว็บ
 */

var TABLES = {
  products: ['id', 'name', 'items', 'sort'],
  enterprises: ['id', 'product_id', 'district', 'name', 'address', 'phone', 'processed_products',
    'processing_type', 'price', 'price_unit', 'raw_source', 'highlights', 'method', 'monthly_capacity',
    'certified_products', 'standards', 'sales_place', 'online_channel', 'online_link', 'problems',
    'updated_by', 'updated_at',
    // v1.1: one group, many products and certifications (see the items / certs tabs)
    'online_channels', 'offline_channels', 'problem_list', 'problem_detail', 'support_list', 'support_detail',
    'reporter_name', 'reporter_org', 'reporter_position', 'reporter_phone', 'entry_date',
    // v1.2: map location and a photo of the group
    'map_link', 'photo_url',
    // v1.3: who last edited with a PIN
    'edited_by'],
  items: ['id', 'enterprise_id', 'name', 'price', 'price_unit', 'monthly_capacity', 'processing_type', 'raw_source',
    'highlights', 'method', 'sort', 'updated_at',
    // v1.4: ต้นทุนการผลิต 1 รอบ และจุดคุ้มทุน (รายการต้นทุนเก็บเป็น "ค่าน้ำ: 120 | ค่าไฟ: 300"; ช่อง _total/_per_unit/breakeven ระบบคำนวณให้)
    'cost_area_rai', 'cost_yield', 'cost_yield_unit', 'cost_variable', 'cost_fixed',
    'cost_variable_total', 'cost_fixed_total', 'cost_per_unit', 'breakeven_qty',
    // v1.5: easy = ต้นทุนมาจากเว็บแจ้งยอดขาย (แก้ซ้ำจากเว็บนั้นได้) ว่าง = เจ้าหน้าที่บันทึก
    'cost_source'],
  certs: ['id', 'enterprise_id', 'item_id', 'standard', 'cert_no', 'issued_date', 'expiry_date', 'sort', 'updated_at'],
  reports: ['id', 'enterprise_id', 'product_id', 'period', 'year', 'month', 'item', 'quantity', 'unit',
    'revenue', 'forecast_next', 'note', 'reporter', 'updated_at',
    // v1.3: source = easy (เว็บแจ้งยอดขายแบบง่าย) | open (เพิ่มโดยไม่เข้าสู่ระบบ) | staff (บันทึกโดยผู้มี PIN); edited_by = ชื่อเจ้าของ PIN
    'source', 'edited_by',
    // v1.5: ผลผลิตทั้งเดือน (หน่วยเดียวกับ quantity) คงเหลือ = produced - quantity
    'produced'],
};
var PREFIX = { products: 'P', enterprises: 'E', items: 'I', certs: 'C', reports: 'R' };
var CHILDREN = ['items', 'certs']; // rows that belong to one enterprise

// Google Sheet ที่ใช้เก็บข้อมูล (เปลี่ยนได้ที่ Project Settings → Script properties → SHEET_ID)
var DEFAULT_SHEET_ID = '1uaAq9XjyxwgLZvltwfbiY9nZUbbtwiUAjnYrAQPnbjk';

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID') || DEFAULT_SHEET_ID;
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function setup() {
  var ss = ss_();
  Object.keys(TABLES).forEach(function (name) { sheet_(name); });
  // สร้างโฟลเดอร์เก็บรูปกลุ่มไว้เลย เพื่อให้หน้าขออนุญาตขอสิทธิ์ Google Drive แบบเขียนได้ไปพร้อมกัน
  photoFolder_();
  var first = ss.getSheetByName('Sheet1') || ss.getSheetByName('แผ่น1');
  if (first && ss.getSheets().length > 1) ss.deleteSheet(first);
}

/**
 * Returns the tab, creating it or adding missing columns at the right end when the code gained new ones,
 * so an update only needs a new deployment. Existing columns are never moved.
 */
function sheet_(name) {
  var ss = ss_();
  var cols = TABLES[name];
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, sh.getMaxRows() - 1, cols.length).setNumberFormat("@");
  }
  var width = Math.max(sh.getLastColumn(), 1);
  var head = sh.getRange(1, 1, 1, width).getValues()[0].map(String);
  var missing = cols.filter(function (c) { return head.indexOf(c) < 0; });
  if (missing.length) {
    var start = head.filter(String).length + 1;
    if (sh.getMaxColumns() < start + missing.length - 1) sh.insertColumnsAfter(sh.getMaxColumns(), start + missing.length - 1 - sh.getMaxColumns());
    sh.getRange(1, start, 1, missing.length).setValues([missing]).setFontWeight('bold');
    head = head.filter(String).concat(missing);
    // keep ids/years/phones/dates as text so Sheets does not reformat them
    if (sh.getMaxRows() > 1) sh.getRange(2, 1, sh.getMaxRows() - 1, head.length).setNumberFormat('@');
  }
  return { sh: sh, head: head.filter(String) };
}

function read_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) return [];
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
    var data = {};
    Object.keys(TABLES).forEach(function (t) { data[t] = read_(t); });
    return json_({ ok: true, data: data });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

/**
 * POST body (text/plain JSON):
 *   {action:'upsert'|'delete'|'bulk', table, record|records|id}
 *   {action:'saveEnterprise', record, items, certs} — the group and all its products/certifications in one go
 *   {action:'uploadPhoto', data(base64), mime, name} → {url} — a group photo stored in Drive
 *   {action:'verifyPin', pin} → {name} — ตรวจ PIN ตอนเข้าสู่ระบบ
 *   {action:'easyFillGroup', via:'easy', record:{id, phone, online_channels, offline_channels}} → {filled}
 *     เว็บแจ้งยอดขายแบบง่ายเติมเบอร์โทร/ช่องทางขายของกลุ่มเดิมได้โดยไม่ต้องมี PIN เฉพาะช่องที่ยังว่าง ไม่ทับของเดิม
 *   {action:'easySaveCost', via:'easy', record:{enterprise_id, item, cost_*, reporter}} → {record}
 *     บันทึกต้นทุน 1 รอบการผลิตลงผลิตภัณฑ์ (ชีต items) ทับได้เฉพาะต้นทุนที่เว็บนั้นกรอกเอง
 * ทุกคำสั่งแนบ pin ได้ การแก้ไขแถวที่มีอยู่แล้วและการลบต้องมี PIN ถูกต้อง การเพิ่มแถวใหม่ไม่ต้องใช้ PIN
 * ข้อยกเว้น: เว็บแจ้งยอดขายแบบง่าย (via:'easy') ทับรายงานที่ตัวเองส่งไว้ (source = easy) ได้โดยไม่ต้องมี PIN
 */

/* ---------- PIN สำหรับแก้ไข/ลบ ----------
 * ตั้งที่ Project Settings → Script properties → EDIT_PINS เช่น  สมชาย:482913, สมศรี:775120
 * (ชื่อ:PIN 6 หลัก คั่นด้วย , หรือขึ้นบรรทัดใหม่) ไม่มีในโค้ด คนที่เห็นโค้ดบน GitHub จึงไม่รู้ PIN
 * ถ้ายังไม่ตั้ง จะแก้ไข/ลบไม่ได้เลย (ปิดไว้ก่อนเพื่อความปลอดภัย)
 */
var MAX_FAILS = 10, LOCK_SECONDS = 600;

function pins_() {
  var raw = PropertiesService.getScriptProperties().getProperty('EDIT_PINS') || '';
  var map = {};
  raw.split(/[\n,;]+/).forEach(function (p) {
    var m = /^\s*(.+?)\s*[:=]\s*(\d{6})\s*$/.exec(p);
    if (m) map[m[2]] = m[1];
  });
  return map;
}

/** ชื่อเจ้าของ PIN หรือ throw PIN_REQUIRED / PIN_NOT_SET / PIN_LOCKED / PIN_WRONG */
function editor_(pin) {
  pin = String(pin || '').trim();
  if (!pin) throw new Error('PIN_REQUIRED');
  var cache = CacheService.getScriptCache();
  var fails = +(cache.get('pin_fails') || 0);
  if (fails >= MAX_FAILS) throw new Error('PIN_LOCKED');
  var map = pins_();
  if (!Object.keys(map).length) throw new Error('PIN_NOT_SET');
  if (!map[pin]) { cache.put('pin_fails', String(fails + 1), LOCK_SECONDS); throw new Error('PIN_WRONG'); }
  return map[pin];
}

/** แถวเดิมของ rec (ถ้ามี) และ throw PIN_REQUIRED ถ้าเป็นการแก้ไขที่ไม่มีสิทธิ์ */
function guard_(table, rec, ctx) {
  var t = sheet_(table), sh = t.sh, head = t.head;
  var row = 0, old = null;
  if (rec.id) {
    var ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(function (r) { return String(r[0]); });
    row = ids.indexOf(String(rec.id)) + 1;
    if (row > 1) old = obj_(head, sh.getRange(row, 1, 1, head.length).getValues()[0].map(String));
  }
  if (old && !ctx.who && !(table === 'reports' && ctx.via === 'easy' && old.source === 'easy')) throw new Error('PIN_REQUIRED');
  return { t: t, row: old ? row : 0, old: old };
}
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    // ผู้ที่ส่ง PIN มา: ตรวจก่อนทำอะไรทั้งหมด (PIN ผิด = ไม่ทำเลย)
    var ctx = { who: body.pin ? editor_(body.pin) : '', via: body.via === 'easy' ? 'easy' : '' };
    if (body.action === 'verifyPin') return json_({ ok: true, name: editor_(body.pin) });
    if (body.action === 'saveEnterprise') return json_(saveEnterprise_(body, ctx));
    if (body.action === 'uploadPhoto') return json_(uploadPhoto_(body));
    if (body.action === 'easyFillGroup' && ctx.via === 'easy') return json_({ ok: true, filled: easyFillGroup_(body.record || {}) });
    if (body.action === 'easySaveCost' && ctx.via === 'easy') return json_({ ok: true, record: easySaveCost_(body.record || {}) });
    var table = body.table;
    if (!TABLES[table]) throw new Error('ไม่รู้จักตาราง ' + table);
    if (body.action === 'upsert') return json_({ ok: true, record: upsert_(table, body.record || {}, ctx) });
    if (body.action === 'bulk') {
      var recs = body.records || [];
      recs.forEach(function (r) { guard_(table, r, ctx); }); // ตรวจสิทธิ์ทุกแถวก่อน แล้วค่อยเขียน
      return json_({ ok: true, records: recs.map(function (r) { return upsert_(table, r, ctx); }) });
    }
    if (body.action === 'delete') {
      if (!ctx.who) throw new Error('PIN_REQUIRED');
      remove_(table, body.id);
      if (table === 'enterprises') CHILDREN.forEach(function (t) { replaceChildren_(t, body.id, []); });
      return json_({ ok: true });
    }
    throw new Error('ไม่รู้จักคำสั่ง ' + body.action);
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function line_(head, rec) {
  return head.map(function (c) { return rec[c] == null ? '' : String(rec[c]); });
}

function obj_(head, line) {
  var out = {};
  head.forEach(function (c, i) { out[c] = line[i]; });
  return out;
}

function upsert_(table, rec, ctx) {
  ctx = ctx || { who: '', via: '' };
  var g = guard_(table, rec, ctx), sh = g.t.sh, head = g.t.head, row = g.row, old = g.old;
  if (head.indexOf('updated_at') >= 0) rec.updated_at = new Date().toISOString();
  if (!rec.id) rec.id = PREFIX[table] + Utilities.getUuid().slice(0, 8);
  // keep values of columns the caller did not send
  if (old) Object.keys(old).forEach(function (k) { if (!(k in rec)) rec[k] = old[k]; });
  // source/edited_by ตั้งที่นี่เท่านั้น ไม่เชื่อค่าที่หน้าเว็บส่งมา
  rec.edited_by = ctx.who || (old ? old.edited_by : '');
  rec.source = ctx.who ? 'staff' : old ? old.source : ctx.via === 'easy' ? 'easy' : 'open';
  var line = line_(head, rec);
  if (row < 2) row = sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, head.length).setNumberFormat('@').setValues([line]);
  return obj_(head, line);
}

/* ---------- เว็บแจ้งยอดขายแบบง่าย: เติมช่องว่างของกลุ่ม ---------- */

// ต้องตรงกับ ONLINE / OFFLINE ใน src/lib/enterprise.js (ไม่รวม "อื่น ๆ")
var EASY_CHANNELS = {
  online_channels: ['Facebook', 'LINE / LINE OA', 'TikTok / TikTok Shop', 'Shopee', 'Lazada', 'เว็บไซต์ของกลุ่ม'],
  offline_channels: ['หน้าร้านของกลุ่ม/ผู้ประกอบการ', 'ตลาดชุมชน / ตลาดท้องถิ่น', 'ร้านค้าปลีก / ร้านค้าส่ง', 'ศูนย์จำหน่ายสินค้า OTOP',
    'งานแสดงสินค้า / งานประจำจังหวัด', 'ห้างสรรพสินค้า / ซูเปอร์มาร์เก็ต', 'จำหน่ายผ่านตัวแทน'],
};
// คอลัมน์รุ่นเก่า: ถ้ามีค่าอยู่ ถือว่ากลุ่มมีช่องทางแล้ว (ไม่อย่างนั้นฟอร์มหลักจะเลิกแสดงค่าเก่า)
var EASY_LEGACY = { phone: [], online_channels: ['online_channel', 'online_link'], offline_channels: ['sales_place'] };

/** ค่าที่จะเติมลงแถว old: เฉพาะ 3 ช่องที่อนุญาต ผ่านการตรวจรูปแบบ และช่องนั้นยังว่าง (ฟังก์ชันล้วน ไม่แตะชีต) */
function easyFill_(old, rec) {
  var has = function (k) { return String(old[k] == null ? '' : old[k]).trim() !== ''; };
  var out = {};
  Object.keys(EASY_LEGACY).forEach(function (field) {
    if (has(field) || EASY_LEGACY[field].some(has)) return;
    var value = '';
    if (field === 'phone') {
      var digits = String(rec.phone || '').replace(/\D/g, '');
      if (/^0\d{8,9}$/.test(digits)) value = digits;
    } else {
      var picked = String(rec[field] || '').split('|').map(function (s) { return s.trim(); });
      value = EASY_CHANNELS[field].filter(function (c) { return picked.indexOf(c) >= 0; }).join(' | ');
    }
    if (value) out[field] = value;
  });
  return out;
}

/** เขียนทีละช่อง ไม่แตะ updated_by / updated_at / edited_by เพื่อไม่ให้กลายเป็นว่าเจ้าหน้าที่คนล่าสุดเป็นผู้แก้ */
function easyFillGroup_(rec) {
  var t = sheet_('enterprises'), sh = t.sh, head = t.head;
  var ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(function (r) { return String(r[0]); });
  var row = rec.id ? ids.indexOf(String(rec.id)) + 1 : 0;
  if (row < 2) throw new Error('ไม่พบกลุ่มนี้');
  var fill = easyFill_(obj_(head, sh.getRange(row, 1, 1, head.length).getDisplayValues()[0]), rec);
  Object.keys(fill).forEach(function (k) {
    sh.getRange(row, head.indexOf(k) + 1).setNumberFormat('@').setValue(fill[k]);
  });
  return Object.keys(fill);
}

/* ---------- เว็บแจ้งยอดขายแบบง่าย: ต้นทุนการผลิต 1 รอบ ---------- */

var COST_FIELDS = ['cost_area_rai', 'cost_yield', 'cost_yield_unit', 'cost_variable', 'cost_fixed'];

// สูตรเดียวกับ src/lib/cost.js (ถ้าแก้ที่นั่น ต้องแก้ที่นี่ด้วย)
function costNum_(v) { var s = String(v == null ? '' : v).replace(/,/g, '').trim(); return s === '' ? NaN : Number(s); }
function costRows_(value) {
  return String(value || '').split(' | ').filter(function (s) { return s.trim(); }).map(function (p) {
    var k = p.lastIndexOf(':');
    return k < 0 ? { label: p.trim(), amount: '' } : { label: p.slice(0, k).trim(), amount: p.slice(k + 1).trim() };
  });
}
function costColumns_(it) {
  var sum = function (v) { return costRows_(v).reduce(function (a, r) { var n = costNum_(r.amount); return a + (isFinite(n) ? n : 0); }, 0); };
  var v = sum(it.cost_variable), f = sum(it.cost_fixed), y = costNum_(it.cost_yield), p = costNum_(it.price);
  var unit = it.cost_yield_unit || ((/บาท\s*\/\s*(.+)/.exec(it.price_unit || '') || [])[1] || '').trim() || 'กิโลกรัม';
  var r2 = function (x) { return x == null ? '' : String(Math.round(x * 100) / 100); };
  var breakeven = y > 0 && p > 0 && p > v / y && f > 0 ? f / (p - v / y) : null;
  return {
    cost_yield_unit: unit, cost_variable_total: r2(v), cost_fixed_total: r2(f), cost_per_unit: r2(y > 0 ? (v + f) / y : null),
    breakeven_qty: breakeven == null ? '' : String(Math.ceil(breakeven - 1e-9)),
  };
}

/** รายการต้นทุนจากหน้าเว็บ: เก็บเฉพาะแถวที่เป็นตัวเลข 0 ขึ้นไป ชื่อสั้น ไม่มีตัวคั่น */
function cleanCosts_(value) {
  return costRows_(String(value || '').slice(0, 4000)).map(function (r) {
    return { label: r.label.replace(/[|:]/g, '/').trim().slice(0, 60), n: costNum_(r.amount) };
  }).filter(function (r) { return r.label && isFinite(r.n) && r.n >= 0; }).slice(0, 30)
    .map(function (r) { return r.label + ': ' + r.n; }).join(' | ');
}

/**
 * ตัดสินว่าจะเขียนอะไร (ฟังก์ชันล้วน ไม่แตะชีต): rows = ผลิตภัณฑ์ของกลุ่ม, group = แถวกลุ่ม
 * คืน {id, values} (id ว่าง = สร้างแถวใหม่) หรือ throw
 */
function easyCost_(group, rows, rec) {
  if (!group) throw new Error('ไม่พบกลุ่มนี้');
  var name = String(rec.item || '').trim().slice(0, 120);
  if (!name) throw new Error('ระบุชื่อผลิตภัณฑ์');
  var positive = function (v) { var n = costNum_(v); return isFinite(n) && n > 0 ? String(n) : ''; };
  var values = {
    cost_area_rai: positive(rec.cost_area_rai), cost_yield: positive(rec.cost_yield),
    cost_yield_unit: String(rec.cost_yield_unit || '').trim().slice(0, 30),
    cost_variable: cleanCosts_(rec.cost_variable), cost_fixed: cleanCosts_(rec.cost_fixed),
  };
  if (!values.cost_variable && !values.cost_fixed) throw new Error('ไม่มีรายการต้นทุน');
  var old = rows.filter(function (r) { return String(r.name || '').trim() === name; })[0];
  if (old) {
    var has = COST_FIELDS.some(function (k) { return String(old[k] || '').trim() !== ''; });
    if (has && old.cost_source !== 'easy') throw new Error('COST_LOCKED');
  } else if (!rows.length) {
    // กลุ่มรุ่นเก่าเก็บผลิตภัณฑ์ไว้ในแถวกลุ่ม ถ้าสร้างแถวใหม่ ฟอร์มหลักจะเลิกแสดงข้อมูลเก่า
    var legacy = ['processed_products', 'price', 'price_unit', 'monthly_capacity', 'processing_type', 'raw_source', 'highlights', 'method'];
    if (legacy.some(function (k) { return String(group[k] || '').trim() !== ''; })) throw new Error('LEGACY_ITEMS');
  }
  var merged = {};
  [old || {}, values].forEach(function (o) { Object.keys(o).forEach(function (k) { merged[k] = o[k]; }); });
  var cols = costColumns_(merged);
  Object.keys(cols).forEach(function (k) { values[k] = cols[k]; });
  values.cost_source = 'easy';
  return { id: old ? old.id : '', name: name, values: values };
}

function easySaveCost_(rec) {
  var eid = String(rec.enterprise_id || '');
  var group = read_('enterprises').filter(function (e) { return e.id === eid; })[0];
  var t = sheet_('items'), sh = t.sh, head = t.head;
  var rows = read_('items').filter(function (r) { return r.enterprise_id === eid; });
  var plan = easyCost_(group, rows, rec);
  var values = plan.values;
  values.updated_at = new Date().toISOString();
  var id = plan.id, row;
  if (id) {
    var ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(function (r) { return String(r[0]); });
    row = ids.indexOf(String(id)) + 1;
  } else {
    id = PREFIX.items + Utilities.getUuid().slice(0, 8);
    row = sh.getLastRow() + 1;
    values.id = id; values.enterprise_id = eid; values.name = plan.name; values.sort = String(rows.length + 1);
    sh.getRange(row, 1, 1, head.length).setNumberFormat('@');
  }
  Object.keys(values).forEach(function (k) {
    var col = head.indexOf(k) + 1;
    if (col) sh.getRange(row, col).setNumberFormat('@').setValue(values[k]);
  });
  return obj_(head, sh.getRange(row, 1, 1, head.length).getDisplayValues()[0]);
}

/** Replaces every row of `table` that belongs to enterprise `eid` with `rows`. */
function replaceChildren_(table, eid, rows) {
  var t = sheet_(table), sh = t.sh, head = t.head;
  var col = head.indexOf('enterprise_id') + 1;
  var last = sh.getLastRow();
  if (last > 1) {
    var owners = sh.getRange(2, col, last - 1, 1).getValues();
    for (var i = owners.length - 1; i >= 0; i--) if (String(owners[i][0]) === String(eid)) sh.deleteRow(i + 2);
  }
  var now = new Date().toISOString();
  var lines = rows.map(function (r, i) {
    r.enterprise_id = eid;
    r.sort = String(i + 1);
    r.updated_at = now;
    if (!r.id) r.id = PREFIX[table] + Utilities.getUuid().slice(0, 8);
    return line_(head, r);
  });
  if (lines.length) sh.getRange(sh.getLastRow() + 1, 1, lines.length, head.length).setNumberFormat('@').setValues(lines);
  return lines.map(function (l) { return obj_(head, l); });
}

function saveEnterprise_(body, ctx) {
  var rec = upsert_('enterprises', body.record || {}, ctx); // กลุ่มเดิม = แก้ไข ต้องมี PIN (ตรวจใน upsert_ ก่อนลบผลิตภัณฑ์เดิม)
  return {
    ok: true,
    record: rec,
    items: replaceChildren_('items', rec.id, body.items || []),
    certs: replaceChildren_('certs', rec.id, body.certs || []),
  };
}

/**
 * Saves a group photo (base64 JPEG/PNG from the web page) into a Drive folder shared as "anyone with the link can view",
 * and returns an image URL the web pages can show. The first run after this update asks for Drive permission.
 */
var PHOTO_FOLDER = '12Plus+ รูปกลุ่มผู้ประกอบการ';
function photoFolder_() {
  var it = DriveApp.getFoldersByName(PHOTO_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(PHOTO_FOLDER);
}

function uploadPhoto_(body) {
  var mime = String(body.mime || 'image/jpeg');
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new Error('รองรับเฉพาะไฟล์รูป JPEG, PNG, WebP');
  var bytes = Utilities.base64Decode(String(body.data || ''));
  if (!bytes.length) throw new Error('ไม่มีข้อมูลรูป');
  if (bytes.length > 4 * 1024 * 1024) throw new Error('รูปใหญ่เกิน 4 MB');
  var folder = photoFolder_();
  var name = String(body.name || 'group').replace(/[\\/:*?"<>|]/g, '').slice(0, 80) + '-' + new Date().getTime();
  var file = folder.createFile(Utilities.newBlob(bytes, mime, name));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { ok: true, fileId: file.getId(), url: 'https://lh3.googleusercontent.com/d/' + file.getId() };
}

function remove_(table, id) {
  var sh = sheet_(table).sh;
  var ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(function (r) { return String(r[0]); });
  var row = ids.indexOf(String(id)) + 1;
  if (row > 1) sh.deleteRow(row);
}
