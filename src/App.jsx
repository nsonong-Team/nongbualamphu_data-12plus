import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useData } from './data/store.jsx';
import Icon from './components/Icon.jsx';
import Toast from './components/Toast.jsx';
import { LoginButton } from './components/Login.jsx';
import { useTheme } from './lib/theme.js';
import Home from './pages/Home.jsx';
import Dashboard from './pages/Dashboard.jsx';
import EntryHub from './pages/EntryHub.jsx';
import Records from './pages/Records.jsx';
import NewRecord from './pages/NewRecord.jsx';
import ReportForm from './pages/ReportForm.jsx';
import EnterpriseForm from './pages/EnterpriseForm.jsx';
import Backfill from './pages/Backfill.jsx';
import ProductPage from './pages/ProductPage.jsx';

// a new mount per group (and for "new"), so moving from one group's form to another never carries its fields over
function EnterpriseFormFresh() {
  const { pathname, search } = useLocation();
  return <EnterpriseForm key={pathname + search} />;
}

export default function App() {
  const { status, error, reload, demo } = useData();
  const { theme, toggle } = useTheme();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="app">
      <header className="masthead">
        <div className="masthead-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="30" height="30"><path d="M8 23V12M14 23V8M20 23v-7M26 23H6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" /></svg>
            </span>
            <span className="brand-text">
              <b>ระบบข้อมูลสินค้าอัตลักษณ์ 12Plus+</b>
              <small>จังหวัดหนองบัวลำภู</small>
            </span>
          </NavLink>
          <nav className="mainnav" aria-label="เมนูหลัก">
            <NavLink to="/" end>หน้าแรก</NavLink>
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/entry">กรอกข้อมูล</NavLink>
            <LoginButton />
            <button type="button" className="theme-btn" onClick={toggle}
              aria-label={theme === 'dark' ? 'เปลี่ยนเป็นธีมสว่าง' : 'เปลี่ยนเป็นธีมมืด'} title={theme === 'dark' ? 'ธีมสว่าง' : 'ธีมมืด'}>
              <Icon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} size={20} />
            </button>
          </nav>
        </div>
      </header>

      {demo && (
        <div className="demo-strip" role="note">
          <Icon name="science" size={18} />
          <span><b>โหมดสาธิต</b> ยังไม่ได้เชื่อม Google Sheet ตัวเลขผลผลิตและรายได้เป็นข้อมูลตัวอย่าง และข้อมูลที่กรอกจะเก็บไว้ในเบราว์เซอร์นี้เท่านั้น</span>
        </div>
      )}

      <main className="page">
        {status === 'loading' && <div className="state"><span className="spinner" aria-hidden="true" />กำลังโหลดข้อมูลจาก Google Sheet…</div>}
        {status === 'error' && (
          <div className="state state-error" role="alert">
            <Icon name="cloud_off" size={28} />
            <div><b>โหลดข้อมูลไม่สำเร็จ</b><p>{error}. ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต หรือการ Deploy ของ Apps Script แล้วลองใหม่</p></div>
            <button className="btn" onClick={reload}>ลองใหม่</button>
          </div>
        )}
        {status === 'ready' && (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/entry" element={<EntryHub />} />
            <Route path="/entry/records" element={<Records />} />
            <Route path="/entry/new" element={<NewRecord />} />
            <Route path="/entry/report/:id" element={<ReportForm />} />
            <Route path="/entry/backfill" element={<Backfill />} />
            <Route path="/entry/product/:pid" element={<ProductPage />} />
            <Route path="/entry/enterprise/:id" element={<EnterpriseFormFresh />} />
            <Route path="*" element={<div className="state">ไม่พบหน้านี้ <NavLink to="/">กลับหน้าแรก</NavLink></div>} />
          </Routes>
        )}
      </main>

      <Toast />
      <footer className="foot">
        <span>ระบบข้อมูลสินค้าอัตลักษณ์ 12Plus+ จังหวัดหนองบัวลำภู</span>
        <span>ข้อมูลจัดเก็บใน Google Sheet</span>
      </footer>
    </div>
  );
}
