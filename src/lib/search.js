/** ค้นหาแบบไม่สนช่องว่างและตัวพิมพ์ใหญ่เล็ก: "ข้าว ฮาง" เจอ "ข้าวฮาง" */
export const squash = s => String(s || '').toLowerCase().replace(/[\s​.,\-–_/()"'“”]+/g, '');

/** every word of the query must appear somewhere in the text */
export const matches = (text, q) => {
  const t = squash(text);
  return String(q || '').trim().split(/\s+/).filter(Boolean).every(w => t.includes(squash(w)));
};

// คำนำหน้าที่ทุกกลุ่มมีเหมือนกัน ตัดออกก่อนเทียบชื่อ ไม่งั้นทุกกลุ่มจะดู "คล้ายกัน"
const COMMON = ['วิสาหกิจชุมชน', 'วิสาหกิจ', 'ห้างหุ้นส่วนจำกัด', 'หจก', 'บริษัท', 'จำกัด', 'กลุ่ม', 'ชุมชน', 'ร้าน', 'บ้าน', 'ตำบล', 'อำเภอ'];
const core = s => COMMON.reduce((x, w) => x.split(squash(w)).join(''), squash(s));
const grams = s => { const g = new Set(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
const dice = (a, b) => {
  const A = grams(a), B = grams(b);
  if (!A.size || !B.size) return 0;
  let n = 0; A.forEach(x => { if (B.has(x)) n++; });
  return (2 * n) / (A.size + B.size);
};

/** groups whose name looks like `name` (spelling slips, extra words), most alike first */
export function similarNames(name, list, { exclude, limit = 5 } = {}) {
  const c = core(name);
  if (c.length < 3) return [];
  return list
    .filter(e => e.id !== exclude && e.name)
    .map(e => {
      const d = core(e.name);
      // คำสั้น ๆ เช่น "ข้าว" อยู่ในชื่อหลายกลุ่ม: นับว่าคล้ายเพราะมีอยู่ในชื่อ ก็ต่อเมื่อยาวพอ (6 ตัวขึ้นไป)
      const score = Math.min(c.length, d.length) >= 6 && (d.includes(c) || c.includes(d)) ? 1 : dice(c, d);
      return { e, score };
    })
    .filter(x => x.score >= 0.55)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(x => x.e);
}
