import { Link, useParams } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from '../components/Icon.jsx';
import { MONTHS_SHORT, nowBE, periodLabel, productImg, when } from '../lib/format.js';

/** ขั้นที่ 2 ของการรายงาน: เลือกกลุ่มของสินค้าที่เลือกจากหน้าแรก แล้วเลือกว่าจะกรอกอะไร */
export default function ProductPage() {
  const { pid } = useParams();
  const { productById, enterprises, reports } = useData();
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
  const upToDate = groups.filter(g => latest[g.id]?.r.period === 'monthly' && latest[g.id].k >= prevKey).length;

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
        <h2>กลุ่ม/ผู้ประกอบการ {groups.length} กลุ่ม</h2>
        {groups.length > 0 && <span className="hint">รายงานถึง {MONTHS_SHORT[(prevKey % 100) - 1]} {Math.floor(prevKey / 100)} แล้ว {upToDate} กลุ่ม</span>}
      </div>

      {groups.length === 0 ? (
        <div className="empty">
          <b>ยังไม่มีกลุ่มของสินค้านี้ในระบบ</b>
          เพิ่มข้อมูลกลุ่มก่อน แล้วจึงรายงานผลผลิตและรายได้ประจำเดือน
          <div><Link className="btn btn-primary" to={`/entry/enterprise/new?product=${pid}`}><Icon name="group_add" />เพิ่มข้อมูลกลุ่ม</Link></div>
        </div>
      ) : (
        <div className="tablewrap">
          <table className="ledger stack">
            <thead><tr><th>กลุ่ม/ผู้ประกอบการ</th><th>อำเภอ</th><th>รายงานล่าสุด</th><th /></tr></thead>
            <tbody>
              {groups.map(g => {
                const l = latest[g.id];
                const fresh = l?.r.period === 'monthly' && l.k >= prevKey;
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
    </>
  );
}
