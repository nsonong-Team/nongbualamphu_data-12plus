import { useState } from 'react';
import Icon from './Icon.jsx';
import { OTHER, decodeList, encodeList } from '../lib/enterprise.js';

/**
 * Tick-any list. "อื่น ๆ" always opens a text box; `detailAll` opens one under every ticked choice
 * (e.g. the page name for Facebook). Each ticked choice can hold several rows (two shop fronts, two pages):
 * they are stored as repeated entries, "หน้าร้าน…: ตลาดเช้า | หน้าร้าน…: ตัวเมือง".
 */
export function ChoiceList({ options, value, onChange, detailAll = false, detailPlaceholder = 'ระบุรายละเอียด', otherPlaceholder = 'ระบุ', addLabel = 'เพิ่มอีก', columns = false }) {
  const list = decodeList(value);
  const [focus, setFocus] = useState(null); // { label, k } of the row to focus once it appears
  const order = l => options.indexOf(l);
  const commit = next => onChange(encodeList(next.filter(x => options.includes(x.label)).sort((a, b) => order(a.label) - order(b.label))));
  const toggle = label => {
    const on = list.some(x => x.label === label);
    commit(on ? list.filter(x => x.label !== label) : [...list, { label, detail: '' }]);
    setFocus(on ? null : { label, k: 0 });
  };
  const addRow = label => {
    const at = list.reduce((last, x, i) => (x.label === label ? i : last), -1) + 1;
    commit([...list.slice(0, at), { label, detail: '' }, ...list.slice(at)]);
    setFocus({ label, k: list.filter(x => x.label === label).length });
  };
  const setDetail = (i, detail) => commit(list.map((x, j) => (j === i ? { ...x, detail } : x)));
  const removeRow = i => commit(list.filter((_, j) => j !== i));
  return (
    <ul className={`choices-list ${columns ? 'cols' : ''}`}>
      {options.map(o => {
        const rows = list.map((x, i) => ({ ...x, i })).filter(x => x.label === o);
        const on = rows.length > 0;
        const showDetail = on && (detailAll || o === OTHER);
        const ph = o === OTHER ? otherPlaceholder : detailPlaceholder;
        return (
          <li key={o}>
            <label className="check">
              <input type="checkbox" checked={on} onChange={() => toggle(o)} />
              <span>{o}</span>
            </label>
            {showDetail && <>
              {rows.map((x, k) => (
                <div className="choice-row" key={k}>
                  <input className="input input-sm" value={x.detail} onChange={e => setDetail(x.i, e.target.value.replace(/\|/g, '/'))}
                    placeholder={rows.length > 1 ? `${ph} (${k + 1})` : ph} aria-label={`${o}: ${ph} ${k + 1}`}
                    autoFocus={focus?.label === o && focus.k === k} />
                  {rows.length > 1 && (
                    <button type="button" className="choice-x" onClick={() => removeRow(x.i)} aria-label={`ลบแถวที่ ${k + 1} ของ ${o}`}>
                      <Icon name="close" size={18} />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" className="choice-add" onClick={() => addRow(o)}><Icon name="add" size={18} />{o === OTHER ? 'เพิ่มอีก' : addLabel}</button>
            </>}
          </li>
        );
      })}
    </ul>
  );
}

export const SEP = ' | ';

/**
 * "ไม่แปรรูป (ขายสด): ขายข้าวเปลือก | ขายในชุมชน" → { choice: 'ไม่แปรรูป (ขายสด)', rows: ['ขายข้าวเปลือก', 'ขายในชุมชน'] }
 * Anything that is not one of the options is "อื่น ๆ" with the text as its rows.
 */
export function parseOther(value, options) {
  const v = value || '';
  if (!v) return { choice: '', rows: [] };
  for (const o of options) {
    if (v === o) return { choice: o, rows: [''] };
    if (v.startsWith(`${o}: `)) return { choice: o, rows: v.slice(o.length + 2).split(SEP) };
  }
  return { choice: OTHER, rows: v.split(SEP) };
}
function encodeOther(choice, rows) {
  if (!choice) return '';
  if (choice === OTHER) return rows.join(SEP);
  return rows.length === 1 && !rows[0] ? choice : `${choice}: ${rows.join(SEP)}`;
}

/**
 * Select from a fixed list, or pick "อื่น ๆ (ระบุ)" and type.
 * With `multi`, whatever is picked gets detail rows that can be added with "+ เพิ่มอีก"
 * (for "อื่น ๆ" the rows are the typed values themselves).
 */
export function SelectOther({ value, onChange, options, placeholder = 'เลือก', otherPlaceholder = 'ระบุ', detailPlaceholder = 'รายละเอียดเพิ่มเติม (ถ้ามี)', labelledBy, multi = true }) {
  const [forced, setForced] = useState(false);
  const [focusRow, setFocusRow] = useState(-1);
  const parsed = multi ? parseOther(value, options)
    : { choice: !value ? '' : options.includes(value) ? value : OTHER, rows: value && !options.includes(value) ? [value] : [] };
  const choice = forced && !value ? OTHER : parsed.choice;
  const rows = choice === OTHER && !parsed.rows.length ? [''] : choice === OTHER || multi ? parsed.rows : [];
  const isOther = choice === OTHER;
  const ph = isOther ? otherPlaceholder : detailPlaceholder;
  const setRows = next => onChange(multi ? encodeOther(choice, next) : next[0] || '');
  return (
    <div className="select-other">
      <select className="select" aria-labelledby={labelledBy} value={choice}
        onChange={e => {
          const x = e.target.value;
          setForced(x === OTHER);
          setFocusRow(x === OTHER ? 0 : -1);
          onChange(x === OTHER ? '' : x);
        }}>
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
        <option value={OTHER}>{OTHER} (ระบุ)</option>
      </select>
      {rows.map((r, k) => (
        <div className="choice-row flush" key={k}>
          <input className="input" value={r} placeholder={rows.length > 1 ? `${ph} (${k + 1})` : ph}
            aria-labelledby={labelledBy} autoFocus={k === focusRow}
            onChange={e => setRows(rows.map((x, j) => (j === k ? e.target.value.replace(/\|/g, '/') : x)))} />
          {rows.length > 1 && (
            <button type="button" className="choice-x" onClick={() => setRows(rows.filter((_, j) => j !== k))} aria-label={`ลบแถวที่ ${k + 1}`}>
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
      ))}
      {choice && multi && (
        <button type="button" className="choice-add flush" onClick={() => { setFocusRow(rows.length); setRows([...rows, '']); }}>
          <Icon name="add" size={18} />เพิ่มอีก
        </button>
      )}
    </div>
  );
}

/** Before saving: drop blank detail rows of a SelectOther value. */
export function tidyOther(value, options) {
  const { choice, rows } = parseOther(value, options);
  const kept = rows.map(x => x.trim()).filter(Boolean);
  return choice === OTHER ? kept.join(SEP) : encodeOther(choice, kept.length ? kept : ['']);
}

/** Short text for summaries: "ไม่แปรรูป (ขายสด) (ขายข้าวเปลือก, ขายในชุมชน)". */
export function showOther(value, options) {
  const { choice, rows } = parseOther(value, options);
  const kept = rows.map(x => x.trim()).filter(Boolean);
  if (choice === OTHER) return kept.join(', ');
  return kept.length ? `${choice} (${kept.join(', ')})` : choice;
}
