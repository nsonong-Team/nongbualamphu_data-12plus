import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import { newId } from '../data/api.js';
import Icon from '../components/Icon.jsx';
import Field from '../components/Field.jsx';
import Combobox, { historyOptions, mergeOptions } from '../components/Combobox.jsx';
import { ChoiceList } from '../components/Choices.jsx';
import DraftNotice from '../components/DraftNotice.jsx';
import { MapInput, PhotoInput } from '../components/GroupMedia.jsx';
import { LockNotice } from '../components/Login.jsx';
import CostSection, { costError } from '../components/CostSection.jsx';
import { costColumns, decodeCosts, encodeCosts } from '../lib/cost.js';
import { useDraft } from '../lib/draft.js';
import { similarNames } from '../lib/search.js';
import { DISTRICTS, when } from '../lib/format.js';
import { OFFLINE, ONLINE, PROBLEMS, OTHER, PROCESSING, RAW_SOURCES, STANDARDS, SUPPORTS, legacyLists, listLabels, showChoices, tidyList, toChoices, todayISO } from '../lib/enterprise.js';

const REPORTER_KEY = 'nbl12plus-reporter-v2';
const remembered = () => {
  try { return JSON.parse(localStorage.getItem(REPORTER_KEY)) || {}; } catch { return {}; }
};
const GROUP = { product_id: '', district: '', name: '', address: '', phone: '', online_channels: '', offline_channels: '',
  problem_list: '', problem_detail: '', support_list: '', support_detail: '',
  reporter_name: '', reporter_org: '', reporter_position: '', reporter_phone: '', entry_date: '', map_link: '', photo_url: '' };
const ITEM = { name: '', price: '', price_unit: '', monthly_capacity: '', processing_type: '', raw_source: '', highlights: '', method: '',
  cost_area_rai: '', cost_yield: '', cost_yield_unit: '', cost_variable: '', cost_fixed: '' };
// drop blank "อื่น ๆ" rows; a row with money but no name is kept as "อื่น ๆ"
const tidyCosts = v => encodeCosts(decodeCosts(v).filter(r => r.label || r.amount)
  .map(r => ({ label: r.label || 'อื่น ๆ', amount: r.amount.replace(/,/g, '') })));
const plain = v => String(v ?? '').replace(/,/g, '').trim();
const CERT = { item_id: '', standard: '', cert_no: '', issued_date: '', expiry_date: '' };
// older single-product columns, moved into products/certifications on save
const LEGACY = ['processing_type', 'price', 'price_unit', 'raw_source', 'highlights', 'method', 'monthly_capacity',
  'online_channel', 'online_link', 'sales_place', 'problems'];

/** "2029-01-14" → "14/01/2572" */
const thaiDate = iso => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${+m[1] + 543}` : '';
};

/** Header row of a foldable card: click to open/close, one-line summary while closed. */
function CardHead({ open, onToggle, title, meta, badge, bad, onDelete, deleteLabel }) {
  return (
    <legend className="card-head">
      <button type="button" className="card-toggle" aria-expanded={open} onClick={onToggle}>
        <Icon name="expand_more" className="card-chev" />
        <span className="card-text">
          <span className="card-title">{title}{badge}{bad && <span className="pill bad">มีช่องที่ต้องแก้</span>}</span>
          {!open && meta && <span className="card-meta">{meta}</span>}
        </span>
      </button>
      <button type="button" className="btn btn-quiet btn-sm btn-danger" onClick={onDelete} aria-label={deleteLabel}><Icon name="delete" size={18} /><span className="hide-sm">ลบ</span></button>
    </legend>
  );
}

const PROCESSING_OPTS = [...PROCESSING, OTHER];
const RAW_OPTS = [...RAW_SOURCES, OTHER];
const STD_OPTS = [...STANDARDS, OTHER];

const pick = (src, shape) => Object.fromEntries(Object.keys(shape).map(k => [k, src?.[k] ?? shape[k]]));
const blankItem = () => ({ id: newId('items'), ...ITEM });

export default function EnterpriseForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { enterprises, products, items: allItems, reports, saveEnterprise, remove, itemsOf, certsOf, editor } = useData();
  const existing = id !== 'new' ? enterprises.find(e => e.id === id) : null;
  const locked = !!existing && !editor; // กลุ่มเดิม: ดูได้ แต่แก้/ลบได้เมื่อเข้าสู่ระบบ
  const me = remembered();
  const initial = existing
    ? { id: existing.id, ...pick({ ...existing, ...legacyLists(existing) }, GROUP),
      // older records have no reporter details: offer this browser's last ones
      ...(existing.reporter_name ? {} : { reporter_name: me.name || '', reporter_org: me.org || '', reporter_position: me.position || '', reporter_phone: me.phone || '' }),
      items: itemsOf(existing).map(it => ({ id: it.id, ...pick(it, ITEM),
        processing_type: toChoices(it.processing_type, PROCESSING_OPTS, { otherOnly: true }), raw_source: toChoices(it.raw_source, RAW_OPTS, { otherOnly: true }) })),
      certs: certsOf(existing).map(c => ({ id: c.id, ...pick(c, CERT), standard: toChoices(c.standard, STD_OPTS, { otherOnly: true }) })) }
    : { ...GROUP, product_id: params.get('product') || '', entry_date: todayISO(),
      reporter_name: me.name || '', reporter_org: me.org || '', reporter_position: me.position || '', reporter_phone: me.phone || '',
      items: [{ id: 'new-item-1', ...ITEM }], certs: [] };
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  // one card open at a time; a brand-new form starts with its first product open
  const [openItem, setOpenItem] = useState(existing ? null : initial.items[0]?.id);
  const [openCert, setOpenCert] = useState(null);
  const { search } = useLocation();
  const draft = useDraft(existing ? `enterprise2:${id}` : `enterprise2:new${search}`, f, setF, initial);

  const up = k => e => setF(p => ({ ...p, [k]: e.target.value }));
  const set = k => v => setF(p => ({ ...p, [k]: v }));
  const setItem = (i, k) => v => setF(p => ({ ...p, items: p.items.map((x, j) => (j === i ? { ...x, [k]: v?.target ? v.target.value : v } : x)) }));
  const setCert = (i, k) => v => setF(p => ({ ...p, certs: p.certs.map((x, j) => (j === i ? { ...x, [k]: v?.target ? v.target.value : v } : x)) }));
  const reveal = cardId => setTimeout(() => document.getElementById(cardId)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30);
  const addItem = () => {
    const it = blankItem();
    setF(p => ({ ...p, items: [...p.items, it] }));
    setOpenItem(it.id);
    reveal(`card-${it.id}`);
  };
  const dropItem = i => setF(p => {
    const gone = p.items[i];
    return { ...p, items: p.items.filter((_, j) => j !== i), certs: p.certs.map(c => (c.item_id === gone.id ? { ...c, item_id: '' } : c)) };
  });
  const addCert = () => {
    const c = { id: newId('certs'), ...CERT, item_id: f.items.length === 1 ? f.items[0].id : '' };
    setF(p => ({ ...p, certs: [...p.certs, c] }));
    setOpenCert(c.id);
    reveal(`card-${c.id}`);
  };
  const dropCert = i => setF(p => ({ ...p, certs: p.certs.filter((_, j) => j !== i) }));

  // choices offered from what every agency has already entered, this product's first
  const productItems = (products.find(p => p.id === f.product_id)?.items || '').split(',').map(x => x.trim()).filter(Boolean)
    .map(v => ({ value: v, group: 'ผลิตภัณฑ์ของสินค้านี้' }));
  const sameProductItems = allItems.filter(it => enterprises.find(e => e.id === it.enterprise_id)?.product_id === f.product_id);
  const nameOpts = mergeOptions(productItems, historyOptions(sameProductItems, 'name', { group: 'กลุ่มอื่นในสินค้านี้กรอกไว้' }),
    historyOptions(allItems, 'name', { group: 'ที่เคยกรอกไว้ทั้งหมด' }));
  const unitOpts = mergeOptions(historyOptions(allItems, 'price_unit', { group: 'ที่เคยกรอกไว้' }),
    ['บาท/กิโลกรัม', 'บาท/ถุง', 'บาท/ขวด', 'บาท/กล่อง', 'บาท/ชิ้น', 'บาท/ผืน'].map(v => ({ value: v, group: 'หน่วยทั่วไป' })));
  const orgOpts = historyOptions(enterprises, 'reporter_org', { group: 'หน่วยงานที่เคยกรอก' });

  if (id !== 'new' && !existing) {
    return <div className="state">ไม่พบกลุ่มนี้ อาจถูกลบไปแล้ว <Link to="/entry/records?tab=enterprises">กลับไปที่ทำเนียบ</Link></div>;
  }
  const reportCount = existing ? reports.filter(r => r.enterprise_id === existing.id).length : 0;
  const dup = f.name.trim() && f.product_id
    ? enterprises.find(x => x.id !== f.id && x.product_id === f.product_id && x.name.trim() === f.name.trim()) : null;
  // ชื่อที่คล้ายกัน (สะกดต่างเล็กน้อย) ช่วยกันเพิ่มกลุ่มเดิมซ้ำ; ชื่อตรงกันทุกตัวอักษรมีกล่องเตือน dup อยู่แล้ว
  const similar = locked ? [] : similarNames(f.name, enterprises, { exclude: f.id }).filter(x => x.id !== dup?.id)
    .sort((a, b) => (b.product_id === f.product_id) - (a.product_id === f.product_id));
  const itemLabel = (it, i) => it.name.trim() || `ผลิตภัณฑ์ที่ ${i + 1}`;
  const certifiedIds = new Set(f.certs.filter(c => c.standard).map(c => c.item_id).filter(Boolean));
  const today = todayISO();

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (!f.product_id) er.product_id = 'เลือกสินค้า';
    if (!f.name.trim()) er.name = 'กรอกชื่อกลุ่มหรือชื่อผู้ประกอบการ';
    else if (dup) er.name = 'มีกลุ่มชื่อนี้ในสินค้านี้อยู่แล้ว';
    if (!f.district) er.district = 'เลือกอำเภอ';
    if (!f.items.length) er.items = 'เพิ่มผลิตภัณฑ์อย่างน้อย 1 รายการ';
    f.items.forEach((it, i) => {
      if (!it.name.trim()) er[`item${i}`] = 'กรอกชื่อผลิตภัณฑ์';
      if (it.price !== '' && isNaN(+it.price)) er[`price${i}`] = 'กรอกเป็นตัวเลข';
      const ce = costError(it);
      if (ce) er[`cost${i}`] = ce;
    });
    f.certs.forEach((c, i) => {
      const touched = c.standard || c.cert_no || c.issued_date || c.expiry_date;
      if (!touched) return;
      if (!c.item_id) er[`citem${i}`] = 'เลือกผลิตภัณฑ์';
      if (!listLabels(c.standard).length) er[`cstd${i}`] = 'เลือกหรือระบุมาตรฐานอย่างน้อย 1 ข้อ';
      if (c.issued_date && c.expiry_date && c.expiry_date < c.issued_date) er[`cexp${i}`] = 'วันหมดอายุต้องหลังวันที่ได้รับ';
    });
    if (!f.reporter_name.trim()) er.reporter_name = 'ระบุชื่อผู้กรอก';
    if (!f.reporter_org.trim()) er.reporter_org = 'ระบุหน่วยงาน';
    setErrors(er);
    if (Object.keys(er).length) {
      // open the first card that holds an error so it is not hidden while folded
      const bi = f.items.findIndex((_, i) => er[`item${i}`] || er[`price${i}`] || er[`cost${i}`]);
      if (bi >= 0) setOpenItem(f.items[bi].id);
      const bc = f.certs.findIndex((_, i) => er[`citem${i}`] || er[`cstd${i}`] || er[`cexp${i}`]);
      if (bc >= 0) setOpenCert(f.certs[bc].id);
      setTimeout(() => document.querySelector('.field.invalid, .err-block')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30);
      return;
    }
    setSaving(true); setFailure('');
    // records carried over from the older layout get real ids now
    const idMap = {};
    const items = f.items.map(it => {
      const nid = /^(legacy-|new-)/.test(it.id) ? newId('items') : it.id;
      idMap[it.id] = nid;
      const costs = { cost_variable: tidyCosts(it.cost_variable), cost_fixed: tidyCosts(it.cost_fixed),
        cost_area_rai: plain(it.cost_area_rai), cost_yield: plain(it.cost_yield) };
      return { ...it, ...costs, ...costColumns({ ...it, ...costs }), id: nid, name: it.name.trim(),
        processing_type: tidyList(it.processing_type), raw_source: tidyList(it.raw_source) };
    });
    const certs = f.certs.map(c => ({ ...c, standard: tidyList(c.standard) })).filter(c => listLabels(c.standard).length)
      .map(c => ({ ...c, id: c.id.startsWith('legacy-') ? newId('certs') : c.id, item_id: idMap[c.item_id] || c.item_id }));
    const nameOf = Object.fromEntries(items.map(it => [it.id, it.name]));
    const { items: _i, certs: _c, ...group } = f;
    const record = {
      ...group, name: f.name.trim(),
      ...Object.fromEntries(['online_channels', 'offline_channels', 'problem_list', 'support_list'].map(k => [k, tidyList(f[k])])),
      updated_by: [f.reporter_name.trim(), f.reporter_org.trim()].filter(Boolean).join(' · '),
      // summary columns so the sheet still reads well on its own
      processed_products: items.map(it => it.name).join(', '),
      certified_products: [...new Set(certs.map(c => nameOf[c.item_id]).filter(Boolean))].join(', '),
      standards: [...new Set(certs.flatMap(c => listLabels(c.standard)))].join(', '),
      ...Object.fromEntries(LEGACY.map(k => [k, ''])),
    };
    try {
      const saved = await saveEnterprise(record, items, certs);
      draft.clear();
      try {
        localStorage.setItem(REPORTER_KEY, JSON.stringify({ name: f.reporter_name.trim(), org: f.reporter_org.trim(), position: f.reporter_position.trim(), phone: f.reporter_phone.trim() }));
      } catch { /* ignore */ }
      navigate(params.get('back') === 'report' ? `/entry/report/new?enterprise=${saved.id}` : '/entry/records?tab=enterprises',
        { state: { toast: `บันทึกข้อมูล ${saved.name} แล้ว (${items.length} ผลิตภัณฑ์)` } });
    } catch (err) {
      setFailure(`บันทึกไม่สำเร็จ: ${err.message} ข้อมูลในฟอร์มยังอยู่ กดบันทึกอีกครั้งได้`);
      setSaving(false);
    }
  }

  async function del() {
    const msg = reportCount
      ? `กลุ่มนี้มีรายงาน ${reportCount} รายการ ถ้าลบกลุ่ม รายงานเหล่านั้นจะไม่มีชื่อกลุ่มกำกับ ลบถาวรใช่ไหม?`
      : 'ลบกลุ่มนี้ พร้อมผลิตภัณฑ์และการรับรองทั้งหมดของกลุ่ม ถาวรใช่ไหม? ลบแล้วกู้คืนไม่ได้';
    if (!window.confirm(msg)) return;
    setSaving(true);
    try { await remove('enterprises', f.id); draft.clear(); navigate('/entry/records?tab=enterprises', { state: { toast: 'ลบกลุ่มแล้ว' } }); }
    catch (err) { setFailure(`ลบไม่สำเร็จ: ${err.message}`); setSaving(false); }
  }

  return (
    <>
      <nav className="crumbs" aria-label="ตำแหน่ง"><Link to="/entry">กรอกข้อมูล</Link><Icon name="chevron_right" size={16} /><Link to="/entry/records?tab=enterprises">ทำเนียบกลุ่ม</Link><Icon name="chevron_right" size={16} /><span>{existing ? 'แก้ไขกลุ่ม' : 'เพิ่มกลุ่ม'}</span></nav>
      <div className="pagehead">
        <h1>{existing ? existing.name : 'เพิ่มกลุ่ม/ผู้ประกอบการ'}
          <span className="sub">{existing ? `แก้ไขล่าสุดโดย ${existing.updated_by || 'ไม่ระบุ'}${existing.updated_at ? ` · ${when(existing.updated_at)}` : ''}` : 'กรอกข้อมูลกลุ่มครั้งเดียว แล้วเพิ่มผลิตภัณฑ์และการรับรองได้หลายรายการ'}</span></h1>
        {existing && <Link className="btn" to={`/entry/report/new?enterprise=${existing.id}`}><Icon name="add" />เพิ่มรายงานของกลุ่มนี้</Link>}
      </div>

      <form className="form" onSubmit={submit} noValidate>
        <div className="form-main">
          {existing && <LockNotice what="แก้ไขหรือลบข้อมูลกลุ่มนี้" />}
          <fieldset className="lockwrap" disabled={locked}>
          <DraftNotice at={draft.restoredAt} onDiscard={draft.discard} />
          {failure && <div className="notice bad" role="alert"><Icon name="error" /><span className="grow">{failure}</span></div>}

          <fieldset className="group" id="sec-group">
            <legend><Icon name="groups" />ข้อมูลกลุ่ม/ผู้ประกอบการ</legend>
            <Field label="ชื่อวิสาหกิจชุมชน / ผู้ประกอบการ" error={errors.name} required className="span-6">
              <input className="input" value={f.name} onChange={up('name')} placeholder="เช่น วิสาหกิจชุมชนกลุ่มข้าวคุณภาพบ้านข่าใหญ่" />
            </Field>
            {similar.length > 0 && (
              <div className="similar span-6" role="status">
                <p><Icon name="manage_search" size={18} />มีกลุ่มชื่อคล้ายกันในระบบ ตรวจดูก่อนว่าไม่ใช่กลุ่มเดียวกัน</p>
                <ul>
                  {similar.map(x => (
                    <li key={x.id}>
                      <Link to={`/entry/enterprise/${x.id}`}>{x.name}</Link>
                      <span className="meta">{[products.find(p => p.id === x.product_id)?.name, x.district && `อ.${x.district}`].filter(Boolean).join(' · ')}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {dup && (
              <div className="notice span-6" role="status"><Icon name="info" />
                <span className="grow">มีกลุ่มชื่อนี้ในสินค้านี้อยู่แล้ว ถ้าจะเพิ่มผลิตภัณฑ์ของกลุ่มเดิม ให้เปิดรายการเดิมแล้วกด “เพิ่มผลิตภัณฑ์” แทน ข้อมูลจะได้ไม่ซ้ำกัน</span>
                <Link className="btn btn-sm" to={`/entry/enterprise/${dup.id}`} onClick={draft.clear}>เปิดรายการเดิม</Link>
              </div>
            )}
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
            <Field label="ที่อยู่" className="span-4"><input className="input" value={f.address} onChange={up('address')} placeholder="บ้านเลขที่ หมู่ ตำบล" /></Field>
            <Field label="เบอร์โทรศัพท์ติดต่อ" className="span-2"><input className="input" type="tel" value={f.phone} onChange={up('phone')} placeholder="08x-xxx-xxxx" /></Field>
            <Field label="พิกัด / ลิงก์แผนที่" className="span-6" help="เปิด Google Maps กดค้างที่ตำแหน่งกลุ่ม แล้วคัดลอกพิกัดหรือลิงก์มาวาง หรือกดใช้ตำแหน่งปัจจุบันเมื่ออยู่ที่กลุ่ม">
              {lid => <MapInput labelledBy={lid} value={f.map_link} onChange={set('map_link')} />}
            </Field>
            <Field label="ภาพกลุ่ม/ผู้ประกอบการ" className="span-6">
              {() => <PhotoInput value={f.photo_url} onChange={set('photo_url')} name={f.name || 'group'} />}
            </Field>
          </fieldset>

          <section className="repeat" id="sec-items" aria-labelledby="sec-items-h">
            <h2 className="repeat-head" id="sec-items-h"><Icon name="inventory_2" />ข้อมูลผลิตภัณฑ์<span className="count">{f.items.length} รายการ</span></h2>
            {errors.items && <p className="err-block">{errors.items}</p>}
            {f.items.map((it, i) => (
              <fieldset className={`group card ${(locked || openItem === it.id) ? 'open' : 'closed'}`} key={it.id} id={`card-${it.id}`}>
                <CardHead open={(locked || openItem === it.id)} onToggle={() => setOpenItem(openItem === it.id ? null : it.id)}
                  title={`${i + 1}. ${it.name.trim() || 'ยังไม่ระบุชื่อผลิตภัณฑ์'}`}
                  meta={[it.price && `${it.price} ${it.price_unit || 'บาท'}`, showChoices(it.processing_type), showChoices(it.raw_source)].filter(Boolean).join(' · ') || 'ยังไม่กรอกรายละเอียด'}
                  bad={!!(errors[`item${i}`] || errors[`price${i}`] || errors[`cost${i}`])} onDelete={() => dropItem(i)} deleteLabel={`ลบผลิตภัณฑ์ที่ ${i + 1}`} />
                {(locked || openItem === it.id) && <>
                <Field label="ชื่อผลิตภัณฑ์" required error={errors[`item${i}`]} className="span-6">
                  {lid => <Combobox labelledBy={lid} value={it.name} onChange={setItem(i, 'name')} options={nameOpts} placeholder="เลือก หรือพิมพ์ชื่อผลิตภัณฑ์" />}
                </Field>
                <Field label="ราคาขาย (บาท)" error={errors[`price${i}`]} className="span-2"><input className="input" inputMode="decimal" value={it.price} onChange={setItem(i, 'price')} /></Field>
                <Field label="หน่วยขาย" className="span-2">
                  {lid => <Combobox labelledBy={lid} value={it.price_unit} onChange={setItem(i, 'price_unit')} options={unitOpts} placeholder="เช่น บาท/ถุง" />}
                </Field>
                <Field label="กำลังผลิตเฉลี่ย/เดือน" className="span-2"><input className="input" value={it.monthly_capacity} onChange={setItem(i, 'monthly_capacity')} placeholder="เช่น 500 กก." /></Field>
                <div className="field span-3"><span>รูปแบบการแปรรูป <em>(เลือกได้หลายข้อ)</em></span>
                  <ChoiceList options={PROCESSING_OPTS} value={it.processing_type} onChange={setItem(i, 'processing_type')} otherPlaceholder="ระบุรูปแบบการแปรรูป" />
                </div>
                <div className="field span-3"><span>แหล่งวัตถุดิบ <em>(เลือกได้หลายข้อ)</em></span>
                  <ChoiceList options={RAW_OPTS} value={it.raw_source} onChange={setItem(i, 'raw_source')} otherPlaceholder="ระบุแหล่งวัตถุดิบ" />
                </div>
                <Field label="จุดเด่นของผลิตภัณฑ์" className="span-6"><input className="input" value={it.highlights} onChange={setItem(i, 'highlights')} /></Field>
                <Field label="วิธีการผลิตโดยย่อ" className="span-6"><textarea className="textarea" value={it.method} onChange={setItem(i, 'method')} /></Field>
                <CostSection item={it} set={k => setItem(i, k)} error={errors[`cost${i}`]} />
                </>}
              </fieldset>
            ))}
            <button type="button" className="btn btn-add" onClick={addItem}><Icon name="add" />เพิ่มผลิตภัณฑ์</button>
          </section>

          <section className="repeat" id="sec-certs" aria-labelledby="sec-certs-h">
            <h2 className="repeat-head" id="sec-certs-h"><Icon name="workspace_premium" />มาตรฐานและการรับรองผลิตภัณฑ์<span className="count">{f.certs.length} รายการ</span></h2>
            <p className="muted repeat-help">เลือกผลิตภัณฑ์จากด้านบน หนึ่งผลิตภัณฑ์เพิ่มการรับรองได้หลายรายการ</p>
            {f.certs.map((c, i) => {
              const expired = c.expiry_date && c.expiry_date < today;
              const j = f.items.findIndex(it => it.id === c.item_id);
              const isOpen = locked || openCert === c.id; // ล็อกอยู่: กางทุกการ์ดให้ดูได้
              return (
                <fieldset className={`group card ${isOpen ? 'open' : 'closed'}`} key={c.id} id={`card-${c.id}`}>
                  <CardHead open={isOpen} onToggle={() => setOpenCert(isOpen ? null : c.id)}
                    title={`${i + 1}. ${showChoices(c.standard) || 'ยังไม่เลือกมาตรฐาน'}`}
                    badge={expired && <span className="pill bad">หมดอายุแล้ว</span>}
                    meta={[j >= 0 ? itemLabel(f.items[j], j) : 'ยังไม่เลือกผลิตภัณฑ์', c.cert_no && `เลขที่ ${c.cert_no}`, c.expiry_date && `หมดอายุ ${thaiDate(c.expiry_date)}`].filter(Boolean).join(' · ')}
                    bad={!!(errors[`citem${i}`] || errors[`cstd${i}`] || errors[`cexp${i}`])} onDelete={() => dropCert(i)} deleteLabel={`ลบรายการรับรองที่ ${i + 1}`} />
                  {isOpen && <>
                  <Field label="ผลิตภัณฑ์ที่ได้รับการรับรอง" error={errors[`citem${i}`]} className="span-6">
                    <select className="select" value={c.item_id} onChange={setCert(i, 'item_id')}>
                      <option value="">เลือกผลิตภัณฑ์</option>
                      {f.items.map((it, j) => <option key={it.id} value={it.id}>{itemLabel(it, j)}</option>)}
                    </select>
                  </Field>
                  <div className={`field span-6 ${errors[`cstd${i}`] ? 'invalid' : ''}`}><span>มาตรฐาน/การรับรอง <em>(เลือกได้หลายข้อ)</em></span>
                    <ChoiceList options={STD_OPTS} value={c.standard} onChange={setCert(i, 'standard')} otherPlaceholder="ระบุชื่อมาตรฐาน" columns />
                    {errors[`cstd${i}`] && <span className="err">{errors[`cstd${i}`]}</span>}
                  </div>
                  <Field label="เลขที่ใบรับรอง / เลขทะเบียน" help="ถ้ามี" className="span-6"><input className="input" value={c.cert_no} onChange={setCert(i, 'cert_no')} /></Field>
                  <Field label="วันที่ได้รับการรับรอง" className="span-3"><input className="input" type="date" value={c.issued_date} onChange={setCert(i, 'issued_date')} max={today} /></Field>
                  <Field label="วันหมดอายุ" help="ถ้ามี" error={errors[`cexp${i}`]} className="span-3"><input className="input" type="date" value={c.expiry_date} onChange={setCert(i, 'expiry_date')} /></Field>
                  </>}
                </fieldset>
              );
            })}
            <button type="button" className="btn btn-add" onClick={addCert} disabled={!f.items.length}><Icon name="add" />เพิ่มมาตรฐาน/การรับรอง</button>
          </section>

          <fieldset className="group" id="sec-sales">
            <legend><Icon name="storefront" />ช่องทางการจำหน่าย</legend>
            <p className="muted span-6 repeat-help">เลือกได้มากกว่า 1 ช่องทาง</p>
            <div className="field span-3"><span>ออนไลน์</span>
              <ChoiceList options={ONLINE} value={f.online_channels} onChange={set('online_channels')} detailAll detailPlaceholder="ชื่อบัญชี / ลิงก์" otherPlaceholder="ระบุช่องทางและลิงก์" addLabel="เพิ่มบัญชี" />
            </div>
            <div className="field span-3"><span>ออนไซต์</span>
              <ChoiceList options={OFFLINE} value={f.offline_channels} onChange={set('offline_channels')} detailAll detailPlaceholder="ชื่อสถานที่จำหน่าย" otherPlaceholder="ระบุสถานที่จำหน่าย" addLabel="เพิ่มสถานที่" />
            </div>
          </fieldset>

          <fieldset className="group" id="sec-problems">
            <legend><Icon name="support_agent" />ปัญหา อุปสรรค และความต้องการสนับสนุน</legend>
            <div className="field span-3"><span>ปัญหาและอุปสรรค <em>(เลือกได้หลายข้อ)</em></span>
              <ChoiceList options={PROBLEMS} value={f.problem_list} onChange={set('problem_list')} otherPlaceholder="ระบุปัญหา" />
            </div>
            <div className="field span-3"><span>ความต้องการสนับสนุน <em>(เลือกได้หลายข้อ)</em></span>
              <ChoiceList options={SUPPORTS} value={f.support_list} onChange={set('support_list')} otherPlaceholder="ระบุสิ่งที่ต้องการ" />
            </div>
            <Field label="รายละเอียดปัญหาเพิ่มเติม" className="span-3"><textarea className="textarea" value={f.problem_detail} onChange={up('problem_detail')} /></Field>
            <Field label="รายละเอียดความต้องการเพิ่มเติม" className="span-3"><textarea className="textarea" value={f.support_detail} onChange={up('support_detail')} placeholder="สิ่งที่ต้องการให้จังหวัดหรือหน่วยงานสนับสนุน" /></Field>
          </fieldset>

          <fieldset className="group" id="sec-reporter">
            <legend><Icon name="badge" />ผู้กรอกข้อมูล</legend>
            <Field label="ชื่อ – นามสกุล" error={errors.reporter_name} required className="span-3"><input className="input" value={f.reporter_name} onChange={up('reporter_name')} autoComplete="name" /></Field>
            <Field label="หน่วยงาน" error={errors.reporter_org} required className="span-3">
              {lid => <Combobox labelledBy={lid} value={f.reporter_org} onChange={set('reporter_org')} options={orgOpts} placeholder="เลือกหรือพิมพ์ชื่อหน่วยงาน" emptyText="พิมพ์ชื่อหน่วยงานในช่องค้นหา" />}
            </Field>
            <Field label="ตำแหน่ง" className="span-3"><input className="input" value={f.reporter_position} onChange={up('reporter_position')} autoComplete="organization-title" /></Field>
            <Field label="เบอร์โทรศัพท์ติดต่อ" className="span-3"><input className="input" type="tel" value={f.reporter_phone} onChange={up('reporter_phone')} placeholder="08x-xxx-xxxx" /></Field>
            <Field label="วันที่กรอกข้อมูล" className="span-3"><input className="input" type="date" value={f.entry_date} onChange={up('entry_date')} max={today} /></Field>
            <Field label="ปรับปรุงข้อมูลล่าสุด" className="span-3" help="ระบบบันทึกให้อัตโนมัติเมื่อกดบันทึก">
              <input className="input" readOnly value={existing?.updated_at ? when(existing.updated_at) : 'ยังไม่เคยบันทึก'} tabIndex={-1} />
            </Field>
          </fieldset>
          </fieldset>
        </div>

        <aside className="form-side">
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving || locked}><Icon name="save" />{saving ? 'กำลังบันทึก…' : 'บันทึก'}</button>
            <Link className="btn btn-quiet" to="/entry/records?tab=enterprises" onClick={draft.clear}>ยกเลิก</Link>
            {existing && <button type="button" className="btn btn-danger" onClick={del} disabled={saving || locked}><Icon name="delete" />ลบกลุ่มนี้</button>}
          </div>
          <nav className="summary form-nav" aria-label="ไปยังส่วนของฟอร์ม">
            {[
              ['sec-group', 'ข้อมูลกลุ่ม'],
              ['sec-items', 'ผลิตภัณฑ์', `${f.items.length}`],
              ['sec-certs', 'การรับรอง', `${f.certs.length}`],
              ['sec-sales', 'ช่องทางจำหน่าย'],
              ['sec-problems', 'ปัญหาและความต้องการ'],
              ['sec-reporter', 'ผู้กรอกข้อมูล'],
            ].map(([to, label, n]) => (
              <button type="button" key={to} onClick={() => document.getElementById(to)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
                <span>{label}</span>{n !== undefined && <b>{n}</b>}
              </button>
            ))}
            <span className="form-nav-note">มีการรับรอง {f.items.filter(it => certifiedIds.has(it.id)).length} จาก {f.items.length} ผลิตภัณฑ์{existing ? ` · รายงาน ${reportCount} รายการ` : ''}</span>
          </nav>
        </aside>
      </form>
    </>
  );
}
