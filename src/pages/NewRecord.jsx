import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';

export default function NewRecord() {
  return (
    <>
      <nav className="crumbs" aria-label="ตำแหน่ง"><Link to="/entry">กรอกข้อมูล</Link><Icon name="chevron_right" size={16} /><span>กรอกข้อมูลใหม่</span></nav>
      <div className="pagehead"><h1>กรอกข้อมูลใหม่<span className="sub">เลือกประเภทข้อมูลที่จะกรอก</span></h1></div>
      <ul className="choice-list" style={{ marginTop: 24, maxWidth: 760 }}>
        <li><Link to="/entry/report/new?period=monthly"><Icon name="calendar_month" /><span><b>รายงานรายเดือน</b><small>ปริมาณผลผลิต รายได้ (บาท) และประมาณการผลผลิตเดือนถัดไป ของแต่ละกลุ่ม</small></span><Icon name="chevron_right" /></Link></li>
        <li><Link to="/entry/backfill"><Icon name="table_rows" /><span><b>กรอกย้อนหลังหลายเดือน</b><small>กรอกทั้งปีของกลุ่มเดียวในตารางเดียว แก้ค่าที่เคยรายงานได้</small></span><Icon name="chevron_right" /></Link></li>
        <li><Link to="/entry/report/new?period=yearly"><Icon name="date_range" /><span><b>รายงานรายปี</b><small>ปริมาณผลผลิตและรายได้ทั้งปี ย้อนหลัง 3 ปี</small></span><Icon name="chevron_right" /></Link></li>
        <li><Link to="/entry/enterprise/new"><Icon name="group_add" /><span><b>เพิ่มกลุ่ม/ผู้ประกอบการ</b><small>ที่อยู่ เบอร์โทร ผลิตภัณฑ์ ราคา มาตรฐาน ช่องทางจำหน่าย และปัญหาที่ต้องการสนับสนุน</small></span><Icon name="chevron_right" /></Link></li>
      </ul>
    </>
  );
}
