import { useId, useState } from 'react';
import Icon from './Icon.jsx';
import Combobox from './Combobox.jsx';
import { FIXED_COSTS, VAR_COSTS, YIELD_UNITS, badCosts, costSummary, decodeCosts, encodeCosts, num, numInput, sumCosts, unitOf, yieldUnit } from '../lib/cost.js';

const baht = x => (Number.isFinite(x) ? x.toLocaleString('th-TH', { maximumFractionDigits: 2 }) : '—');

/**
 * Tick the costs that apply and type how much each one was; "อื่น ๆ" rows take their own name.
 * Value is the encoded list, e.g. "ค่าน้ำ: 120 | ค่าขนส่ง: 300".
 */
function CostList({ title, mark, presets, value, onChange }) {
  const rows = decodeCosts(value);
  const [focus, setFocus] = useState(null);
  const presetRows = presets.map(p => rows.find(r => r.label === p)).filter(Boolean);
  const custom = rows.filter(r => !presets.includes(r.label));
  const commit = (pre, cus) => onChange(encodeCosts([...presets.map(p => pre.find(r => r.label === p)).filter(Boolean), ...cus]));
  const toggle = label => {
    const on = presetRows.some(r => r.label === label);
    commit(on ? presetRows.filter(r => r.label !== label) : [...presetRows, { label, amount: '' }], custom);
    setFocus(on ? null : label);
  };
  const setAmount = (label, amount) => commit(presetRows.map(r => (r.label === label ? { ...r, amount: numInput(amount) } : r)), custom);
  const setCustom = (i, k, v) => commit(presetRows, custom.map((r, j) => (j === i ? { ...r, [k]: k === 'amount' ? numInput(v) : v } : r)));
  const addCustom = () => { commit(presetRows, [...custom, { label: '', amount: '' }]); setFocus(`c${custom.length}`); };
  const dropCustom = i => commit(presetRows, custom.filter((_, j) => j !== i));
  const bad = a => a !== '' && !(num(a) >= 0);

  return (
    <div className="cost-list">
      <div className="cost-list-head">
        <span className="cost-mark" aria-hidden="true">{mark}</span>
        <span className="cost-list-title">{title}</span>
        <span className="cost-total">รวม <b>{baht(sumCosts(value))}</b> บาท</span>
      </div>
      <ul>
        {presets.map(p => {
          const r = presetRows.find(x => x.label === p);
          return (
            <li key={p} className="cost-row">
              <label className="check"><input type="checkbox" checked={!!r} onChange={() => toggle(p)} /><span>{p}</span></label>
              {r && (
                <span className={`cost-amt ${bad(r.amount) ? 'bad' : ''}`}>
                  <input className="input input-sm" inputMode="decimal" value={r.amount} onChange={e => setAmount(p, e.target.value)}
                    aria-label={`${p} (บาท)`} placeholder="0" autoFocus={focus === p} />
                  <span>บาท</span>
                </span>
              )}
            </li>
          );
        })}
        {custom.map((r, i) => (
          <li key={`c${i}`} className="cost-row custom">
            <input className="input input-sm" value={r.label} onChange={e => setCustom(i, 'label', e.target.value)}
              placeholder="อื่น ๆ ระบุชื่อรายการ" aria-label={`ชื่อรายการอื่นที่ ${i + 1}`} autoFocus={focus === `c${i}`} />
            <span className={`cost-amt ${bad(r.amount) ? 'bad' : ''}`}>
              <input className="input input-sm" inputMode="decimal" value={r.amount} onChange={e => setCustom(i, 'amount', e.target.value)}
                aria-label={`${r.label || `รายการอื่นที่ ${i + 1}`} (บาท)`} placeholder="0" />
              <span>บาท</span>
            </span>
            <button type="button" className="choice-x" onClick={() => dropCustom(i)} aria-label={`ลบรายการ ${r.label || `อื่นที่ ${i + 1}`}`}>
              <Icon name="close" size={18} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="choice-add flush" onClick={addCustom}><Icon name="add" size={18} />อื่น ๆ (เพิ่มรายการเอง)</button>
    </div>
  );
}

/** Production cost and break-even for one product; everything counts one production round. */
export default function CostSection({ item, set, error }) {
  const lid = useId();
  const unit = yieldUnit(item);
  const s = costSummary(item);
  const priceUnit = unitOf(item.price_unit);
  const mismatch = priceUnit && item.cost_yield_unit && priceUnit !== item.cost_yield_unit;
  const n0 = x => Math.max(0, Math.ceil(x - 1e-9)).toLocaleString('th-TH');

  return (
    <section className="cost span-6" aria-labelledby={`${lid}-h`}>
      <h3 className="cost-h" id={`${lid}-h`}><Icon name="calculate" />ต้นทุนการผลิตและจุดคุ้มทุน</h3>
      <p className="muted cost-help">กรอกตัวเลขของ <b>การผลิต 1 รอบ</b> ติ๊กรายการที่มีแล้วใส่จำนวนเงิน ระบบรวมยอดและคำนวณต้นทุนต่อหน่วยกับจุดคุ้มทุนให้เอง</p>

      <div className="cost-top">
        <label className="field">
          <span>พื้นที่การผลิต <em>(ไร่)</em></span>
          <input className="input" inputMode="decimal" value={item.cost_area_rai} onChange={e => set('cost_area_rai')(numInput(e.target.value))} placeholder="เช่น 5" />
        </label>
        <label className={`field ${item.cost_yield !== '' && !(num(item.cost_yield) > 0) ? 'invalid' : ''}`}>
          <span><span className="cost-mark sm" aria-hidden="true">③</span> ผลผลิตต่อรอบ</span>
          <input className="input" inputMode="decimal" value={item.cost_yield} onChange={e => set('cost_yield')(numInput(e.target.value))} placeholder="เช่น 100" />
        </label>
        <div className="field">
          <span id={`${lid}-u`}>หน่วยผลผลิต</span>
          <Combobox labelledBy={`${lid}-u`} value={item.cost_yield_unit} onChange={set('cost_yield_unit')}
            options={YIELD_UNITS.map(v => ({ value: v, group: 'หน่วยทั่วไป' }))} placeholder={unit} />
        </div>
      </div>
      {mismatch && <p className="cost-warn"><Icon name="warning" size={18} />ราคาขายตั้งไว้เป็น บาท/{priceUnit} แต่ผลผลิตเป็น{item.cost_yield_unit} ควรใช้หน่วยเดียวกัน ไม่อย่างนั้นจุดคุ้มทุนจะคลาดเคลื่อน</p>}

      <div className="cost-lists">
        <CostList title="ต้นทุนผันแปร" mark="①" presets={VAR_COSTS} value={item.cost_variable} onChange={set('cost_variable')} />
        <CostList title="ต้นทุนคงที่" mark="②" presets={FIXED_COSTS} value={item.cost_fixed} onChange={set('cost_fixed')} />
      </div>
      {error && <p className="err-block">{error}</p>}

      <div className="cost-result" aria-live="polite">
        <div className="cost-fig">
          <span>ต้นทุนต่อหน่วย</span>
          <b>{s.unitCost == null ? '—' : baht(s.unitCost)}</b>
          <small>{s.unitCost == null ? 'กรอกผลผลิตต่อรอบก่อน' : `บาท/${unit} · (① + ②) ÷ ③ = (${baht(s.v)} + ${baht(s.f)}) ÷ ${baht(s.y)}`}</small>
        </div>
        <div className="cost-fig be">
          <span>จุดคุ้มทุน</span>
          {s.state === 'ok' && <>
            <b>{n0(s.breakeven)} <i>{unit}</i></b>
            <small>ต้องขายให้ได้อย่างน้อย {n0(s.breakeven)} {unit} ถึงจะคืนทุน · ② ÷ (ราคาขาย − ต้นทุนผันแปรต่อหน่วย) = {baht(s.f)} ÷ ({baht(s.p)} − {baht(s.varUnit)})</small>
          </>}
          {s.state === 'need-yield' && <><b>—</b><small>กรอกผลผลิตต่อรอบก่อน</small></>}
          {s.state === 'need-price' && <><b>—</b><small>กรอก "ราคาขาย" ด้านบนก่อน</small></>}
          {s.state === 'need-fixed' && <><b>—</b><small>ติ๊กต้นทุนคงที่ ② และใส่จำนวนเงินก่อน</small></>}
          {s.state === 'loss' && <><b className="neg">ไม่คุ้มทุน</b><small>ราคาขาย {baht(s.p)} บาท ไม่สูงกว่าต้นทุนผันแปรต่อหน่วย {baht(s.varUnit)} บาท ขายเท่าไรก็ยังขาดทุน</small></>}
        </div>
        {s.profit != null && (
          <p className={`cost-note ${s.profit >= 0 ? 'ok' : 'neg'}`}>
            ถ้าขายผลผลิตหมดทั้งรอบ ({baht(s.y)} {unit}) จะ{s.profit >= 0 ? 'มีกำไร' : 'ขาดทุน'}ประมาณ <b>{baht(Math.abs(s.profit))}</b> บาท
          </p>
        )}
      </div>
    </section>
  );
}

export const costError = it => (badCosts(it.cost_variable) || badCosts(it.cost_fixed) ? 'จำนวนเงินต้นทุนต้องเป็นตัวเลข' : '')
  || (String(it.cost_yield || '') !== '' && !(num(it.cost_yield) > 0) ? 'ผลผลิตต่อรอบต้องเป็นตัวเลขมากกว่า 0' : '')
  || (String(it.cost_area_rai || '') !== '' && !(num(it.cost_area_rai) >= 0) ? 'พื้นที่การผลิตต้องเป็นตัวเลข' : '');
