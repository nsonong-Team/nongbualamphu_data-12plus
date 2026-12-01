import Icon from './Icon.jsx';
import { when } from '../lib/format.js';

/** Shown when a form reopened with an unsaved draft from this browser. */
export default function DraftNotice({ at, onDiscard }) {
  if (!at) return null;
  return (
    <div className="notice" role="status">
      <Icon name="history" />
      <span className="grow"><b>กู้คืนข้อมูลที่ยังไม่ได้บันทึก</b> จากที่กรอกค้างไว้ {when(new Date(at).toISOString())} ตรวจสอบแล้วกดบันทึกได้เลย</span>
      <button type="button" className="btn btn-sm" onClick={onDiscard}>ทิ้งข้อมูลนี้</button>
    </div>
  );
}
