import { describe, it, expect } from 'vitest';
import { fmtInt, fmtDec } from './format';

describe('format', () => {
  it('groups thousands with a space', () => expect(fmtInt(1640)).toBe('1 640'));
  it('rounds to integer', () => expect(fmtInt(1639.6)).toBe('1 640'));
  it('uses a true minus for negatives', () => expect(fmtInt(-410)).toBe('−410'));
  it('uses decimal comma', () => expect(fmtDec(82.44)).toBe('82,4'));
  it('fmtDec respects digits', () => expect(fmtDec(1.256, 2)).toBe('1,26'));
});

import { addDays, daysBetween, fmtDayLabel } from './format';
describe('dates', () => {
  it('addDays crosses month', () => expect(addDays('2026-11-30', 1)).toBe('2026-12-01'));
  it('daysBetween', () => expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7));
  it('day label pt', () => expect(fmtDayLabel('2026-12-08')).toBe('ter, 8 dez'));
});
