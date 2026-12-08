import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { canApplyAdjust, trendAt } from './coach';
import { parseLine } from './parser';
import { weeklyBudget, weekDays } from './suggest';
import { reconcileEdits, unmatchedWarning } from './logdraft';
import { rolloverDate } from '../lib/format';
import { db, addEntries } from '../data/db';
import { importBackup } from '../data/backup';

describe('F1 adjustment cooldown', () => {
  it('blocks re-applying within 7 days', () => {
    expect(canApplyAdjust('2026-12-05', '2026-12-08')).toBe(false);
    expect(canApplyAdjust('2026-12-01', '2026-12-08')).toBe(true);
    expect(canApplyAdjust(undefined, '2026-12-08')).toBe(true);
  });
});

describe('F2 stale trend', () => {
  const trend = [{ date: '2026-12-01', kg: 80 }, { date: '2026-12-02', kg: 79.9 }];
  it('returns the value within 3 days of last weigh-in', () => expect(trendAt(trend, '2026-12-04')).toBeCloseTo(79.9));
  it('returns null long after the last weigh-in', () => expect(trendAt(trend, '2026-12-20')).toBeNull());
  it('returns null before the first', () => expect(trendAt(trend, '2026-11-20')).toBeNull());
});

describe('F3 edits survive typing', () => {
  it('keeps edits for raws still present, drops the rest', () => {
    const edits = { '200g xpto': { food: null, grams: 1 }, gone: { food: null, grams: 2 } };
    expect(Object.keys(reconcileEdits(edits, ['200g xpto', 'café']))).toEqual(['200g xpto']);
  });
});

describe('F4 unmatched warning', () => {
  it('names unmatched items', () => {
    expect(unmatchedWarning([{ raw: '200g xpto', matched: false }, { raw: 'arroz', matched: true }])).toMatch(/xpto/);
    expect(unmatchedWarning([{ raw: 'arroz', matched: true }])).toBeNull();
  });
});

describe('F5 fractions', () => {
  it('1/2 abacate is half a unit', () => {
    const [it0] = parseLine('1/2 abacate');
    expect(it0.food?.name).toMatch(/Abacate/);
    expect(it0.grams).toBe(70);
  });
});

describe('F6 backup validation', () => {
  beforeEach(async () => { await db.delete(); await db.open(); await addEntries('2026-12-07', 'pa', [{ name: 'A', kcal: 1, p: 1, c: 1, f: 1 }]); });
  it('rejects a backup missing tables', async () => {
    expect((await importBackup(JSON.stringify({ app: 'macros', version: 1, tables: {} }))).ok).toBe(false);
    expect(await db.entries.count()).toBe(1);
  });
  it('rejects entries missing numeric kcal', async () => {
    const tables = { profile: [{ id: 'me', sex: 'm', age: 30, heightCm: 180, weightKg: 80, activity: 'leve', lossRatePct: 0.6, createdAt: 1 }], entries: [{ id: 'x', date: '2026-12-07', meal: 'pa', name: 'B' }], favorites: [], recipes: [], customFoods: [], weights: [], waist: [], steps: [], budgets: [] };
    expect((await importBackup(JSON.stringify({ app: 'macros', version: 1, tables }))).ok).toBe(false);
    expect(await db.entries.count()).toBe(1);
  });
});

describe('F8 partly logged past days', () => {
  it('a past day under 50% of the even share is treated as not logged', () => {
    const days = weekDays('2026-12-07');
    const b = weeklyBudget(14000, days, { '2026-12-07': 400 }, {}, '2026-12-08', 1500);
    expect(b['2026-12-08']).toBeCloseTo(2000);
  });
});

describe('F9 midnight rollover', () => {
  it('moves a selected old-today to the new today', () => {
    expect(rolloverDate('2026-12-07', '2026-12-07', '2026-12-08')).toBe('2026-12-08');
    expect(rolloverDate('2026-12-05', '2026-12-07', '2026-12-08')).toBe('2026-12-05');
  });
});
