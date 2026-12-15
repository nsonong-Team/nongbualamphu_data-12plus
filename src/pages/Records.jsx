import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import { listLabels } from '../lib/enterprise.js';
import Icon from '../components/Icon.jsx';
import { useRevealSelectedTab } from '../lib/tabs.js';
import { DISTRICTS, MONTHS, num, periodLabel, when } from '../lib/format.js';
import { n } from '../lib/stats.js';

export default function Records() {
  const { reports, enterprises, products, productById, enterpriseById, years, itemsOf, certsOf, editor } = useData();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'enterprises' ? 'enterprises' : 'reports';
  const tabRow = useRevealSelectedTab(tab);
  const get = k => params.get(k) || '';
  const set = (k, v) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };
  const [sort, setSort] = useState({ key: 'updated_at', dir: -1 });

  const q = get('q').trim().toLowerCase();
  const product = get('product'), district = get('district'), period = get('period'), year = get('year'), month = get('month');

  const reportRows = useMemo(() => reports.filter(r => {
    const e = enterpriseById[r.enterprise_id];
    if (product && r.product_id !== product) return false;
    if (district && e?.district !== district) return false;
    if (period && r.period !== period) return false;
    if (year && String(r.year) !== year) return false;
    if (month && String(r.month) !== month) return false;
    if (q && !`${e?.name || ''} ${r.item} ${r.reporter} ${r.note}`.toLowerCase().includes(q)) return false;
    return true;
  }), [reports, enterpriseById, product, district, period, year, month, q]);

  const entRows = useMemo(() => enterprises.filter(e => {
    if (product && e.product_id !== product) return false;
    if (district && e.district !== district) return false;
    if (q && !`${e.name} ${e.address} ${itemsOf(e).map(it => it.name).join(' ')} ${e.phone}`.toLowerCase().includes(q)) return false;
    return true;
  }), [enterprises, product, district, q, itemsOf]);

  const sortVal = (r, key) => {
    if (key === 'name') return tab === 'reports' ? enterpriseById[r.enterprise_id]?.name || '' : r.name;
    if (key === 'period') return n(r.year) * 100 + n(r.month);
    if (key === 'revenue' || key === 'quantity') return n(r[key]);
    return String(r[key] || '');
  };
  const rows = (tab === 'reports' ? reportRows : entRows).slice().sort((a, b) => {
    const x = sortVal(a, sort.key), y = sortVal(b, sort.key);
    return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
  });
  const reportCount = (id) => reports.filter(r => r.enterprise_id === id).length;

  const Th = ({ k, children, className }) => (
    <th className={className} aria-sort={sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
      <button className="sortbtn" onClick={() => setSort(s => ({ key: k, dir: s.key === k ? -s.dir : (k === 'updated_at' ? -1 : 1) }))}>
        {children}<Icon name={sort.key === k ? (sort.dir > 0 ? 'arrow_upward' : 'arrow_downward') : 'unfold_more'} size={16} />
      </button>
    </th>
  );
  const anyFilter = product || district || period || year || month || q;

  return (
    <>
      <nav className="crumbs" aria-label="ตำแหน่ง"><Link to="/entry">กรอกข้อมูล</Link><Icon name="chevron_right" size={16} /><span>รายการทั้งหมด</span></nav>
      <div className="pagehead">
        <h1>รายการทั้งหมด<span className="sub">ทุกหน่วยงานกรอกและแก้ไขได้ ทุกรายการแสดงผู้กรอกและเวลาที่แก้ไขล่าสุด</span></h1>
        <Link className="btn btn-primary" to={tab === 'reports' ? '/entry/report/new?period=monthly' : '/entry/enterprise/new'}>
          <Icon name="add" />{tab === 'reports' ? 'เพิ่มรายงาน' : 'เพิ่มกลุ่ม'}
        </Link>
      </div>

      <div className="tabs" role="tablist" ref={tabRow}>
        <button role="tab" aria-selected={tab === 'reports'} onClick={e => { set('tab', 'reports'); }}>รายงานผลผลิตและรายได้ <span className="count">{reports.length}</span></button>
        <button role="tab" aria-selected={tab === 'enterprises'} onClick={e => { set('tab', 'enterprises'); }}>ทำเนียบกลุ่ม/ผู้ประกอบการ <span className="count">{enterprises.length}</span></button>
      </div>

      <div className="filters" style={{ padding: '18px 0' }}>
        <label className="field" style={{ flex: '1 1 220px' }}><span>ค้นหา</span>
          <input className="input" type="search" placeholder={tab === 'reports' ? 'ชื่อกลุ่ม ผลิตภัณฑ์ หรือผู้กรอก' : 'ชื่อกลุ่ม ที่อยู่ หรือเบอร์โทร'} value={get('q')} onChange={e => set('q', e.target.value)} /></label>
        <label className="field"><span>สินค้า</span>
          <select className="select" value={product} onChange={e => set('product', e.target.value)}>
            <option value="">ทุกสินค้า</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
        <label className="field"><span>อำเภอ</span>
          <select className="select" value={district} onChange={e => set('district', e.target.value)}>
            <option value="">ทุกอำเภอ</option>{DISTRICTS.map(d => <option key={d}>{d}</option>)}
          </select></label>
        {tab === 'reports' && <>
          <label className="field"><span>ประเภท</span>
            <select className="select" value={period} onChange={e => set('period', e.target.value)}>
              <option value="">ทั้งหมด</option><option value="monthly">รายเดือน</option><option value="yearly">รายปี</option>
            </select></label>
          <label className="field"><span>ปี พ.ศ.</span>
            <select className="select" value={year} onChange={e => set('year', e.target.value)}>
              <option value="">ทุกปี</option>{years.map(y => <option key={y}>{y}</option>)}
            </select></label>
          <label className="field"><span>เดือน</span>
            <select className="select" value={month} onChange={e => set('month', e.target.value)}>
              <option value="">ทุกเดือน</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select></label>
        </>}
        {anyFilter && <button className="btn btn-quiet" onClick={() => setParams({ tab }, { replace: true })}><Icon name="filter_alt_off" size={18} />ล้างตัวกรอง</button>}
      </div>

      {rows.length === 0 ? (
        <div className="empty">
          <b>{anyFilter ? 'ไม่พบรายการที่ตรงกับตัวกรอง' : 'ยังไม่มีรายการ'}</b>
          {anyFilter ? 'ลองเปลี่ยนหรือล้างตัวกรอง' : 'กดปุ่มด้านล่างเพื่อเพิ่มรายการแรก'}
          <div><Link className="btn btn-primary" to={tab === 'reports' ? '/entry/report/new?period=monthly' : '/entry/enterprise/new'}><Icon name="add" />{tab === 'reports' ? 'เพิ่มรายงาน' : 'เพิ่มกลุ่ม'}</Link></div>
        </div>
      ) : tab === 'reports' ? (
        <div className="tablewrap">
          <table className="ledger stack">
            <thead><tr>
              <Th k="name">กลุ่ม/ผู้ประกอบการ</Th><Th k="period">ช่วงเวลา</Th><th>ผลิตภัณฑ์</th>
              <Th k="quantity" className="r">ปริมาณ</Th><Th k="revenue" className="r">รายได้ (บาท)</Th><Th k="updated_at">แก้ไขล่าสุด</Th><th />
            </tr></thead>
            <tbody>
              {rows.map(r => {
                const e = enterpriseById[r.enterprise_id];
                return (
                  <tr key={r.id}>
                    <td className="name">{e?.name || 'ไม่ทราบชื่อกลุ่ม'}<span className="meta">{productById[r.product_id]?.name}{e?.district ? ` · อ.${e.district}` : ''}</span></td>
                    <td className="nowrap" data-label="ช่วงเวลา:">{periodLabel(r)} {r.period === 'yearly' && <span className="pill gold">รายปี</span>}</td>
                    <td data-label="ผลิตภัณฑ์:">{r.item || '—'}</td>
                    <td className="r nowrap" data-label="ปริมาณ:">{num(r.quantity)} <span className="muted">{r.unit}</span></td>
                    <td className="r" data-label="รายได้:">{num(r.revenue)}</td>
                    <td className="muted" data-label="แก้ไขโดย:">{r.reporter || 'ไม่ระบุ'}<span className="meta">{when(r.updated_at)}</span></td>
                    <td className="act"><Link className="btn btn-sm" to={`/entry/report/${r.id}`}>{editor ? <><Icon name="edit" size={18} />แก้ไข</> : <><Icon name="visibility" size={18} />ดู</>}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="tablewrap">
          <table className="ledger stack">
            <thead><tr><Th k="name">กลุ่ม/ผู้ประกอบการ</Th><Th k="district">อำเภอ</Th><th>เบอร์โทร</th><th>ผลิตภัณฑ์แปรรูป</th><th className="r">รายงาน</th><th /></tr></thead>
            <tbody>
              {rows.map(e => (
                <tr key={e.id}>
                  <td className="name">{e.name}<span className="meta">{productById[e.product_id]?.name}{e.address ? ` · ${e.address}` : ''}</span></td>
                  <td data-label="อำเภอ:">{e.district || '—'}</td>
                  <td className="nowrap" data-label="โทร:">{e.phone ? <a href={`tel:${e.phone.split(',')[0].replace(/[^0-9+]/g, '')}`}>{e.phone}</a> : '—'}</td>
                  <td data-label="ผลิตภัณฑ์:">{itemsOf(e).length ? <>{itemsOf(e).map(it => it.name || 'ไม่ระบุชื่อ').join(', ')}{certsOf(e).length > 0 && <span className="meta">รับรอง {[...new Set(certsOf(e).flatMap(c => listLabels(c.standard)))].join(', ')}</span>}</> : <span className="muted">ยังไม่กรอก</span>}</td>
                  <td className="r" data-label="จำนวนรายงาน:">{reportCount(e.id) || <span className="pill none">ยังไม่มี</span>}</td>
                  <td className="act"><Link className="btn btn-sm" to={`/entry/enterprise/${e.id}`}>{editor ? <><Icon name="edit" size={18} />แก้ไข</> : <><Icon name="visibility" size={18} />ดู</>}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted" style={{ marginTop: 12, fontSize: 14 }}>แสดง {rows.length} รายการ</p>
    </>
  );
}
