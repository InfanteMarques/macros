import { useEffect, useState, type ReactNode } from 'react';
import { fmtInt } from '../lib/format';

export function Ring({ value, max, size = 140, stroke = 12, children }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  const over = max > 0 && value > max;
  const [shown, setShown] = useState(0);
  useEffect(() => { const id = requestAnimationFrame(() => setShown(pct)); return () => cancelAnimationFrame(id); }, [pct]);
  const id = `rg${size}`;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={id} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor={over ? '#ff9a7a' : '#d4ff6a'} />
            <stop offset="1" stopColor={over ? '#f06a8a' : '#7ad94a'} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#202025" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - shown)} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
    </div>
  );
}

export function MacroBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div>
      <div className="between" style={{ fontSize: 12, color: 'var(--mut)', marginBottom: 5 }}>
        <span>{label}</span>
        <b className="num" style={{ color: 'var(--txt)', fontWeight: 600 }}>{fmtInt(value)} / {fmtInt(max)} g</b>
      </div>
      <div className="bar"><i style={{ width: `${pct}%`, background: color }} /></div>
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <>
      <div className="sheet-bg" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="grab" />
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </>
  );
}

export function MacroLine({ m, kcalFirst = true }: { m: { kcal: number; p: number; c: number; f: number }; kcalFirst?: boolean }) {
  return (
    <span className="num">
      {kcalFirst && <>{fmtInt(m.kcal)} kcal · </>}
      <span className="pP">{fmtInt(m.p)}P</span> · <span className="pC">{fmtInt(m.c)}H</span> · <span className="pF">{fmtInt(m.f)}G</span>
    </span>
  );
}

/** Numeric input that accepts decimal comma. */
export function NumInput({ value, onChange, placeholder, suffix, step, autoFocus, ariaLabel }: {
  value: number | null; onChange: (n: number | null) => void; placeholder?: string; suffix?: string; step?: number; autoFocus?: boolean; ariaLabel?: string;
}) {
  const [txt, setTxt] = useState(value === null || Number.isNaN(value) ? '' : String(value).replace('.', ','));
  useEffect(() => {
    const cur = txt.trim() === '' ? null : Number(txt.replace(',', '.'));
    if (cur !== value) setTxt(value === null ? '' : String(value).replace('.', ','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div style={{ position: 'relative' }}>
      <input className="input num" inputMode="decimal" value={txt} placeholder={placeholder} autoFocus={autoFocus} aria-label={ariaLabel} step={step}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9.,]/g, '');
          setTxt(t);
          const n = Number(t.replace(',', '.'));
          onChange(t.trim() === '' || Number.isNaN(n) ? null : n);
        }} />
      {suffix && <span style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--mut)', fontSize: 14 }}>{suffix}</span>}
    </div>
  );
}

export function Toast({ msg }: { msg: string | null }) {
  return msg ? <div className="toast">{msg}</div> : null;
}
