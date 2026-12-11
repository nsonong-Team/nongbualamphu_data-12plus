import { Link } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from '../components/Icon.jsx';
import { MONTHS, baht, nowBE, periodLabel, productImg, when } from '../lib/format.js';
import { latestMonth, monthly, n, reporters } from '../lib/stats.js';

export default function Home() {
  const { products, enterprises, reports, enterpriseById } = useData();
  const { year, month } = nowBE();
  const prevKey = month === 1 ? (year - 1) * 100 + 12 : year * 100 + month - 1;
  // กลุ่มที่รายงานรายเดือนถึงเดือนที่แล้วแล้ว แยกตามสินค้า
  const doneBy = {};
  for (const r of reports) {
    if (r.period !== 'monthly' || +r.year * 100 + +r.month < prevKey) continue;
    const e = enterpriseById[r.enterprise_id];
    if (e) (doneBy[e.product_id] ||= new Set()).add(e.id);
  }
  const yr = String(year);
  const ytd = monthly(reports, yr).reduce((s, r) => s + n(r.revenue), 0);
  const last = latestMonth(reports, yr);
  const reported = last ? reporters(reports, yr, last).size : 0;
  const recent = [...reports].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).slice(0, 4);
  const groupsBy = enterprises.reduce((a, e) => ((a[e.product_id] = (a[e.product_id] || 0) + 1), a), {});

  return (
    <>
      <section className="home-title">
        <h1><span className="nw">ข้อมูลการผลิต</span><span className="nw">และรายได้</span> <span className="nw">สินค้าอัตลักษณ์</span><span className="nw">จังหวัดหนองบัวลำภู</span></h1>
        <p>ใช้ร่วมกันทุกหน่วยงาน เพื่อรายงานผลผลิต รายได้ และประมาณการของกลุ่มวิสาหกิจชุมชนและผู้ประกอบการ 14 สินค้า ข้อมูลทั้งหมดเก็บไว้ใน Google Sheet ชุดเดียว</p>
      </section>

      <section className="section pick" aria-labelledby="pick-h">
        <div className="section-head">
          <h2 id="pick-h">เลือกสินค้าเพื่อรายงานข้อมูล</h2>
          <ol className="steps inline" aria-label="ขั้นตอนการรายงาน">
            <li className="now"><b>1</b>เลือกสินค้า</li><li><b>2</b>เลือกกลุ่ม</li><li><b>3</b>รายงานข้อมูล</li>
          </ol>
        </div>
        <ul className="ptiles">
          {[...products].sort((a, b) => n(a.sort) - n(b.sort)).map(p => {
            const g = groupsBy[p.id] || 0, d = doneBy[p.id]?.size || 0;
            return (
              <li key={p.id}>
                <Link to={`/entry/product/${p.id}`} className="ptile">
                  <img src={productImg(p.id)} alt="" loading="lazy" width="160" height="160" />
                  <b>{p.name}</b>
                  <small>{g ? <>{g} กลุ่ม · รายงานแล้ว {d}</> : 'ยังไม่มีกลุ่ม'}</small>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="doors">
        <div className="door">
          <h2><Icon name="monitoring" size={30} />Dashboard</h2>
          <p>ดูภาพรวมรายได้ของจังหวัด แนวโน้มรายเดือน รายอำเภอ และดูว่ากลุ่มไหนรายงานแล้ว กลุ่มไหนยังไม่รายงาน</p>
          <div className="minifig">
            <div><small>รายได้สะสมปี {yr}</small><b>{baht(ytd)}</b></div>
            <div><small>รายงานล่าสุด</small><b>{last ? MONTHS[last - 1] : '—'}</b></div>
            <div><small>กลุ่มที่รายงานเดือนนั้น</small><b>{reported} / {enterprises.length}</b></div>
          </div>
          <div className="actions"><Link to="/dashboard" className="btn btn-primary">เปิด Dashboard <Icon name="arrow_forward" /></Link></div>
        </div>

        <div className="door">
          <h2><Icon name="edit_document" size={30} />กรอกข้อมูล</h2>
          <p>เพิ่มรายงานรายเดือนหรือรายปี ดูรายการที่ทุกหน่วยงานกรอกไว้ และแก้ไขข้อมูลที่ไม่ถูกต้อง</p>
          {recent.length > 0 ? (
            <ul className="recent" aria-label="แก้ไขล่าสุด">
              {recent.map(r => (
                <li key={r.id}>
                  <span>{enterpriseById[r.enterprise_id]?.name || 'ไม่ทราบชื่อกลุ่ม'} · {periodLabel(r)}</span>
                  <span>{r.reporter || 'ไม่ระบุผู้กรอก'} · {when(r.updated_at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">ยังไม่มีรายงาน เริ่มกรอกรายการแรกได้เลย</p>}
          <div className="actions">
            <Link to="/entry/records" className="btn">ดูรายการทั้งหมด</Link>
            <Link to="/entry/new" className="btn btn-primary"><Icon name="add" />กรอกข้อมูลใหม่</Link>
          </div>
        </div>
      </section>

    </>
  );
}
