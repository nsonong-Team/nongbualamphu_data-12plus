import { useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { uploadPhoto } from '../data/api.js';

const LATLNG = /(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/;

/** Link that opens the location in Google Maps: accepts "lat, lng", a maps link, or a place name. */
export function mapHref(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  const m = LATLNG.exec(s);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m ? `${m[1]},${m[2]}` : s)}`;
}

/** พิกัด/ลิงก์แผนที่: วางลิงก์ Google Maps หรือพิกัด หรือกดใช้ตำแหน่งปัจจุบันของเครื่อง */
export function MapInput({ value, onChange, labelledBy }) {
  const [state, setState] = useState('');
  function locate() {
    if (!navigator.geolocation) { setState('เครื่องนี้หาตำแหน่งไม่ได้ ให้วางลิงก์จาก Google Maps แทน'); return; }
    setState('กำลังหาตำแหน่ง…');
    navigator.geolocation.getCurrentPosition(
      p => { onChange(`${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`); setState('ได้ตำแหน่งของเครื่องนี้แล้ว ตรวจในแผนที่ว่าตรงกับที่ตั้งกลุ่ม'); },
      () => setState('หาตำแหน่งไม่ได้ (อาจยังไม่อนุญาตให้เว็บใช้ตำแหน่ง) ให้วางลิงก์จาก Google Maps แทน'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  const href = mapHref(value);
  return (
    <div className="mapinput">
      <input className="input" aria-labelledby={labelledBy} value={value} onChange={e => onChange(e.target.value)}
        placeholder="เช่น 17.204321, 102.440512 หรือลิงก์ https://maps.app.goo.gl/…" />
      <div className="row">
        <button type="button" className="btn btn-sm" onClick={locate}><Icon name="my_location" size={18} />ใช้ตำแหน่งปัจจุบัน</button>
        {href && <a className="btn btn-sm" href={href} target="_blank" rel="noreferrer"><Icon name="map" size={18} />เปิดในแผนที่</a>}
        {state && <span className="help">{state}</span>}
      </div>
    </div>
  );
}

/** Shrinks a photo to at most 1280px on its long side and returns base64 JPEG. */
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('เปิดไฟล์รูปนี้ไม่ได้')); };
    img.src = url;
  });
}

/** ภาพกลุ่ม/ผู้ประกอบการ: เลือกหรือถ่ายรูป ย่อขนาดในเครื่อง แล้วอัปโหลดเก็บใน Google Drive */
export function PhotoInput({ value, onChange, name }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setErr('เลือกได้เฉพาะไฟล์รูป'); return; }
    setBusy(true); setErr('');
    try {
      const data = await shrink(file);
      onChange(await uploadPhoto({ data, mime: 'image/jpeg', name }));
    } catch (er) {
      setErr(/ไม่รู้จัก/.test(er.message)
        ? 'อัปโหลดไม่ได้: Apps Script ยังเป็นเวอร์ชันเก่า ต้อง Deploy เวอร์ชันใหม่ก่อน (ดู README)'
        : `อัปโหลดไม่สำเร็จ: ${er.message}`);
    } finally { setBusy(false); }
  }
  return (
    <div className="photoinput">
      <div className="frame">{value ? <img src={value} alt="ภาพกลุ่ม" /> : <Icon name="add_a_photo" size={36} />}</div>
      <div className="col">
        <div className="row">
          <button type="button" className="btn btn-sm" onClick={() => input.current?.click()} disabled={busy}>
            <Icon name="photo_camera" size={18} />{busy ? 'กำลังอัปโหลด…' : value ? 'เปลี่ยนรูป' : 'เลือกรูป / ถ่ายรูป'}
          </button>
          {value && !busy && <button type="button" className="btn btn-sm btn-quiet" onClick={() => onChange('')}>เอารูปออก</button>}
        </div>
        <span className="help">รูปหน้าร้าน สถานที่ผลิต หรือสมาชิกกลุ่ม 1 รูป ระบบย่อขนาดให้เอง และเก็บไว้ใน Google Drive ของระบบ</span>
        {err && <span className="err">{err}</span>}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  );
}
