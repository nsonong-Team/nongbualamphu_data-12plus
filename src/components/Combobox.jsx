import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';

/**
 * Searchable dropdown.
 * options: [{ value, label?, hint?, group? }]
 * strict: only listed values may be chosen (otherwise the typed text can be used as a new value).
 */
export default function Combobox({ value, onChange, options, placeholder = 'เลือก', searchPlaceholder, strict = false, multi = false, disabled = false, labelledBy, emptyText = 'ยังไม่มีรายการ' }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const trigger = useRef(null);
  const listRef = useRef(null);
  const id = useId();

  const picked = multi ? String(value || '').split(/[,，]/).map(s => s.trim()).filter(Boolean) : [];
  const isOn = v => (multi ? picked.includes(v) : v === value);
  const current = options.find(o => o.value === value);
  const display = multi ? picked.join(', ') : current ? (current.label || current.value) : value;

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return options;
    return options.filter(o => `${o.label || o.value} ${o.hint || ''}`.toLowerCase().includes(s));
  }, [options, q]);
  const typed = q.trim();
  const canCustom = !strict && typed && !options.some(o => (o.label || o.value) === typed) && !(multi && picked.includes(typed));
  const rows = canCustom ? [...filtered, { value: typed, custom: true }] : filtered;

  useEffect(() => {
    if (!open) return undefined;
    const close = e => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('touchstart', close); };
  }, [open]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function show() {
    if (disabled) return;
    setQ('');
    const i = options.findIndex(o => o.value === value);
    setActive(i >= 0 ? i : 0);
    setOpen(true);
  }
  function pick(o) {
    if (multi && o.value) {
      onChange((picked.includes(o.value) ? picked.filter(v => v !== o.value) : [...picked, o.value]).join(', '));
      setQ('');
      return;
    }
    onChange(o.value);
    setOpen(false);
    trigger.current?.focus();
  }
  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, rows.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (rows[active]) pick(rows[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); trigger.current?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  }

  let lastGroup = null;
  return (
    <div className="combo" ref={root}>
      <button
        ref={trigger} type="button" className="input combo-trigger" disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-labelledby={labelledBy}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={e => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); show(); } }}
      >
        <span className={`val ${display ? '' : 'ph'}`}>{display || placeholder}</span>
        <Icon name="expand_more" />
      </button>
      {open && (
        <div className="combo-pop">
          <label className="combo-search">
            <Icon name="search" size={20} />
            <input
              autoFocus value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKey}
              placeholder={searchPlaceholder || (strict ? 'ค้นหา' : 'ค้นหา หรือพิมพ์ชื่อใหม่')}
              role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-autocomplete="list"
              aria-activedescendant={rows[active] ? `${id}-o${active}` : undefined}
            />
          </label>
          <ul className="combo-list" role="listbox" aria-multiselectable={multi || undefined} id={`${id}-list`} ref={listRef}>
            {rows.length === 0 && <li className="none">{options.length ? 'ไม่พบรายการที่ค้นหา' : emptyText}</li>}
            {rows.map((o, i) => {
              const head = !o.custom && o.group && o.group !== lastGroup ? <li className="combo-group" role="presentation" key={`g-${o.group}`}>{o.group}</li> : null;
              if (!o.custom) lastGroup = o.group;
              return [head,
                <li
                  key={o.custom ? '__custom' : o.value} id={`${id}-o${i}`} data-i={i} role="option"
                  aria-selected={!o.custom && isOn(o.value)}
                  className={`${i === active ? 'active' : ''} ${o.custom ? 'custom' : ''}`}
                  onMouseEnter={() => setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => pick(o)}
                >
                  {o.custom ? <><Icon name="add" size={18} /><span className="txt">ใช้ “{o.value}”</span></> : <>
                    <span className="txt">{o.label || o.value}</span>
                    {o.hint && <small>{o.hint}</small>}
                    {isOn(o.value) && <Icon name="check" size={18} />}
                  </>}
                </li>];
            })}
          </ul>
          {!strict && (value || multi) && (
            <div className="combo-foot">
              <span>{multi ? `เลือกแล้ว ${picked.length} รายการ · เลือกได้หลายรายการ` : `ค่าปัจจุบัน: ${display}`}</span>
              <span style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => { onChange(''); if (!multi) setOpen(false); }}>ล้างค่า</button>
                {multi && <button type="button" className="btn btn-sm" onClick={() => { setOpen(false); trigger.current?.focus(); }}>เสร็จ</button>}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Distinct values of `field` across rows, most used first. `split` breaks comma lists into items. */
export function historyOptions(rows, field, { split = false, group } = {}) {
  const count = new Map();
  for (const r of rows) {
    const v = String(r[field] ?? '');
    for (const part of (split ? v.split(/[,，]/) : [v])) {
      const t = part.trim();
      if (t) count.set(t, (count.get(t) || 0) + 1);
    }
  }
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
    .map(([value, n]) => ({ value, hint: `กรอกแล้ว ${n} ครั้ง`, group }));
}

/** Combine option lists, keeping the first occurrence of each value. */
export function mergeOptions(...lists) {
  const seen = new Set();
  return lists.flat().filter(o => (seen.has(o.value) ? false : (seen.add(o.value), true)));
}
