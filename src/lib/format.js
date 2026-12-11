export const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
export const MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export const DISTRICTS = ['เมืองหนองบัวลำภู', 'นากลาง', 'นาวัง', 'โนนสัง', 'ศรีบุญเรือง', 'สุวรรณคูหา'];

/** Current Buddhist-era year and month (1-12). */
export function nowBE() {
  const d = new Date();
  return { year: d.getFullYear() + 543, month: d.getMonth() + 1 };
}

export const YEARS = (() => { const y = nowBE().year; return [y - 2, y - 1, y].map(String); })();

const nf = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 });
export const num = v => (v === '' || v == null || isNaN(+v) ? '—' : nf.format(+v));

export function baht(v) {
  if (v === '' || v == null || isNaN(+v)) return '—';
  const n = +v;
  if (Math.abs(n) >= 1e6) return nf.format(Math.round(n / 1e4) / 100) + ' ล้าน';
  return nf.format(Math.round(n));
}

export function when(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const diff = (Date.now() - d) / 1000;
  if (diff < 60) return 'เมื่อสักครู่';
  if (diff < 3600) return `${Math.floor(diff / 60)} นาทีที่แล้ว`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ชั่วโมงที่แล้ว`;
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear() + 543}`;
}

export const periodLabel = r => (r.period === 'yearly' ? `ปี ${r.year}` : `${MONTHS[+r.month - 1] || ''} ${r.year}`);

/** Thumbnail of one of the 14 products (public/img/p01.webp … p14.webp). */
export const productImg = pid => {
  const n = String(pid || '').replace(/\D/g, '');
  return n ? `${import.meta.env.BASE_URL}img/p${String(+n).padStart(2, '0')}.webp` : '';
};
