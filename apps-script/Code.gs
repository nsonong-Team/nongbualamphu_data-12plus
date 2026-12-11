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
    'map_link', 'photo_url'],
  items: ['id', 'enterprise_id', 'name', 'price', 'price_unit', 'monthly_capacity', 'processing_type', 'raw_source',
    'highlights', 'method', 'sort', 'updated_at'],
  certs: ['id', 'enterprise_id', 'item_id', 'standard', 'cert_no', 'issued_date', 'expiry_date', 'sort', 'updated_at'],
  reports: ['id', 'enterprise_id', 'product_id', 'period', 'year', 'month', 'item', 'quantity', 'unit',
    'revenue', 'forecast_next', 'note', 'reporter', 'updated_at'],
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
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    if (body.action === 'saveEnterprise') return json_(saveEnterprise_(body));
    if (body.action === 'uploadPhoto') return json_(uploadPhoto_(body));
    var table = body.table;
    if (!TABLES[table]) throw new Error('ไม่รู้จักตาราง ' + table);
    if (body.action === 'upsert') return json_({ ok: true, record: upsert_(table, body.record) });
    if (body.action === 'bulk') return json_({ ok: true, records: (body.records || []).map(function (r) { return upsert_(table, r); }) });
    if (body.action === 'delete') {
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

function upsert_(table, rec) {
  var t = sheet_(table), sh = t.sh, head = t.head;
  if (head.indexOf('updated_at') >= 0) rec.updated_at = new Date().toISOString();
  var ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(function (r) { return String(r[0]); });
  var row = rec.id ? ids.indexOf(String(rec.id)) + 1 : 0;
  if (!rec.id) rec.id = PREFIX[table] + Utilities.getUuid().slice(0, 8);
  if (row > 1) {
    // keep values of columns the caller did not send
    var old = obj_(head, sh.getRange(row, 1, 1, head.length).getValues()[0].map(String));
    Object.keys(old).forEach(function (k) { if (!(k in rec)) rec[k] = old[k]; });
  }
  var line = line_(head, rec);
  if (row < 2) row = sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, head.length).setNumberFormat('@').setValues([line]);
  return obj_(head, line);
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

function saveEnterprise_(body) {
  var rec = upsert_('enterprises', body.record || {});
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
