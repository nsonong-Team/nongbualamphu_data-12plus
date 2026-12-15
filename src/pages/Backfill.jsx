import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from '../components/Icon.jsx';
import Field from '../components/Field.jsx';
import Combobox, { historyOptions, mergeOptions } from '../components/Combobox.jsx';
import { LockNotice } from '../components/Login.jsx';
import { MONTHS, YEARS, nowBE, num } from '../lib/format.js';

const UNITS = ['กิโลกรัม', 'ตัน', 'ถุง', 'ขวด', 'แพ็ค', 'ตัว', 'ผืน', 'ชิ้น', 'ต้น', 'ลิตร', 'ใบ'];
const REPORTER_KEY = 'nbl12plus-reporter';
const remembered = () => { try { return localStorage.getItem(REPORTER_KEY) || ''; } catch { return ''; } };
const clean = v => v.replace(/,/g, '').trim();
const bad = v => v !== '' && (isNaN(+v) || +v < 0);

/**
 * กรอกย้อนหลังหลายเดือน (หรือหลายปี) ของกลุ่มเดียวในตารางเดียว
 * แถวที่มีรายงานอยู่แล้วจะเติมค่าเดิมให้ แก้แล้วบันทึกทับรายการเดิม ไม่เกิดรายการซ้ำ
 */
export default function Backfill() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { products, enterprises, reports, enterpriseById, productById, itemsOf, saveMany, remove, editor } = useData();
  const now = nowBE();
  const prefE = enterpriseById[params.get('enterprise')];

  const [period, setPeriod] = useState(params.get('period') === 'yearly' ? 'yearly' : 'monthly');
  const [productId, setProductId] = useState(prefE?.product_id || params.get('product') || '');
  const [enterpriseId, setEnterpriseId] = useState(prefE?.id || '');
  const [year, setYear] = useState(params.get('year') || String(now.year));
  // ผลิตภัณฑ์เริ่มต้น: ตามลิงก์ หรือผลิตภัณฑ์ที่กลุ่มนี้รายงานล่าสุด
  const [item, setItem] = useState(() => params.get('item') ?? ([...reports].filter(r => r.enterprise_id === prefE?.id)
    .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))[0]?.item || ''));
  const [unit, setUnit] = useState(null); // null = ใช้หน่วยของรายงานเดิม
  const [reporter, setReporter] = useState(remembered());
  const [edits, setEdits] = useState({}); // key → {quantity, revenue, note}
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const monthly = period === 'monthly';

  // แถวของตาราง: 12 เดือนของปีที่เลือก หรือ 3 ปีย้อนหลัง
  const slots = monthly
    ? MONTHS.map((m, i) => ({ key: String(i + 1), label: m, future: +year === now.year && i + 1 > now.month, year, month: String(i + 1) }))
    : YEARS.map(y => ({ key: y, label: `ปี ${y}`, future: false, year: y, month: '' }));

  const existing = useMemo(() => {
    const out = {};
    for (const r of reports) {
      if (r.enterprise_id !== enterpriseId || r.period !== period || (r.item || '').trim() !== item.trim()) continue;
      if (monthly && String(r.year) !== String(year)) continue;
      out[monthly ? String(+r.month) : String(r.year)] = r;
    }
    return out;
  }, [reports, enterpriseId, period, item, year, monthly]);

  // หน่วยเริ่มต้น: ตามรายงานเดิมของกลุ่มนี้ ถ้ามี
  const existingUnit = Object.values(existing).find(r => r.unit)?.unit;
  const shownUnit = unit ?? existingUnit ?? 'กิโลกรัม';

  const value = (key, k) => (edits[key] && k in edits[key] ? edits[key][k] : existing[key]?.[k === 'quantity' ? 'quantity' : k] ?? '');
  const setCell = (key, k, v) => setEdits(p => ({ ...p, [key]: { ...p[key], [k]: k === 'note' ? v : v.replace(/,/g, '') } }));
  const resetEdits = () => { setEdits({}); setErrors({}); setFailure(''); };
  const changeKey = fn => v => { if (Object.keys(edits).length && !window.confirm('ตัวเลขที่พิมพ์ไว้ในตารางยังไม่ได้บันทึก เปลี่ยนแล้วจะหายไป ตกลงไหม?')) return; fn(v); resetEdits(); setUnit(null); };

  const groupOptions = enterprises.filter(e => e.product_id === productId).sort((a, b) => a.name.localeCompare(b.name, 'th'))
    .map(e => ({ value: e.id, label: e.name, hint: e.district ? `อ.${e.district}` : '' }));
  const productReports = reports.filter(r => r.product_id === productId);
  const itemOptions = mergeOptions(
    itemsOf(enterpriseById[enterpriseId]).map(it => it.name).filter(Boolean).map(v => ({ value: v, group: 'ผลิตภัณฑ์ของกลุ่มนี้' })),
    (productById[productId]?.items || '').split(',').map(s => s.trim()).filter(Boolean).map(v => ({ value: v, group: 'ผลิตภัณฑ์ของสินค้านี้' })),
    historyOptions(productReports, 'item', { group: 'ที่เคยกรอกไว้' }),
  );
  const unitOptions = mergeOptions(historyOptions(productReports, 'unit', { group: 'ที่ใช้กับสินค้านี้' }), UNITS.map(v => ({ value: v, group: 'หน่วยทั่วไป' })));

  const rows = slots.map(s => {
    const q = clean(String(value(s.key, 'quantity'))), rv = clean(String(value(s.key, 'revenue'))), note = String(value(s.key, 'note'));
    const old = existing[s.key];
    const unitMoved = !!editor && !!old && q !== '' && unit != null && unit !== (old.unit || '');
    const changed = unitMoved || (!!edits[s.key] && (!old ? q !== '' || rv !== '' : q !== clean(old.quantity || '') || rv !== clean(old.revenue || '') || note !== (old.note || '')));
    const cleared = old && q === '' && rv === '';
    return { ...s, q, rv, note, old, changed, cleared, filled: q !== '' || rv !== '', ro: s.future || (!!old && !editor) };
  });
  const totalQ = rows.reduce((a, r) => a + (+r.q || 0), 0);
  const totalR = rows.reduce((a, r) => a + (+r.rv || 0), 0);
  const toSave = rows.filter(r => r.changed && r.filled);
  const toDelete = rows.filter(r => r.changed && r.cleared);

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (!productId) er.product = 'เลือกสินค้า';
    if (!enterpriseId) er.enterprise = 'เลือกกลุ่ม/ผู้ประกอบการ';
    if (!shownUnit) er.unit = 'ระบุหน่วย';
    if (!reporter.trim()) er.reporter = 'ระบุชื่อผู้กรอกและหน่วยงาน';
    rows.forEach(r => { if (bad(r.q) || bad(r.rv)) er[`row${r.key}`] = 'กรอกเป็นตัวเลข 0 ขึ้นไป'; });
    if (!toSave.length && !toDelete.length && !Object.keys(er).length) er.table = 'ยังไม่มีแถวที่เพิ่มหรือแก้ไข';
    setErrors(er);
    if (Object.keys(er).length) {
      setTimeout(() => document.querySelector('.field.invalid, .grid-entry .pill.bad, .err-block')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30);
      return;
    }
    if (toDelete.length && !window.confirm(`ลบรายงาน ${toDelete.map(r => r.label).join(', ')} ที่ล้างค่าออกจนว่าง ใช่ไหม? ลบแล้วกู้คืนไม่ได้`)) return;
    setSaving(true); setFailure('');
    try {
      if (toSave.length) {
        await saveMany('reports', toSave.map(r => ({
          ...(r.old || {}), enterprise_id: enterpriseId, product_id: productId, period, year: r.year, month: r.month,
          item: item.trim(), quantity: r.q, unit: r.q === '' ? '' : shownUnit, revenue: r.rv, note: r.note, reporter: reporter.trim(),
          forecast_next: r.old?.forecast_next || '',
        })));
      }
      for (const r of toDelete) await remove('reports', r.old.id);
      try { localStorage.setItem(REPORTER_KEY, reporter.trim()); } catch { /* ignore */ }
      resetEdits();
      setUnit(null);
      navigate(pathname + search, { replace: true, state: { toast: `บันทึก ${toSave.length} แถว${toDelete.length ? ` ลบ ${toDelete.length} แถว` : ''} ของ ${enterpriseById[enterpriseId]?.name || ''} แล้ว` } });
    } catch (err) {
      setFailure(`บันทึกไม่สำเร็จ: ${err.message} ตัวเลขในตารางยังอยู่ กดบันทึกอีกครั้งได้`);
    } finally { setSaving(false); }
  }

  const ready = productId && enterpriseId;
  return (
    <>
      <nav className="crumbs" aria-label="ตำแหน่ง"><Link to="/entry">กรอกข้อมูล</Link><Icon name="chevron_right" size={16} /><span>กรอกย้อนหลังหลายเดือน</span></nav>
      <div className="pagehead">
        <h1>กรอกย้อนหลัง<span className="sub">กรอกหลาย{monthly ? 'เดือน' : 'ปี'}ของกลุ่มเดียวในตารางเดียว แถวที่เคยรายงานไว้จะขึ้นค่าเดิมให้แก้ได้</span></h1>
        <div className="seg" role="group" aria-label="ประเภทรายงาน">
          <button type="button" aria-pressed={monthly} onClick={() => changeKey(setPeriod)('monthly')}>รายเดือน</button>
          <button type="button" aria-pressed={!monthly} onClick={() => changeKey(setPeriod)('yearly')}>รายปี</button>
        </div>
      </div>

      <form className="form form-wide" onSubmit={submit} noValidate>
        <div className="form-main">
          {failure && <div className="notice bad" role="alert"><Icon name="error" /><span className="grow">{failure}</span></div>}

          <fieldset className="group">
            <legend>กลุ่มและผลิตภัณฑ์</legend>
            <Field error={errors.product} label="สินค้าอัตลักษณ์" className="span-2" required>
              <select className="select" value={productId} onChange={e => changeKey(v => { setProductId(v); setEnterpriseId(''); setItem(''); })(e.target.value)}>
                <option value="">เลือกสินค้า</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field error={errors.enterprise} label="กลุ่มวิสาหกิจชุมชน / ผู้ประกอบการ" className="span-4" required>
              {lid => <Combobox labelledBy={lid} strict value={enterpriseId} onChange={changeKey(setEnterpriseId)} options={groupOptions}
                disabled={!productId} placeholder={productId ? 'เลือกกลุ่ม' : 'เลือกสินค้าก่อน'} searchPlaceholder="ค้นหาชื่อกลุ่มหรืออำเภอ" />}
            </Field>
            {monthly && (
              <Field label="ปี พ.ศ." className="span-2" required>
                <select className="select" value={year} onChange={e => changeKey(setYear)(e.target.value)}>{YEARS.map(y => <option key={y}>{y}</option>)}</select>
              </Field>
            )}
            <Field label="ผลิตภัณฑ์" className={monthly ? 'span-2' : 'span-3'} help="แยกตารางตามผลิตภัณฑ์ เว้นว่างได้ถ้ารายงานรวม">
              {lid => <Combobox labelledBy={lid} value={item} onChange={changeKey(setItem)} options={itemOptions} disabled={!productId} placeholder="เลือก หรือพิมพ์เอง" />}
            </Field>
            <Field error={errors.unit} label="หน่วยของปริมาณ" className={monthly ? 'span-2' : 'span-3'} required>
              {lid => <Combobox labelledBy={lid} value={shownUnit} onChange={setUnit} options={unitOptions} placeholder="เลือกหน่วย" />}
            </Field>
          </fieldset>

          <fieldset className="group group-table">
            <legend>{monthly ? `ผลผลิตและรายได้รายเดือน ปี ${year}` : 'ผลผลิตและรายได้รายปี'}</legend>
            {ready && Object.keys(existing).length > 0 && <div className="span-6"><LockNotice what="แก้หรือลบเดือนที่รายงานไว้แล้ว (เดือนที่ยังว่างกรอกเพิ่มได้เลย)" /></div>}
            {!ready ? <div className="empty span-6"><b>เลือกสินค้าและกลุ่มก่อน</b>ตารางจะขึ้นพร้อมตัวเลขที่เคยรายงานไว้</div> : (
              <div className="tablewrap span-6">
                <table className="ledger grid-entry">
                  <thead><tr><th>{monthly ? 'เดือน' : 'ปี'}</th><th className="r">ปริมาณ ({shownUnit || 'หน่วย'})</th><th className="r">รายได้ (บาท)</th><th>หมายเหตุ</th><th>สถานะ</th></tr></thead>
                  <tbody>
                    {rows.map(r => (
                      <tr key={r.key} className={r.future ? 'off' : r.changed ? 'dirty' : ''}>
                        <th scope="row">{r.label}</th>
                        <td><input className="input num" inputMode="decimal" aria-label={`ปริมาณ ${r.label}`} disabled={r.ro}
                          value={value(r.key, 'quantity')} onChange={e => setCell(r.key, 'quantity', e.target.value)} placeholder={r.future ? '' : '0'} /></td>
                        <td><input className="input num" inputMode="decimal" aria-label={`รายได้ ${r.label}`} disabled={r.ro}
                          value={value(r.key, 'revenue')} onChange={e => setCell(r.key, 'revenue', e.target.value)} placeholder={r.future ? '' : '0'} /></td>
                        <td><input className="input" aria-label={`หมายเหตุ ${r.label}`} disabled={r.ro}
                          value={value(r.key, 'note')} onChange={e => setCell(r.key, 'note', e.target.value)} /></td>
                        <td className="nowrap">
                          {errors[`row${r.key}`] ? <span className="pill bad">{errors[`row${r.key}`]}</span>
                            : r.future ? <span className="muted">ยังไม่ถึง</span>
                              : r.changed ? <span className="pill warn">{r.cleared ? 'จะลบ' : r.old ? 'แก้ไข' : 'ใหม่'}</span>
                                : r.old ? <span className="pill ok">{editor ? 'มีแล้ว' : 'มีแล้ว · ล็อก'}</span> : <span className="muted">ว่าง</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td>รวม</td><td className="r">{num(totalQ)}</td><td className="r">{num(totalR)}</td><td colSpan={2} /></tr></tfoot>
                </table>
              </div>
            )}
            {errors.table && <p className="err-block span-6">{errors.table}</p>}
          </fieldset>

          <fieldset className="group">
            <legend>ผู้รายงานข้อมูล</legend>
            <Field error={errors.reporter} label="ชื่อผู้กรอก / หน่วยงาน" className="span-4" required help="เว็บจะจำชื่อนี้ไว้ในเครื่องนี้สำหรับครั้งต่อไป">
              <input className="input" value={reporter} onChange={e => setReporter(e.target.value)} placeholder="เช่น สมชาย ใจดี · สำนักงานเกษตรอำเภอ" autoComplete="name" />
            </Field>
          </fieldset>
        </div>

        <aside className="form-side">
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving || !ready}><Icon name="save" />{saving ? 'กำลังบันทึก…' : `บันทึก${toSave.length + toDelete.length ? ` ${toSave.length + toDelete.length} แถว` : ''}`}</button>
            <button type="button" className="btn" disabled={saving || (!Object.keys(edits).length && unit == null)} onClick={() => { resetEdits(); setUnit(null); }}><Icon name="undo" />ล้างที่แก้</button>
            {enterpriseId && <Link className="btn btn-quiet" to={`/entry/enterprise/${enterpriseId}`}>ดูข้อมูลกลุ่ม</Link>}
          </div>
          <div className="summary" aria-live="polite">
            <span>กลุ่ม: <b>{enterpriseById[enterpriseId]?.name || '—'}</b></span>
            <span>รายงานที่มีอยู่: <b>{Object.keys(existing).length} {monthly ? 'เดือน' : 'ปี'}</b></span>
            <span>รอบันทึก: <b>{toSave.length} แถว</b>{toDelete.length ? <> · จะลบ <b>{toDelete.length}</b></> : null}</span>
          </div>
        </aside>
      </form>
    </>
  );
}
