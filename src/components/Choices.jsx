import { useId, useState } from 'react';
import { OTHER, decodeList, encodeList } from '../lib/enterprise.js';

/**
 * Tick-any list. "อื่น ๆ" always opens a text box; `detailAll` opens one under every ticked choice
 * (e.g. the page name for Facebook). Value is the sheet-readable text from encodeList.
 */
export function ChoiceList({ options, value, onChange, detailAll = false, detailPlaceholder = 'ระบุรายละเอียด', otherPlaceholder = 'ระบุ' }) {
  const list = decodeList(value);
  const get = label => list.find(x => x.label === label);
  const toggle = label => {
    const next = get(label) ? list.filter(x => x.label !== label) : [...list, { label, detail: '' }];
    onChange(encodeList(options.map(o => next.find(x => x.label === o)).filter(Boolean)));
  };
  const setDetail = (label, detail) => onChange(encodeList(list.map(x => (x.label === label ? { ...x, detail } : x))));
  return (
    <ul className="choices-list">
      {options.map(o => {
        const on = get(o);
        const showDetail = on && (detailAll || o === OTHER);
        return (
          <li key={o}>
            <label className="check">
              <input type="checkbox" checked={!!on} onChange={() => toggle(o)} />
              <span>{o}</span>
            </label>
            {showDetail && (
              <input className="input input-sm" value={on.detail} onChange={e => setDetail(o, e.target.value.replace(/\|/g, '/'))}
                placeholder={o === OTHER ? otherPlaceholder : detailPlaceholder} aria-label={`${o}: ${o === OTHER ? otherPlaceholder : detailPlaceholder}`} autoFocus={o === OTHER && !on.detail} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Select from a fixed list, or pick "อื่น ๆ (ระบุ)" and type. The value is the chosen or typed text. */
export function SelectOther({ value, onChange, options, placeholder = 'เลือก', otherPlaceholder = 'ระบุ', labelledBy }) {
  const [forced, setForced] = useState(false);
  const id = useId();
  const isOther = forced || (value !== '' && value != null && !options.includes(value));
  return (
    <div className="select-other">
      <select className="select" aria-labelledby={labelledBy} value={isOther ? OTHER : value || ''}
        onChange={e => {
          const v = e.target.value;
          if (v === OTHER) { setForced(true); onChange(''); } else { setForced(false); onChange(v); }
        }}>
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
        <option value={OTHER}>{OTHER} (ระบุ)</option>
      </select>
      {isOther && <input id={id} className="input" value={value || ''} onChange={e => onChange(e.target.value)} placeholder={otherPlaceholder} aria-labelledby={labelledBy} autoFocus={forced && !value} />}
    </div>
  );
}
