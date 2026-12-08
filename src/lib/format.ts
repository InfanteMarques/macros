const MINUS = '−';

function group(intStr: string): string {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function fmtInt(n: number): string {
  const r = Math.round(n);
  const s = group(String(Math.abs(r)));
  return r < 0 ? MINUS + s : s;
}

export function fmtDec(n: number, d = 1): string {
  const neg = n < 0;
  const [i, f] = Math.abs(n).toFixed(d).split('.');
  const s = group(i) + (f ? ',' + f : '');
  return neg && Number(Math.abs(n).toFixed(d)) !== 0 ? MINUS + s : s;
}

export function fmtSigned(n: number, d = 1): string {
  return (n > 0 ? '+' : '') + fmtDec(n, d);
}

export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return todayISO(dt);
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

const DOW = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function fmtDayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${DOW[dt.getDay()]}, ${d} ${MON[m - 1]}`;
}
export function fmtShortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MON[m - 1]}`;
}

/** When the app resumes on a new day, a selection of the old "today" follows to the new one. */
export function rolloverDate(selected: string, prevToday: string, nowToday: string): string {
  return selected === prevToday && prevToday !== nowToday ? nowToday : selected;
}
