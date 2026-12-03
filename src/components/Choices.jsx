import { useState } from 'react';
import Icon from './Icon.jsx';
import { OTHER, decodeList, encodeList } from '../lib/enterprise.js';

/**
 * Tick-any list. "อื่น ๆ" always opens a text box; `detailAll` opens one under every ticked choice
 * (e.g. the page name for Facebook). Each ticked choice can hold several rows (two shop fronts, two pages):
 * they are stored as repeated entries, "หน้าร้าน…: ตลาดเช้า | หน้าร้าน…: ตัวเมือง".
 */
export function ChoiceList({ options, value, onChange, detailAll = false, detailPlaceholder = 'ระบุรายละเอียด', otherPlaceholder = 'ระบุ', addLabel = 'เพิ่มอีก' }) {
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
    <ul className="choices-list">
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
 * Select from a fixed list, or pick "อื่น ๆ (ระบุ)" and type. The value is the chosen or typed text.
 * With `multi`, the typed part can hold several rows, stored as "แบบที่หนึ่ง | แบบที่สอง".
 */
export function SelectOther({ value, onChange, options, placeholder = 'เลือก', otherPlaceholder = 'ระบุ', labelledBy, multi = true }) {
  const [forced, setForced] = useState(false);
  const [focusRow, setFocusRow] = useState(-1);
  const v = value || '';
  const isOther = forced || (v !== '' && !options.includes(v));
  const rows = isOther ? (multi ? v.split(SEP) : [v]) : [];
  const setRows = next => onChange(next.join(SEP));
  return (
    <div className="select-other">
      <select className="select" aria-labelledby={labelledBy} value={isOther ? OTHER : v}
        onChange={e => {
          const x = e.target.value;
          if (x === OTHER) { setForced(true); setFocusRow(0); onChange(''); } else { setForced(false); onChange(x); }
        }}>
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
        <option value={OTHER}>{OTHER} (ระบุ)</option>
      </select>
      {rows.map((r, k) => (
        <div className="choice-row flush" key={k}>
          <input className="input" value={r} placeholder={rows.length > 1 ? `${otherPlaceholder} (${k + 1})` : otherPlaceholder}
            aria-labelledby={labelledBy} autoFocus={k === focusRow}
            onChange={e => setRows(rows.map((x, j) => (j === k ? e.target.value.replace(/\|/g, '/') : x)))} />
          {rows.length > 1 && (
            <button type="button" className="choice-x" onClick={() => setRows(rows.filter((_, j) => j !== k))} aria-label={`ลบแถวที่ ${k + 1}`}>
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
      ))}
      {isOther && multi && (
        <button type="button" className="choice-add flush" onClick={() => { setFocusRow(rows.length); setRows([...rows, '']); }}>
          <Icon name="add" size={18} />เพิ่มอีก
        </button>
      )}
    </div>
  );
}

/** Before saving: drop blank rows of a SelectOther value. */
export const tidyOther = text => String(text || '').split(SEP).map(x => x.trim()).filter(Boolean).join(SEP);
