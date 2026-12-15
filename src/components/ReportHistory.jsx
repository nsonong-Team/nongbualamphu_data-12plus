import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from './Icon.jsx';
import { num, periodLabel, when } from '../lib/format.js';

const key = r => (+r.year || 0) * 100 + (r.period === 'monthly' ? +r.month || 0 : 13);

/** ประวัติการรายงานของกลุ่มหนึ่ง ใช้ใต้ฟอร์มรายงาน เพื่อเทียบกับเดือนก่อน ๆ และกดไปแก้ได้ */
export default function ReportHistory({ enterpriseId, currentId, item }) {
  const { reports, editor } = useData();
  const [all, setAll] = useState(false);
  if (!enterpriseId) return null;
  const list = reports.filter(r => r.enterprise_id === enterpriseId).sort((a, b) => key(b) - key(a) || String(b.updated_at).localeCompare(String(a.updated_at)));
  const shown = all ? list : list.slice(0, 8);
  const backfill = `/entry/backfill?enterprise=${enterpriseId}${item ? `&item=${encodeURIComponent(item)}` : ''}`;

  return (
    <section className="history" aria-labelledby="hist-h">
      <div className="section-head">
        <h2 id="hist-h"><Icon name="history" />ประวัติการรายงานของกลุ่มนี้<span className="count">{list.length}</span></h2>
        <Link className="btn btn-sm" to={backfill}><Icon name="table_rows" size={18} />กรอก/แก้ย้อนหลังแบบตาราง</Link>
      </div>
      {list.length === 0 ? <p className="muted">ยังไม่เคยรายงาน รายการนี้จะเป็นรายงานแรกของกลุ่ม</p> : (
        <div className="tablewrap">
          <table className="ledger stack">
            <thead><tr><th>งวด</th><th>ผลิตภัณฑ์</th><th className="r">ปริมาณ</th><th className="r">รายได้ (บาท)</th><th>ผู้กรอก</th><th /></tr></thead>
            <tbody>
              {shown.map(r => (
                <tr key={r.id} className={r.id === currentId ? 'current' : ''}>
                  <td className="nowrap">{periodLabel(r)}{r.period === 'yearly' && <span className="meta">รายปี</span>}</td>
                  <td data-label="ผลิตภัณฑ์:">{r.item || <span className="muted">—</span>}</td>
                  <td className="r nowrap" data-label="ปริมาณ:">{r.quantity === '' ? '—' : `${num(r.quantity)} ${r.unit || ''}`}</td>
                  <td className="r nowrap" data-label="รายได้:">{num(r.revenue)}</td>
                  <td data-label="ผู้กรอก:">{r.reporter || 'ไม่ระบุ'}<span className="meta">{when(r.updated_at)}</span></td>
                  <td className="act">{r.id === currentId ? <span className="pill gold">กำลังแก้</span>
                    : <Link className="btn btn-sm" to={`/entry/report/${r.id}`}>{editor ? <><Icon name="edit" size={18} />แก้ไข</> : <><Icon name="visibility" size={18} />ดู</>}</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length > 8 && <button type="button" className="btn btn-quiet" onClick={() => setAll(v => !v)}>{all ? 'แสดงน้อยลง' : `แสดงทั้งหมด ${list.length} รายการ`}</button>}
    </section>
  );
}
