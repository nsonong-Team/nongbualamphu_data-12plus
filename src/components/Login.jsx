import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../data/store.jsx';
import Icon from './Icon.jsx';

/** หน้าต่างใส่ PIN 6 หลัก */
function PinDialog({ open, onClose }) {
  const { login } = useData();
  const ref = useRef(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setPin(''); setErr(''); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]);

  async function submit(e) {
    // หน้าต่างนี้อาจเปิดจากในฟอร์มรายงาน: ไม่ให้การกดเข้าสู่ระบบไปกดบันทึกฟอร์มนั้นด้วย
    e.preventDefault();
    e.stopPropagation();
    if (!/^\d{6}$/.test(pin)) { setErr('PIN ต้องเป็นตัวเลข 6 หลัก'); return; }
    setBusy(true); setErr('');
    try { await login(pin); onClose(); } catch (er) { setErr(er.message); setPin(''); } finally { setBusy(false); }
  }

  return createPortal(
    <dialog ref={ref} className="pin-dialog" onClose={onClose} aria-labelledby="pin-h">
      <form onSubmit={submit}>
        <h2 id="pin-h"><Icon name="lock" />เข้าสู่ระบบเพื่อแก้ไขข้อมูล</h2>
        <p>ใส่ PIN 6 หลักที่ผู้ดูแลระบบให้ไว้ เพิ่มข้อมูลใหม่ได้โดยไม่ต้องเข้าสู่ระบบ แต่การแก้ไขหรือลบต้องใช้ PIN</p>
        <label className="field">
          <span>PIN</span>
          <input className="input pin-input" type="password" inputMode="numeric" autoComplete="current-password" maxLength={6}
            value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus aria-invalid={!!err} />
          {err && <span className="err" role="alert">{err}</span>}
        </label>
        <div className="pin-actions">
          <button type="button" className="btn btn-quiet" onClick={onClose}>ยกเลิก</button>
          <button type="submit" className="btn btn-primary" disabled={busy || pin.length !== 6}>{busy ? 'กำลังตรวจ…' : 'เข้าสู่ระบบ'}</button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}

/** ปุ่มบนแถบเมนู: เข้าสู่ระบบ / ชื่อผู้ใช้ + ออกจากระบบ */
export function LoginButton() {
  const { editor, logout } = useData();
  const [open, setOpen] = useState(false);
  if (editor) {
    return (
      <span className="who-chip">
        <Icon name="verified_user" size={18} /><span className="who-name">{editor}</span>
        <button type="button" className="linkbtn" onClick={logout} title="ออกจากระบบ">ออก<span className="login-label">จากระบบ</span></button>
      </span>
    );
  }
  return (
    <>
      <button type="button" className="login-btn" onClick={() => setOpen(true)} aria-label="เข้าสู่ระบบ" title="เข้าสู่ระบบเพื่อแก้ไข/ลบ"><Icon name="lock" size={18} /><span className="login-label">เข้าสู่ระบบ</span></button>
      <PinDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** แถบแจ้งในหน้าที่แก้ไขได้เฉพาะผู้มี PIN */
export function LockNotice({ what = 'แก้ไขหรือลบรายการนี้' }) {
  const { editor } = useData();
  const [open, setOpen] = useState(false);
  if (editor) return null;
  return (
    <div className="notice lock" role="status">
      <Icon name="lock" />
      <span className="grow">ดูข้อมูลได้ แต่ต้องเข้าสู่ระบบด้วย PIN ก่อน จึงจะ{what}ได้</span>
      <button type="button" className="btn btn-sm btn-primary" onClick={() => setOpen(true)}>เข้าสู่ระบบ</button>
      <PinDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
