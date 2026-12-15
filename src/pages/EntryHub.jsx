import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from '../components/Icon.jsx';
import { periodLabel, when } from '../lib/format.js';
import { seed } from '../data/api.js';

export default function EntryHub() {
  const { reports, enterprises, products, enterpriseById, importSeed, demo, editor } = useData();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const recent = [...reports, ...enterprises.filter(e => e.updated_at)]
    .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
    .slice(0, 6);
  const needsSeed = !demo && (products.length === 0 || enterprises.length === 0);

  async function runImport() {
    setBusy(true); setErr('');
    try { await importSeed(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <>
      <div className="pagehead"><h1>กรอกข้อมูล<span className="sub">เลือกว่าจะดูรายการที่มีอยู่ หรือเพิ่มข้อมูลใหม่</span></h1></div>

      {needsSeed && (
        <div className="notice" style={{ marginTop: 24 }}>
          <Icon name="database" />
          <div className="grow">
            <b>Google Sheet ยังว่างอยู่</b>
            <p>นำเข้ารายชื่อสินค้า {seed.products.length} รายการ และกลุ่ม/ผู้ประกอบการ {seed.enterprises.length} กลุ่ม จากแบบฟอร์ม Excel เดิมได้ในครั้งเดียว</p>
            {err && <p style={{ color: 'var(--bad)' }}>{err}</p>}
          </div>
          <button className="btn btn-primary" onClick={runImport} disabled={busy}>{busy ? 'กำลังนำเข้า…' : 'นำเข้ารายชื่อเริ่มต้น'}</button>
        </div>
      )}

      <section className="choices">
        <div className="choice">
          <h2><Icon name="table_view" size={28} />รายการทั้งหมด</h2>
          <p>ดูว่าใครกรอกอะไรไปแล้วบ้าง ค้นหา กรอง และกดแก้ไขรายการไหนก็ได้</p>
          <div className="counts">
            <div><b>{reports.length}</b><small>รายงานผลผลิต</small></div>
            <div><b>{enterprises.length}</b><small>กลุ่ม/ผู้ประกอบการ</small></div>
          </div>
          <ul className="choice-list">
            <li><Link to="/entry/records?tab=reports"><Icon name="receipt_long" /><span><b>รายงานผลผลิตและรายได้</b><small>รายเดือนและรายปี</small></span><Icon name="chevron_right" /></Link></li>
            <li><Link to="/entry/records?tab=enterprises"><Icon name="groups" /><span><b>ทำเนียบกลุ่ม/ผู้ประกอบการ</b><small>ข้อมูลกลุ่ม ผลิตภัณฑ์ การรับรอง ช่องทางจำหน่าย</small></span><Icon name="chevron_right" /></Link></li>
          </ul>
        </div>

        <div className="choice">
          <h2><Icon name="note_add" size={28} />กรอกข้อมูลใหม่</h2>
          <p>เลือกประเภทข้อมูลที่จะกรอก ช่องในฟอร์มตรงกับแบบรายงาน Excel เดิมทุกช่อง</p>
          <ul className="choice-list">
            <li><Link to="/entry/report/new?period=monthly"><Icon name="calendar_month" /><span><b>รายงานรายเดือน</b><small>ปริมาณ รายได้ และประมาณการเดือนถัดไป</small></span><Icon name="chevron_right" /></Link></li>
            <li><Link to="/entry/backfill"><Icon name="table_rows" /><span><b>กรอกย้อนหลังหลายเดือน</b><small>กรอกทั้งปีของกลุ่มเดียวในตารางเดียว แก้ค่าที่เคยรายงานได้</small></span><Icon name="chevron_right" /></Link></li>
            <li><Link to="/entry/report/new?period=yearly"><Icon name="date_range" /><span><b>รายงานรายปี</b><small>ย้อนหลัง 3 ปี</small></span><Icon name="chevron_right" /></Link></li>
            <li><Link to="/entry/enterprise/new"><Icon name="group_add" /><span><b>เพิ่มกลุ่ม/ผู้ประกอบการ</b><small>ข้อมูลเครือข่ายสำหรับทำเนียบ</small></span><Icon name="chevron_right" /></Link></li>
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2>แก้ไขล่าสุด</h2></div>
        {recent.length === 0 ? <div className="empty"><b>ยังไม่มีการแก้ไข</b>รายการที่กรอกหรือแก้ไขจะแสดงที่นี่</div> : (
          <div className="tablewrap">
            <table className="ledger stack">
              <thead><tr><th>รายการ</th><th>ผู้กรอก</th><th>เวลา</th><th /></tr></thead>
              <tbody>
                {recent.map(x => {
                  const isReport = 'period' in x;
                  return (
                    <tr key={x.id}>
                      <td className="name">{isReport ? `${enterpriseById[x.enterprise_id]?.name || 'ไม่ทราบชื่อกลุ่ม'}` : x.name}
                        <span className="meta">{isReport ? `รายงาน${x.period === 'yearly' ? 'รายปี' : 'รายเดือน'} · ${periodLabel(x)}` : 'ข้อมูลกลุ่ม/ผู้ประกอบการ'}</span></td>
                      <td data-label="ผู้กรอก:">{(isReport ? x.reporter : x.updated_by) || 'ไม่ระบุ'}</td>
                      <td className="muted nowrap" data-label="เวลา:">{when(x.updated_at)}</td>
                      <td className="act"><Link className="btn btn-sm" to={isReport ? `/entry/report/${x.id}` : `/entry/enterprise/${x.id}`}>{editor ? <><Icon name="edit" size={18} />แก้ไข</> : <><Icon name="visibility" size={18} />ดู</>}</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
