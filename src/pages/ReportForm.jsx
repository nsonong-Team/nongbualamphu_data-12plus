import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from '../components/Icon.jsx';
import Field from '../components/Field.jsx';
import { MONTHS, YEARS, nowBE, num, when } from '../lib/format.js';

const UNITS = ['กิโลกรัม', 'ตัน', 'ถุง', 'ขวด', 'แพ็ค', 'ตัว', 'ผืน', 'ชิ้น', 'ต้น', 'ลิตร', 'ใบ'];
const REPORTER_KEY = 'nbl12plus-reporter';
const remembered = () => { try { return localStorage.getItem(REPORTER_KEY) || ''; } catch { return ''; } };

export default function ReportForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { reports, products, enterprises, save, remove, productById, enterpriseById } = useData();
  const existing = id !== 'new' ? reports.find(r => r.id === id) : null;
  const { year, month } = nowBE();
  const prefE = enterpriseById[params.get('enterprise')];

  const blank = {
    period: params.get('period') === 'yearly' ? 'yearly' : 'monthly',
    product_id: prefE?.product_id || params.get('product') || '',
    enterprise_id: prefE?.id || '',
    year: params.get('year') || String(params.get('period') === 'yearly' ? year - 1 : year),
    month: params.get('month') || String(month),
    item: '', quantity: '', unit: 'กิโลกรัม', revenue: '', forecast_next: '', note: '', reporter: remembered(),
  };
  const [f, setF] = useState(existing ? { ...existing } : blank);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const [savedNote, setSavedNote] = useState('');
  const up = (k, v) => setF(p => ({ ...p, [k]: v, ...(k === 'product_id' ? { enterprise_id: '', item: '' } : {}) }));

  const groupOptions = enterprises.filter(e => e.product_id === f.product_id).sort((a, b) => a.name.localeCompare(b.name, 'th'));
  const items = (productById[f.product_id]?.items || '').split(',').map(s => s.trim()).filter(Boolean);
  const monthly = f.period === 'monthly';

  const duplicate = useMemo(() => reports.find(r => r.id !== f.id && r.enterprise_id === f.enterprise_id && r.period === f.period
    && String(r.year) === String(f.year) && (!monthly || String(r.month) === String(f.month))
    && (r.item || '').trim() === (f.item || '').trim()), [reports, f, monthly]);

  if (id !== 'new' && !existing) {
    return <div className="state">ไม่พบรายการนี้ อาจถูกลบไปแล้ว <Link to="/entry/records">กลับไปที่รายการทั้งหมด</Link></div>;
  }

  function validate() {
    const e = {};
    if (!f.product_id) e.product_id = 'เลือกสินค้า';
    if (!f.enterprise_id) e.enterprise_id = 'เลือกกลุ่ม/ผู้ประกอบการ';
    if (f.quantity === '' && f.revenue === '') e.quantity = 'กรอกปริมาณหรือรายได้อย่างน้อยหนึ่งช่อง';
    for (const k of ['quantity', 'revenue', 'forecast_next']) if (f[k] !== '' && (isNaN(+f[k]) || +f[k] < 0)) e[k] = 'กรอกเป็นตัวเลข 0 ขึ้นไป';
    if (f.quantity !== '' && !f.unit) e.unit = 'ระบุหน่วย';
    if (!f.reporter.trim()) e.reporter = 'ระบุชื่อผู้กรอกและหน่วยงาน';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(next) {
    if (!validate()) return;
    setSaving(true); setFailure('');
    try {
      const rec = { ...f, month: monthly ? f.month : '', forecast_next: monthly ? f.forecast_next : '' };
      const saved = await save('reports', rec);
      try { localStorage.setItem(REPORTER_KEY, f.reporter.trim()); } catch { /* ignore */ }
      const label = `${enterpriseById[saved.enterprise_id]?.name || ''}`;
      if (next) {
        setF({ ...blank, period: f.period, product_id: f.product_id, year: f.year, month: f.month, unit: f.unit, item: f.item, reporter: f.reporter });
        setErrors({});
        navigate('/entry/report/new', { replace: true, state: {} });
        setFailure('');
        window.scrollTo(0, 0);
        setSavedNote(`บันทึก ${label} แล้ว กรอกกลุ่มถัดไปได้เลย`);
      } else {
        navigate('/entry/records?tab=reports', { state: { toast: `บันทึกรายงานของ ${label} แล้ว` } });
      }
    } catch (e) {
      setFailure(`บันทึกไม่สำเร็จ: ${e.message} ข้อมูลในฟอร์มยังอยู่ กดบันทึกอีกครั้งได้`);
    } finally {
      setSaving(false);
    }
  }
  async function del() {
    if (!window.confirm('ลบรายงานนี้ถาวรใช่ไหม? ลบแล้วกู้คืนไม่ได้')) return;
    setSaving(true);
    try {
      await remove('reports', f.id);
      navigate('/entry/records?tab=reports', { state: { toast: 'ลบรายงานแล้ว' } });
    } catch (e) { setFailure(`ลบไม่สำเร็จ: ${e.message}`); setSaving(false); }
  }

  return (
    <>
      <nav className="crumbs" aria-label="ตำแหน่ง"><Link to="/entry">กรอกข้อมูล</Link><Icon name="chevron_right" size={16} /><Link to="/entry/records?tab=reports">รายการทั้งหมด</Link><Icon name="chevron_right" size={16} /><span>{existing ? 'แก้ไขรายงาน' : 'รายงานใหม่'}</span></nav>
      <div className="pagehead">
        <h1>{existing ? 'แก้ไขรายงาน' : `รายงาน${monthly ? 'รายเดือน' : 'รายปี'}`}
          <span className="sub">{existing ? `แก้ไขล่าสุดโดย ${existing.reporter || 'ไม่ระบุ'} · ${when(existing.updated_at)}` : 'แบบรายงานข้อมูลการผลิตและรายได้'}</span></h1>
        <div className="seg" role="group" aria-label="ประเภทรายงาน">
          <button type="button" aria-pressed={monthly} onClick={() => up('period', 'monthly')}>รายเดือน</button>
          <button type="button" aria-pressed={!monthly} onClick={() => up('period', 'yearly')}>รายปี</button>
        </div>
      </div>

      <form className="form" onSubmit={e => { e.preventDefault(); submit(false); }} noValidate>
        <div className="form-main">
          {savedNote && <div className="notice"><Icon name="check_circle" /><span className="grow">{savedNote}</span></div>}
          {failure && <div className="notice bad" role="alert"><Icon name="error" /><span className="grow">{failure}</span></div>}

          <fieldset className="group">
            <legend>กลุ่มและช่วงเวลา</legend>
            <Field error={errors.product_id} label="สินค้าอัตลักษณ์" className="span-3" required>
              <select className="select" value={f.product_id} onChange={e => up('product_id', e.target.value)}>
                <option value="">เลือกสินค้า</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field error={errors.enterprise_id} label="กลุ่มวิสาหกิจชุมชน / ผู้ประกอบการ" className="span-3" required
              help={f.product_id && groupOptions.length === 0 ? <>ยังไม่มีกลุ่มของสินค้านี้ <Link to={`/entry/enterprise/new?back=report&product=${f.product_id}`}>เพิ่มกลุ่มใหม่</Link></> : <>ไม่มีในรายการ? <Link to={`/entry/enterprise/new?back=report${f.product_id ? `&product=${f.product_id}` : ''}`}>เพิ่มกลุ่มใหม่</Link></>}>
              <select className="select" value={f.enterprise_id} onChange={e => up('enterprise_id', e.target.value)} disabled={!f.product_id}>
                <option value="">{f.product_id ? 'เลือกกลุ่ม' : 'เลือกสินค้าก่อน'}</option>
                {groupOptions.map(e => <option key={e.id} value={e.id}>{e.name}{e.district ? ` (อ.${e.district})` : ''}</option>)}
              </select>
            </Field>
            <Field error={errors.year} label="ปี พ.ศ." className={monthly ? 'span-2' : 'span-3'} required>
              <select className="select" value={f.year} onChange={e => up('year', e.target.value)}>{YEARS.map(y => <option key={y}>{y}</option>)}</select>
            </Field>
            {monthly && (
              <Field error={errors.month} label="เดือนที่รายงาน" className="span-2" required>
                <select className="select" value={f.month} onChange={e => up('month', e.target.value)}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
              </Field>
            )}
            <Field error={errors.item} label="ผลิตภัณฑ์" className={monthly ? 'span-2' : 'span-3'} help={items.length ? 'เลือกจากรายการ หรือพิมพ์เอง' : ''}>
              <input className="input" list="items" value={f.item} onChange={e => up('item', e.target.value)} placeholder="เช่น ข้าวฮาง, สารกาแฟ" />
              <datalist id="items">{items.map(i => <option key={i} value={i} />)}</datalist>
            </Field>
          </fieldset>

          {duplicate && (
            <div className="notice" role="status">
              <Icon name="info" />
              <span className="grow">กลุ่มนี้มีรายงาน{monthly ? `เดือน${MONTHS[+f.month - 1]}` : 'ปี'} {f.year}{f.item ? ` (${f.item})` : ''} อยู่แล้ว: {num(duplicate.quantity)} {duplicate.unit} รายได้ {num(duplicate.revenue)} บาท</span>
              <Link className="btn btn-sm" to={`/entry/report/${duplicate.id}`}>แก้ไขรายการเดิม</Link>
            </div>
          )}

          <fieldset className="group">
            <legend>ผลผลิตและรายได้</legend>
            <Field error={errors.quantity} label="ปริมาณผลผลิต" className="span-2">
              <input className="input" inputMode="decimal" value={f.quantity} onChange={e => up('quantity', e.target.value.replace(/,/g, ''))} placeholder="0" />
            </Field>
            <Field error={errors.unit} label="หน่วย" className="span-2" help="เช่น กิโลกรัม ผืน ชิ้น">
              <input className="input" list="units" value={f.unit} onChange={e => up('unit', e.target.value)} />
              <datalist id="units">{UNITS.map(u => <option key={u} value={u} />)}</datalist>
            </Field>
            <Field error={errors.revenue} label="รายได้ (บาท)" className="span-2">
              <input className="input" inputMode="decimal" value={f.revenue} onChange={e => up('revenue', e.target.value.replace(/,/g, ''))} placeholder="0" />
            </Field>
            {monthly && (
              <Field error={errors.forecast_next} label="ประมาณการผลผลิตเดือนถัดไป" className="span-3" help={`ในหน่วยเดียวกัน (${f.unit || 'หน่วย'}) ใช้ช่วยหาตลาดล่วงหน้า`}>
                <input className="input" inputMode="decimal" value={f.forecast_next} onChange={e => up('forecast_next', e.target.value.replace(/,/g, ''))} placeholder="0" />
              </Field>
            )}
            <Field error={errors.note} label="หมายเหตุ" className={monthly ? 'span-3' : 'span-6'}>
              <input className="input" value={f.note} onChange={e => up('note', e.target.value)} />
            </Field>
          </fieldset>

          <fieldset className="group">
            <legend>ผู้รายงานข้อมูล</legend>
            <Field error={errors.reporter} label="ชื่อผู้กรอก / หน่วยงาน" className="span-4" required help="เว็บจะจำชื่อนี้ไว้ในเครื่องนี้สำหรับครั้งต่อไป">
              <input className="input" value={f.reporter} onChange={e => up('reporter', e.target.value)} placeholder="เช่น สมชาย ใจดี · สำนักงานเกษตรอำเภอ" autoComplete="name" />
            </Field>
          </fieldset>
        </div>

        <aside className="form-side">
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}><Icon name="save" />{saving ? 'กำลังบันทึก…' : 'บันทึก'}</button>
            {!existing && <button type="button" className="btn" disabled={saving} onClick={() => submit(true)}><Icon name="playlist_add" />บันทึกแล้วกรอกกลุ่มถัดไป</button>}
            <Link className="btn btn-quiet" to="/entry/records?tab=reports">ยกเลิก</Link>
            {existing && <button type="button" className="btn btn-danger" onClick={del} disabled={saving}><Icon name="delete" />ลบรายงานนี้</button>}
          </div>
          <div className="summary" aria-live="polite">
            <span>สินค้า: <b>{productById[f.product_id]?.name || '—'}</b></span>
            <span>กลุ่ม: <b>{enterpriseById[f.enterprise_id]?.name || '—'}</b></span>
            <span>ช่วงเวลา: <b>{monthly ? `${MONTHS[+f.month - 1]} ` : 'ทั้งปี '}{f.year}</b></span>
            <span>รายได้: <b>{f.revenue ? `${num(f.revenue)} บาท` : '—'}</b></span>
          </div>
        </aside>
      </form>
    </>
  );
}
