import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from '../components/Icon.jsx';
import { DISTRICTS, MONTHS_SHORT, nowBE, periodLabel, productImg, when } from '../lib/format.js';
import { matches } from '../lib/search.js';

/** ขั้นที่ 2 ของการรายงาน: เลือกกลุ่มของสินค้าที่เลือกจากหน้าแรก แล้วเลือกว่าจะกรอกอะไร */
export default function ProductPage() {
  const { pid } = useParams();
  const { productById, enterprises, reports, itemsOf } = useData();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '', district = params.get('district') || '', status = params.get('status') || '';
  const setParam = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };
  const p = productById[pid];
  const { year, month } = nowBE();

  if (!p) return <div className="state">ไม่พบสินค้านี้ <Link to="/">กลับหน้าแรก</Link></div>;

  const groups = enterprises.filter(e => e.product_id === pid)
    .sort((a, b) => (a.district || '').localeCompare(b.district || '', 'th') || a.name.localeCompare(b.name, 'th'));
  const latest = {};
  for (const r of reports) {
    if (r.product_id !== pid && !groups.some(g => g.id === r.enterprise_id)) continue;
    const k = r.period === 'monthly' ? +r.year * 100 + +r.month : +r.year * 100;
    if (!latest[r.enterprise_id] || k > latest[r.enterprise_id].k) latest[r.enterprise_id] = { k, r };
  }
  const prevKey = month === 1 ? (year - 1) * 100 + 12 : year * 100 + month - 1;
  const isFresh = g => latest[g.id]?.r.period === 'monthly' && latest[g.id].k >= prevKey;
  const upToDate = groups.filter(isFresh).length;
  const shown = groups.filter(g => (!district || g.district === district)
    && (!status || (status === 'due') === !isFresh(g))
    && (!q || matches(`${g.name} ${g.address} ${g.phone} ${itemsOf(g).map(it => it.name).join(' ')}`, q)));
  const filtered = q || district || status;
  const clear = () => setParams({}, { replace: true });

  return (
    <>
      <nav className="crumbs" aria-label="ตำแหน่ง"><Link to="/">หน้าแรก</Link><Icon name="chevron_right" size={16} /><span>{p.name}</span></nav>
      <ol className="steps" aria-label="ขั้นตอนการรายงาน">
        <li className="done"><Link to="/"><b>1</b>เลือกสินค้า</Link></li>
        <li className="now" aria-current="step"><b>2</b>เลือกกลุ่ม</li>
        <li><b>3</b>รายงานข้อมูล</li>
      </ol>
      <div className="pagehead product-head">
        <img src={productImg(pid)} alt="" width="88" height="88" />
        <h1>{p.name}<span className="sub">{p.items}</span></h1>
        <Link className="btn" to={`/entry/enterprise/new?product=${pid}`}><Icon name="group_add" />เพิ่มกลุ่มใหม่</Link>
      </div>

      <div className="section-head" style={{ marginTop: 24 }}>
        <h2>กลุ่ม/ผู้ประกอบการ {filtered ? `${shown.length} จาก ${groups.length}` : groups.length} กลุ่ม</h2>
        {groups.length > 0 && <span className="hint">รายงานถึง {MONTHS_SHORT[(prevKey % 100) - 1]} {Math.floor(prevKey / 100)} แล้ว {upToDate} กลุ่ม</span>}
      </div>

      {groups.length === 0 ? (
        <div className="empty">
          <b>ยังไม่มีกลุ่มของสินค้านี้ในระบบ</b>
          เพิ่มข้อมูลกลุ่มก่อน แล้วจึงรายงานผลผลิตและรายได้ประจำเดือน
          <div><Link className="btn btn-primary" to={`/entry/enterprise/new?product=${pid}`}><Icon name="group_add" />เพิ่มข้อมูลกลุ่ม</Link></div>
        </div>
      ) : (<>
        <div className="filters group-filters" role="search">
          <label className="field grow"><span>ค้นหากลุ่ม</span>
            <span className="search-box"><Icon name="search" size={20} />
              <input className="input" type="search" value={q} onChange={e => setParam('q', e.target.value)} placeholder="ชื่อกลุ่ม ผลิตภัณฑ์ ที่อยู่ หรือเบอร์โทร" />
            </span></label>
          <label className="field"><span>อำเภอ</span>
            <select className="select" value={district} onChange={e => setParam('district', e.target.value)}>
              <option value="">ทุกอำเภอ</option>{DISTRICTS.map(d => <option key={d}>{d}</option>)}
            </select></label>
          <label className="field"><span>การรายงาน</span>
            <select className="select" value={status} onChange={e => setParam('status', e.target.value)}>
              <option value="">ทุกกลุ่ม</option>
              <option value="due">ยังไม่รายงาน {MONTHS_SHORT[(prevKey % 100) - 1]}</option>
              <option value="done">รายงานแล้ว</option>
            </select></label>
          {filtered && <button type="button" className="btn" onClick={clear}><Icon name="close" size={18} />ล้างตัวกรอง</button>}
        </div>
        {shown.length === 0 ? (
          <div className="empty">
            <b>ไม่พบกลุ่มที่ตรงกับคำค้น</b>
            ลองพิมพ์คำสั้นลง หรือล้างตัวกรอง ถ้ายังไม่มีกลุ่มนี้ในระบบ เพิ่มเป็นกลุ่มใหม่ได้
            <div><button type="button" className="btn" onClick={clear}>ล้างตัวกรอง</button> <Link className="btn btn-primary" to={`/entry/enterprise/new?product=${pid}`}><Icon name="group_add" />เพิ่มกลุ่มใหม่</Link></div>
          </div>
        ) : (
        <div className="tablewrap">
          <table className="ledger stack">
            <thead><tr><th>กลุ่ม/ผู้ประกอบการ</th><th>อำเภอ</th><th>รายงานล่าสุด</th><th /></tr></thead>
            <tbody>
              {shown.map(g => {
                const l = latest[g.id];
                const fresh = isFresh(g);
                return (
                  <tr key={g.id}>
                    <td className="name"><Link to={`/entry/enterprise/${g.id}`}>{g.name}</Link></td>
                    <td data-label="อำเภอ:">{g.district || '—'}</td>
                    <td data-label="รายงานล่าสุด:">
                      {l ? <><span className={`pill ${fresh ? 'ok' : 'warn'}`}>{periodLabel(l.r)}</span><span className="meta">{when(l.r.updated_at)}</span></> : <span className="pill none">ยังไม่เคยรายงาน</span>}
                    </td>
                    <td className="act">
                      <Link className="btn btn-sm btn-primary" to={`/entry/report/new?enterprise=${g.id}&period=monthly`}><Icon name="calendar_month" size={18} />รายเดือน</Link>{' '}
                      <Link className="btn btn-sm" to={`/entry/backfill?enterprise=${g.id}`}><Icon name="table_rows" size={18} />ย้อนหลัง</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </>)}
    </>
  );
}
