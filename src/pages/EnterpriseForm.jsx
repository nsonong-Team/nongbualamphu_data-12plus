import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from '../components/Icon.jsx';
import Field from '../components/Field.jsx';
import { DISTRICTS, when } from '../lib/format.js';

const REPORTER_KEY = 'nbl12plus-reporter';
const remembered = () => { try { return localStorage.getItem(REPORTER_KEY) || ''; } catch { return ''; } };
const EMPTY = { product_id: '', district: '', name: '', address: '', phone: '', processed_products: '', processing_type: '', price: '',
  price_unit: '', raw_source: '', highlights: '', method: '', monthly_capacity: '', certified_products: '', standards: '',
  sales_place: '', online_channel: '', online_link: '', problems: '' };

export default function EnterpriseForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { enterprises, reports, products, save, remove } = useData();
  const existing = id !== 'new' ? enterprises.find(e => e.id === id) : null;
  const [f, setF] = useState(existing ? { ...existing } : { ...EMPTY, product_id: params.get('product') || '', updated_by: remembered() });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const up = k => e => setF(p => ({ ...p, [k]: e.target.value }));

  if (id !== 'new' && !existing) {
    return <div className="state">ไม่พบกลุ่มนี้ อาจถูกลบไปแล้ว <Link to="/entry/records?tab=enterprises">กลับไปที่ทำเนียบ</Link></div>;
  }
  const reportCount = existing ? reports.filter(r => r.enterprise_id === existing.id).length : 0;

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (!f.product_id) er.product_id = 'เลือกสินค้า';
    if (!f.name.trim()) er.name = 'กรอกชื่อกลุ่มหรือชื่อผู้ประกอบการ';
    if (!f.district) er.district = 'เลือกอำเภอ';
    if (f.price !== '' && isNaN(+f.price)) er.price = 'กรอกเป็นตัวเลข';
    if (!String(f.updated_by || '').trim()) er.updated_by = 'ระบุชื่อผู้กรอกและหน่วยงาน';
    const dup = enterprises.find(x => x.id !== f.id && x.product_id === f.product_id && x.name.trim() === f.name.trim());
    if (dup) er.name = 'มีกลุ่มชื่อนี้ในสินค้านี้อยู่แล้ว';
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true); setFailure('');
    try {
      const saved = await save('enterprises', { ...f, name: f.name.trim() });
      try { localStorage.setItem(REPORTER_KEY, String(f.updated_by).trim()); } catch { /* ignore */ }
      navigate(params.get('back') === 'report' ? `/entry/report/new?enterprise=${saved.id}` : '/entry/records?tab=enterprises',
        { state: { toast: `บันทึกข้อมูล ${saved.name} แล้ว` } });
    } catch (err) {
      setFailure(`บันทึกไม่สำเร็จ: ${err.message} ข้อมูลในฟอร์มยังอยู่ กดบันทึกอีกครั้งได้`);
      setSaving(false);
    }
  }

  async function del() {
    const msg = reportCount
      ? `กลุ่มนี้มีรายงาน ${reportCount} รายการ ถ้าลบกลุ่ม รายงานเหล่านั้นจะไม่มีชื่อกลุ่มกำกับ ลบถาวรใช่ไหม?`
      : 'ลบกลุ่มนี้ถาวรใช่ไหม? ลบแล้วกู้คืนไม่ได้';
    if (!window.confirm(msg)) return;
    setSaving(true);
    try { await remove('enterprises', f.id); navigate('/entry/records?tab=enterprises', { state: { toast: 'ลบกลุ่มแล้ว' } }); }
    catch (err) { setFailure(`ลบไม่สำเร็จ: ${err.message}`); setSaving(false); }
  }

  return (
    <>
      <nav className="crumbs" aria-label="ตำแหน่ง"><Link to="/entry">กรอกข้อมูล</Link><Icon name="chevron_right" size={16} /><Link to="/entry/records?tab=enterprises">ทำเนียบกลุ่ม</Link><Icon name="chevron_right" size={16} /><span>{existing ? 'แก้ไขกลุ่ม' : 'เพิ่มกลุ่ม'}</span></nav>
      <div className="pagehead">
        <h1>{existing ? existing.name : 'เพิ่มกลุ่ม/ผู้ประกอบการ'}
          <span className="sub">{existing ? `แก้ไขล่าสุดโดย ${existing.updated_by || 'ไม่ระบุ'}${existing.updated_at ? ` · ${when(existing.updated_at)}` : ''}` : 'ข้อมูลเครือข่ายสำหรับทำเนียบกลุ่มผู้ประกอบการ'}</span></h1>
        {existing && <Link className="btn" to={`/entry/report/new?enterprise=${existing.id}`}><Icon name="add" />เพิ่มรายงานของกลุ่มนี้</Link>}
      </div>

      <form className="form" onSubmit={submit} noValidate>
        <div className="form-main">
          {failure && <div className="notice bad" role="alert"><Icon name="error" /><span className="grow">{failure}</span></div>}
          <fieldset className="group">
            <legend>ข้อมูลกลุ่ม</legend>
            <Field label="สินค้าอัตลักษณ์" error={errors.product_id} required className="span-3">
              <select className="select" value={f.product_id} onChange={up('product_id')}>
                <option value="">เลือกสินค้า</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="อำเภอ" error={errors.district} required className="span-3">
              <select className="select" value={f.district} onChange={up('district')}>
                <option value="">เลือกอำเภอ</option>{DISTRICTS.map(d => <option key={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="ชื่อวิสาหกิจชุมชน / ผู้ประกอบการ" error={errors.name} required className="span-6">
              <input className="input" value={f.name} onChange={up('name')} placeholder="เช่น วิสาหกิจชุมชนกลุ่มข้าวคุณภาพบ้านข่าใหญ่" />
            </Field>
            <Field label="ที่อยู่" className="span-4"><input className="input" value={f.address} onChange={up('address')} placeholder="บ้านเลขที่ หมู่ ตำบล" /></Field>
            <Field label="เบอร์โทรศัพท์ติดต่อ" className="span-2"><input className="input" type="tel" value={f.phone} onChange={up('phone')} placeholder="08x-xxx-xxxx" /></Field>
          </fieldset>

          <fieldset className="group">
            <legend>ผลิตภัณฑ์และการผลิต</legend>
            <Field label="ผลิตภัณฑ์แปรรูป" className="span-3"><input className="input" value={f.processed_products} onChange={up('processed_products')} /></Field>
            <Field label="รูปแบบการแปรรูป" className="span-3"><input className="input" value={f.processing_type} onChange={up('processing_type')} placeholder="เช่น บรรจุถุงสุญญากาศ" /></Field>
            <Field label="ราคาขายต่อหน่วย (บาท)" error={errors.price} className="span-2"><input className="input" inputMode="decimal" value={f.price} onChange={up('price')} /></Field>
            <Field label="หน่วยของราคาขาย" className="span-2"><input className="input" value={f.price_unit} onChange={up('price_unit')} placeholder="เช่น บาทต่อถุง (1 กก.)" /></Field>
            <Field label="กำลังการผลิตเฉลี่ยต่อเดือน" className="span-2"><input className="input" value={f.monthly_capacity} onChange={up('monthly_capacity')} placeholder="เช่น 500 กก." /></Field>
            <Field label="แหล่งวัตถุดิบ" className="span-3"><input className="input" value={f.raw_source} onChange={up('raw_source')} placeholder="เช่น ปลูกเอง หรือรับซื้อจากสมาชิก" /></Field>
            <Field label="จุดเด่นของผลิตภัณฑ์" className="span-3"><input className="input" value={f.highlights} onChange={up('highlights')} /></Field>
            <Field label="วิธีการผลิตโดยย่อ" className="span-6"><textarea className="textarea" value={f.method} onChange={up('method')} /></Field>
          </fieldset>

          <fieldset className="group">
            <legend>มาตรฐานและช่องทางจำหน่าย</legend>
            <Field label="ผลิตภัณฑ์ที่ได้รับการรับรองมาตรฐาน" className="span-3"><input className="input" value={f.certified_products} onChange={up('certified_products')} /></Field>
            <Field label="มาตรฐานและการรับรองที่ได้รับ" className="span-3"><input className="input" value={f.standards} onChange={up('standards')} placeholder="เช่น OTOP, อย., มผช., GAP" /></Field>
            <Field label="สถานที่จำหน่าย" className="span-6"><input className="input" value={f.sales_place} onChange={up('sales_place')} placeholder="เช่น หน้าร้าน ตลาดชุมชน" /></Field>
            <Field label="ช่องทางจำหน่ายออนไลน์" className="span-3"><input className="input" value={f.online_channel} onChange={up('online_channel')} placeholder="เช่น เพจ Facebook, TikTok, Shopee" /></Field>
            <Field label="ลิงก์ช่องทางออนไลน์" className="span-3"><input className="input" type="url" value={f.online_link} onChange={up('online_link')} placeholder="https://" /></Field>
          </fieldset>

          <fieldset className="group">
            <legend>ปัญหาและผู้กรอก</legend>
            <Field label="ปัญหา อุปสรรค และความต้องการสนับสนุน" className="span-6"><textarea className="textarea" value={f.problems} onChange={up('problems')} /></Field>
            <Field label="ชื่อผู้กรอก / หน่วยงาน" error={errors.updated_by} required className="span-4"><input className="input" value={f.updated_by || ''} onChange={up('updated_by')} autoComplete="name" /></Field>
          </fieldset>
        </div>

        <aside className="form-side">
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}><Icon name="save" />{saving ? 'กำลังบันทึก…' : 'บันทึก'}</button>
            <Link className="btn btn-quiet" to="/entry/records?tab=enterprises">ยกเลิก</Link>
            {existing && <button type="button" className="btn btn-danger" onClick={del} disabled={saving}><Icon name="delete" />ลบกลุ่มนี้</button>}
          </div>
          {existing && <div className="summary"><span>รายงานของกลุ่มนี้: <b>{reportCount} รายการ</b></span></div>}
        </aside>
      </form>
    </>
  );
}
