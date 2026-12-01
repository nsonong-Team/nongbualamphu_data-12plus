import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData } from '../data/store.jsx';
import Icon from '../components/Icon.jsx';
import { useRevealSelectedTab } from '../lib/tabs.js';
import { DISTRICTS, MONTHS, MONTHS_SHORT, baht, nowBE, num } from '../lib/format.js';
import { latestMonth, mainUnit, n, qtyIn } from '../lib/stats.js';

const VIEWS = [
  { id: 'complete', label: 'ความครบถ้วนการรายงาน', icon: 'grid_on' },
  { id: 'district', label: 'รายอำเภอ', icon: 'location_on' },
  { id: 'yearly', label: 'เปรียบเทียบรายปี', icon: 'stacked_bar_chart' },
  { id: 'missing', label: 'ยังไม่รายงาน', icon: 'pending_actions' },
  { id: 'forecast', label: 'ประมาณการเดือนหน้า', icon: 'trending_up' },
];

export default function Dashboard() {
  const { products, enterprises, reports, productById, demo, years, enterpriseTag } = useData();
  const gName = g => (enterpriseTag(g) ? `${g.name} (${enterpriseTag(g)})` : g.name);
  const [params, setParams] = useSearchParams();
  const now = nowBE();
  const year = params.get('year') || String(now.year);
  const district = params.get('district') || '';
  const product = params.get('product') || '';
  const view = params.get('view') || 'complete';
  const tabRow = useRevealSelectedTab(view);
  const set = (k, v) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };

  // groups in scope
  const groups = useMemo(() => enterprises.filter(e => (!district || e.district === district) && (!product || e.product_id === product)), [enterprises, district, product]);
  const gid = useMemo(() => new Set(groups.map(g => g.id)), [groups]);
  const scoped = useMemo(() => reports.filter(r => gid.has(r.enterprise_id)), [reports, gid]);
  const mon = useMemo(() => scoped.filter(r => r.period === 'monthly' && String(r.year) === year), [scoped, year]);

  const isCurrentYear = +year === now.year;
  const lastMonth = isCurrentYear ? now.month : 12;
  const month = +(params.get('month') || latestMonth(scoped, year) || lastMonth);

  const byMonth = Array.from({ length: 12 }, (_, i) => mon.filter(r => n(r.month) === i + 1));
  const revOf = rows => rows.reduce((s, r) => s + n(r.revenue), 0);
  const revMonth = revOf(byMonth[month - 1]);
  const revPrev = month > 1 ? revOf(byMonth[month - 2]) : 0;
  const ytd = byMonth.slice(0, month).reduce((s, rows) => s + revOf(rows), 0);
  const reportedNow = new Set(byMonth[month - 1].map(r => r.enterprise_id));
  const fcRows = byMonth[month - 1].filter(r => r.forecast_next !== '');
  const fcUnit = mainUnit(fcRows);
  const change = revPrev ? ((revMonth - revPrev) / revPrev) * 100 : null;

  const scopeLine = [`${MONTHS[month - 1]} ${year}`, district ? `อ.${district}` : 'ทุกอำเภอ', product ? productById[product]?.name : `${products.length} สินค้า`].join(' · ');
  const productRows = [...products].sort((a, b) => n(a.sort) - n(b.sort)).filter(p => !product || p.id === product);

  return (
    <>
      <div className="pagehead">
        <h1>ภาพรวมการผลิตและรายได้<span className="sub">{scopeLine}{demo ? ' · ข้อมูลตัวอย่าง' : ''}</span></h1>
        <div className="filters">
          <label className="field"><span>ปี พ.ศ.</span>
            <select className="select" value={year} onChange={e => { const p = new URLSearchParams(params); p.set('year', e.target.value); p.delete('month'); setParams(p, { replace: true }); }}>
              {years.map(y => <option key={y}>{y}</option>)}</select></label>
          <label className="field"><span>เดือน</span>
            <select className="select" value={month} onChange={e => set('month', e.target.value)}>
              {MONTHS.map((m, i) => <option key={m} value={i + 1} disabled={isCurrentYear && i + 1 > now.month}>{m}</option>)}</select></label>
          <label className="field"><span>อำเภอ</span>
            <select className="select" value={district} onChange={e => set('district', e.target.value)}>
              <option value="">ทุกอำเภอ</option>{DISTRICTS.map(d => <option key={d}>{d}</option>)}</select></label>
          <label className="field"><span>สินค้า</span>
            <select className="select" value={product} onChange={e => set('product', e.target.value)}>
              <option value="">ทุกสินค้า</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        </div>
      </div>

      <section className="figures" aria-label="ตัวเลขสรุป">
        <div className="figure"><small>รายได้ {MONTHS[month - 1]}</small><b>{baht(revMonth)}<span>บาท</span></b>
          <div className={`note ${change == null ? '' : change >= 0 ? 'ok' : 'warn'}`}>{change == null ? 'ไม่มีข้อมูลเดือนก่อนให้เทียบ' : `${change >= 0 ? '▲' : '▼'} ${Math.abs(change).toFixed(1)}% จากเดือนก่อน`}</div></div>
        <div className="figure"><small>รายได้สะสม ม.ค.–{MONTHS_SHORT[month - 1]} {year}</small><b>{baht(ytd)}<span>บาท</span></b>
          <div className="note">จาก {new Set(byMonth.slice(0, month).flat().map(r => r.enterprise_id)).size} กลุ่มที่เคยรายงาน</div></div>
        <div className="figure"><small>กลุ่มที่รายงานเดือนนี้</small><b>{reportedNow.size}<span>/ {groups.length} กลุ่ม</span></b>
          <div className={`note ${groups.length && reportedNow.size === groups.length ? 'ok' : 'warn'}`}>{groups.length ? `ยังไม่รายงาน ${groups.length - reportedNow.size} กลุ่ม` : 'ยังไม่มีกลุ่มในขอบเขตนี้'}</div></div>
        <div className="figure"><small>ประมาณการผลผลิตเดือนถัดไป</small><b>{fcUnit ? num(qtyIn(fcRows.map(r => ({ ...r, quantity: r.forecast_next })), fcUnit)) : '—'}<span>{fcUnit}</span></b>
          <div className="note">{fcRows.length ? `จาก ${new Set(fcRows.map(r => r.enterprise_id)).size} กลุ่มที่ระบุ` : 'ยังไม่มีกลุ่มระบุประมาณการ'}</div></div>
      </section>

      <div className="dash-grid section">
        <section>
          <div className="section-head"><h2>รายได้รายเดือน ปี {year}</h2><span className="hint">กดที่แท่งเพื่อเลือกเดือน</span></div>
          <MonthBars byMonth={byMonth.map(revOf)} counts={byMonth.map(r => r.length)} selected={month} lastMonth={lastMonth} onPick={m => set('month', String(m))} />
          <div className="legend"><span><i className="lg-full" />เดือนที่เลือก</span><span><i className="lg-part" />เดือนอื่น</span><span><i className="lg-none" />ไม่มีรายงาน</span></div>
        </section>

        <section>
          <div className="section-head"><h2>ตามสินค้า</h2><span className="hint">{MONTHS[month - 1]} {year}</span></div>
          <div className="tablewrap">
            <table className="ledger">
              <thead><tr><th>สินค้า</th><th className="r">รายงาน</th><th className="r">รายได้ (บาท)</th><th className="r">สะสมทั้งปี</th></tr></thead>
              <tbody>
                {productRows.map(p => {
                  const pg = groups.filter(g => g.product_id === p.id);
                  const rows = byMonth[month - 1].filter(r => r.product_id === p.id);
                  const rep = new Set(rows.map(r => r.enterprise_id)).size;
                  const y = byMonth.slice(0, month).flat().filter(r => r.product_id === p.id);
                  return (
                    <tr key={p.id}>
                      <td><button className="sortbtn name" onClick={() => set('product', product === p.id ? '' : p.id)} title="กรองเฉพาะสินค้านี้">{p.name}</button></td>
                      <td className="r nowrap">{pg.length ? <span className={`pill ${rep === pg.length ? 'ok' : rep ? 'warn' : 'none'}`}>{rep}/{pg.length}</span> : <span className="muted">ไม่มีกลุ่ม</span>}</td>
                      <td className="r">{rows.length ? num(revOf(rows)) : '—'}</td>
                      <td className="r muted">{y.length ? num(revOf(y)) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
              {productRows.length > 1 && <tfoot><tr><td>รวม</td><td className="r">{reportedNow.size}/{groups.length}</td><td className="r">{num(revMonth)}</td><td className="r">{num(ytd)}</td></tr></tfoot>}
            </table>
          </div>
        </section>
      </div>

      <section className="section">
        <div className="section-head"><h2>มุมมองสรุป</h2><span className="hint">เลือกดูได้หลายแบบ ใช้ตัวกรองชุดเดียวกับด้านบน</span></div>
        <div className="tabs" role="tablist" ref={tabRow} style={{ marginTop: 0 }}>
          {VIEWS.map(v => <button key={v.id} role="tab" aria-selected={view === v.id} onClick={e => { set('view', v.id); }}><Icon name={v.icon} size={18} />{v.label}</button>)}
        </div>
        <div style={{ paddingTop: 20 }}>
          {view === 'complete' && <Completeness {...{ products: productRows, groups, mon, month, lastMonth, year, product, onPick: m => set('month', String(m)), gName }} />}
          {view === 'district' && <Districts {...{ groups, byMonth, month, revOf }} />}
          {view === 'yearly' && <Yearly {...{ products: productRows, scoped, year, month, revOf }} />}
          {view === 'missing' && <Missing {...{ groups, reportedNow, month, year, productById, gName }} />}
          {view === 'forecast' && <Forecast {...{ rows: fcRows, productById, month }} />}
        </div>
      </section>
    </>
  );
}

/* ---------- Monthly revenue bars ---------- */
function MonthBars({ byMonth, counts, selected, lastMonth, onPick }) {
  const W = 720, H = 260, top = 24, base = H - 28, gap = 10;
  const max = Math.max(...byMonth, 1);
  const bw = (W - gap * 11) / 12;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="กราฟแท่งรายได้รายเดือน">
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" className="hatch-line" /></pattern>
      </defs>
      <line className="axis" x1="0" x2={W} y1={base} y2={base} />
      {byMonth.map((v, i) => {
        const m = i + 1, x = i * (bw + gap);
        const future = m > lastMonth;
        const h = Math.max(((base - top) * v) / max, v ? 2 : 0);
        const sel = m === selected;
        return (
          <g key={m} onClick={() => !future && onPick(m)} style={{ cursor: future ? 'default' : 'pointer' }}>
            <title>{`${MONTHS[i]}: ${counts[i] ? `${num(v)} บาท จาก ${counts[i]} รายงาน` : future ? 'ยังไม่ถึง' : 'ไม่มีรายงาน'}`}</title>
            <rect x={x} y={top} width={bw} height={base - top} fill="transparent" />
            {!future && !counts[i] && <rect x={x + 0.5} y={top + (base - top) * 0.55} width={bw - 1} height={(base - top) * 0.45} fill="url(#hatch)" className="missing" strokeDasharray="3 3" />}
            {counts[i] > 0 && <rect className={`bar ${sel ? 'sel' : ''}`} x={x} y={base - h} width={bw} height={h} />}
            {sel && counts[i] > 0 && <text className="val" x={x + bw / 2} y={base - h - 8} textAnchor="middle">{baht(v)}</text>}
            <text x={x + bw / 2} y={H - 8} textAnchor="middle" className={sel ? 'lab-sel' : undefined}>{MONTHS_SHORT[i]}</text>
            {sel && <line x1={x} x2={x + bw} y1={base + 2} y2={base + 2} className="selmark" strokeWidth="3" />}
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Signature: reporting-completeness ledger ---------- */
function Completeness({ products, groups, mon, month, lastMonth, year, product, onPick, gName }) {
  // rows are products, or the groups of one product when a product filter is set
  const rows = product
    ? groups.map(g => ({ key: g.id, label: gName(g), sub: g.district, members: [g.id], link: g }))
    : products.map(p => ({ key: p.id, label: p.name, members: groups.filter(g => g.product_id === p.id).map(g => g.id) }));
  const rep = Array.from({ length: 12 }, (_, i) => new Set(mon.filter(r => n(r.month) === i + 1).map(r => r.enterprise_id)));

  if (!rows.length) return <div className="empty"><b>ยังไม่มีกลุ่มในขอบเขตนี้</b>เพิ่มกลุ่มได้ที่หน้า กรอกข้อมูล</div>;
  return (
    <>
      <div style={{ overflowX: 'auto' }}>
        <div className="cgrid" role="table" aria-label={`ความครบถ้วนการรายงาน ปี ${year}`}>
          <div role="row" style={{ display: 'contents' }}>
            <span role="columnheader" />
            {MONTHS_SHORT.map((m, i) => <span role="columnheader" key={m} className={`mh ${i + 1 === month ? 'sel' : ''}`}>{m}</span>)}
          </div>
          {rows.map(row => (
            <div role="row" key={row.key} style={{ display: 'contents' }}>
              <span role="rowheader" className="rl" title={row.label}>{row.label}{row.sub && <small>อ.{row.sub}</small>}{!product && <small>{row.members.length || ''}</small>}</span>
              {rep.map((s, i) => {
                const m = i + 1;
                const total = row.members.length;
                const done = row.members.filter(id => s.has(id)).length;
                let cls = 'none';
                if (m > lastMonth) cls = 'future';
                else if (!total) cls = 'nogroup';
                else if (done === total) cls = 'full';
                else if (done > 0) cls = 'part';
                const label = cls === 'future' ? 'ยังไม่ถึง' : cls === 'nogroup' ? 'ไม่มีกลุ่ม' : `รายงานแล้ว ${done} จาก ${total}`;
                const props = { className: `cell ${cls} ${m === month ? 'now' : ''}`, title: `${row.label} · ${MONTHS[i]}: ${label}`, 'aria-label': `${row.label} ${MONTHS[i]}: ${label}` };
                const text = !product && cls === 'part' ? done : '';
                if (row.link && cls === 'none') return <Link key={m} {...props} to={`/entry/report/new?period=monthly&enterprise=${row.link.id}&year=${year}&month=${m}`}>{text}</Link>;
                if (cls !== 'future' && !row.link) return <button key={m} {...props} type="button" onClick={() => onPick(m)}>{text}</button>;
                return <span key={m} {...props} role="cell">{text}</span>;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="legend">
        <span><i className="lg-full" />รายงานครบ</span><span><i className="lg-part" />รายงานบางกลุ่ม (ตัวเลข = จำนวนกลุ่ม)</span>
        <span><i className="lg-now" />เดือนที่เลือก</span><span><i className="lg-none" />ยังไม่รายงาน</span><span><i className="lg-future" />ยังไม่ถึง</span>{!product && <span><i className="lg-nogroup" />ยังไม่มีกลุ่มในระบบ</span>}
        {product && <span>กดช่องเส้นประเพื่อกรอกรายงานของเดือนนั้น</span>}
      </div>
    </>
  );
}

function Districts({ groups, byMonth, month, revOf }) {
  const rows = DISTRICTS.map(d => {
    const ids = new Set(groups.filter(g => g.district === d).map(g => g.id));
    const m = byMonth[month - 1].filter(r => ids.has(r.enterprise_id));
    const y = byMonth.slice(0, month).flat().filter(r => ids.has(r.enterprise_id));
    return { d, groups: ids.size, reported: new Set(m.map(r => r.enterprise_id)).size, month: revOf(m), ytd: revOf(y) };
  });
  const max = Math.max(...rows.map(r => r.ytd), 1);
  return (
    <div className="dash-grid">
      <div className="hbars" aria-label="รายได้สะสมรายอำเภอ">
        {rows.map(r => (
          <div className="hbar" key={r.d}><span>{r.d}</span><div className="track"><div className="fill" style={{ width: `${(r.ytd / max) * 100}%` }} /></div><span className="v">{r.ytd ? baht(r.ytd) : '—'}</span></div>
        ))}
        <p className="muted" style={{ fontSize: 13 }}>รายได้สะสม ม.ค.–{MONTHS_SHORT[month - 1]} (บาท)</p>
      </div>
      <div className="tablewrap">
        <table className="ledger">
          <thead><tr><th>อำเภอ</th><th className="r">กลุ่ม</th><th className="r">รายงาน {MONTHS_SHORT[month - 1]}</th><th className="r">รายได้ {MONTHS_SHORT[month - 1]}</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.d}><td className="name">{r.d}</td><td className="r">{r.groups || '—'}</td><td className="r">{r.groups ? `${r.reported}/${r.groups}` : '—'}</td><td className="r">{r.month ? num(r.month) : '—'}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

function Yearly({ products, scoped, year, month, revOf }) {
  const ys = [String(+year - 2), String(+year - 1), year];
  const val = (pid, y) => {
    const yr = scoped.filter(r => r.period === 'yearly' && String(r.year) === y && (!pid || r.product_id === pid));
    if (yr.length) return { v: revOf(yr), src: 'รายปี' };
    const m = scoped.filter(r => r.period === 'monthly' && String(r.year) === y && (!pid || r.product_id === pid));
    return m.length ? { v: revOf(m), src: 'รวมรายเดือน' } : null;
  };
  const rows = products.map(p => ({ p, vals: ys.map(y => val(p.id, y)) })).filter(r => r.vals.some(Boolean));
  if (!rows.length) return <div className="empty"><b>ยังไม่มีรายงานรายปี</b>กรอกรายงานรายปีย้อนหลังได้ที่หน้า กรอกข้อมูล</div>;
  const max = Math.max(...rows.flatMap(r => r.vals.map(v => v?.v || 0)), 1);
  const shades = ['var(--hatch)', 'var(--data-2)', 'var(--data)'];
  return (
    <>
      <div className="tablewrap">
        <table className="ledger">
          <thead><tr><th>สินค้า</th>{ys.map((y, i) => <th key={y} className="r"><span className="swatch" style={{ background: shades[i] }} />{y}</th>)}<th style={{ width: '32%' }}>เทียบ 3 ปี</th></tr></thead>
          <tbody>{rows.map(({ p, vals }) => (
            <tr key={p.id}>
              <td className="name">{p.name}</td>
              {vals.map((v, i) => <td key={i} className="r">{v ? num(v.v) : '—'}{v && v.src !== 'รายปี' && <span className="meta">{v.src}</span>}</td>)}
              <td><div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{vals.map((v, i) => <div key={i} style={{ height: 7, width: `${((v?.v || 0) / max) * 100}%`, background: shades[i], borderRadius: 2 }} />)}</div></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>ใช้รายงานรายปีเป็นหลัก ถ้ายังไม่มี จะรวมจากรายงานรายเดือนแทน (ปี {year} รวมถึง{MONTHS[month - 1]})</p>
    </>
  );
}

function Missing({ groups, reportedNow, month, year, productById, gName }) {
  const todo = groups.filter(g => !reportedNow.has(g.id)).sort((a, b) => (a.product_id + a.name).localeCompare(b.product_id + b.name, 'th'));
  if (!groups.length) return <div className="empty"><b>ยังไม่มีกลุ่มในขอบเขตนี้</b></div>;
  if (!todo.length) return <div className="empty"><b>ทุกกลุ่มรายงาน{MONTHS[month - 1]}ครบแล้ว</b></div>;
  return (
    <>
      <p style={{ marginBottom: 12 }}>ยังไม่รายงาน{MONTHS[month - 1]} {year}: <b>{todo.length}</b> จาก {groups.length} กลุ่ม กดชื่อกลุ่มเพื่อกรอกรายงานได้ทันที</p>
      <ul className="todo">
        {todo.map(g => (
          <li key={g.id}>
            <Link to={`/entry/report/new?period=monthly&enterprise=${g.id}&year=${year}&month=${month}`}>{gName(g)}</Link>
            <span className="muted" style={{ whiteSpace: 'nowrap', fontSize: 13 }}>{productById[g.product_id]?.name}{g.district ? ` · ${g.district}` : ''}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Forecast({ rows, productById, month }) {
  const next = MONTHS[month % 12];
  const byKey = {};
  rows.forEach(r => {
    const k = `${r.product_id}|${r.item || ''}|${r.unit}`;
    (byKey[k] ||= { pid: r.product_id, item: r.item, unit: r.unit, qty: 0, groups: new Set() });
    byKey[k].qty += n(r.forecast_next); byKey[k].groups.add(r.enterprise_id);
  });
  const list = Object.values(byKey).sort((a, b) => b.qty - a.qty);
  if (!list.length) return <div className="empty"><b>ยังไม่มีประมาณการ</b>ช่อง “ประมาณการผลผลิตเดือนถัดไป” ในรายงานรายเดือนจะถูกรวมไว้ที่นี่</div>;
  return (
    <div className="tablewrap">
      <table className="ledger">
        <thead><tr><th>สินค้า</th><th>ผลิตภัณฑ์</th><th className="r">ประมาณการ {next}</th><th className="r">จำนวนกลุ่ม</th></tr></thead>
        <tbody>{list.map((x, i) => <tr key={i}><td className="name">{productById[x.pid]?.name}</td><td>{x.item || '—'}</td><td className="r">{num(x.qty)} <span className="muted">{x.unit}</span></td><td className="r">{x.groups.size}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
