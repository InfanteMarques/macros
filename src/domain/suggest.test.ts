import { describe, it, expect } from 'vitest';
import { mealForHour, habitual, closeTheDay, weeklyBudget, weekStart, weekDays, curatedCandidates, scaledItems, type Candidate } from './suggest';
import type { Entry } from '../data/db';

describe('mealForHour', () => {
  it('maps hours to meals', () => {
    expect(mealForHour(8)).toBe('pa');
    expect(mealForHour(13)).toBe('almoco');
    expect(mealForHour(17)).toBe('lanche');
    expect(mealForHour(21)).toBe('jantar');
  });
});

const e = (date: string, meal: Entry['meal'], name: string, kcal: number, favoriteId?: string): Entry => ({
  id: Math.random().toString(), date, meal, name, kcal, p: 10, c: 10, f: 5, createdAt: 0, ...(favoriteId ? { favoriteId } : {}),
});

describe('habitual', () => {
  it('ranks by frequency and recency for the meal, ignoring other meals and today', () => {
    const entries = [
      e('2026-12-07', 'lanche', 'Skyr', 100), e('2026-12-06', 'lanche', 'Skyr', 100), e('2026-12-05', 'lanche', 'Skyr', 100),
      e('2026-12-01', 'lanche', 'Tosta mista', 300),
      e('2026-12-07', 'jantar', 'Salmão', 400),
      e('2026-12-08', 'lanche', 'Banana', 100),
    ];
    const h = habitual(entries, 'lanche', '2026-12-08');
    expect(h.map((x) => x.name)).toEqual(['Skyr', 'Tosta mista']);
    expect(h[0].count).toBe(3);
  });
  it('groups a favourite meal into one habit with all its items', () => {
    const entries = [e('2026-12-07', 'pa', 'Aveia', 150, 'fav1'), e('2026-12-07', 'pa', 'Whey', 120, 'fav1')];
    const h = habitual(entries, 'pa', '2026-12-08', { fav1: 'Pequeno-almoço habitual' });
    expect(h).toHaveLength(1);
    expect(h[0].name).toBe('Pequeno-almoço habitual');
    expect(h[0].kcal).toBe(270);
    expect(h[0].items).toHaveLength(2);
  });
  it('ignores entries older than 28 days', () => {
    expect(habitual([e('2026-10-01', 'pa', 'Velho', 100)], 'pa', '2026-12-08')).toEqual([]);
  });
});

describe('closeTheDay', () => {
  const cands: Candidate[] = [
    { name: 'Azeite', kcal: 115, p: 0, c: 0, f: 13 },
    { name: 'Skyr natural', kcal: 186, p: 33, c: 12, f: 0.6, scalable: true },
    { name: 'Whey', kcal: 114, p: 23, c: 2, f: 1.5, scalable: true },
    { name: 'Pizza', kcal: 750, p: 33, c: 93, f: 27 },
  ];
  const remaining = { kcal: 310, p: 38, c: 22, f: 6 };
  it('prefers protein-dense options when protein is missing', () => {
    const r = closeTheDay(remaining, cands);
    expect(['Skyr natural', 'Whey']).toContain(r[0].name);
    expect(r.findIndex((x) => x.name === 'Azeite')).not.toBe(0);
  });
  it('never exceeds remaining kcal by more than 50', () => {
    closeTheDay(remaining, cands).forEach((x) => expect(x.kcal).toBeLessThanOrEqual(360));
  });
  it('returns nothing when the day is already closed', () => {
    expect(closeTheDay({ kcal: 20, p: 0, c: 0, f: 0 }, cands)).toEqual([]);
  });
});

describe('weekly budget', () => {
  const days = weekDays('2026-12-07');
  it('weekStart is Monday', () => {
    expect(weekStart('2026-12-10')).toBe('2026-12-07');
    expect(weekStart('2026-12-13')).toBe('2026-12-07');
  });
  it('even split with no overrides', () => {
    const b = weeklyBudget(14000, days, {}, {}, '2026-12-07', 1500);
    days.forEach((d) => expect(b[d]).toBeCloseTo(2000));
  });
  it('a bigger Saturday lowers the other remaining days evenly', () => {
    const b = weeklyBudget(14000, days, {}, { '2026-12-12': 2500 }, '2026-12-07', 1500);
    expect(b['2026-12-12']).toBe(2500);
    expect(b['2026-12-07']).toBeCloseTo(11500 / 6);
  });
  it('past days use what was eaten and the rest is redistributed', () => {
    const b = weeklyBudget(14000, days, { '2026-12-07': 2600, '2026-12-08': 2000 }, {}, '2026-12-09', 1500);
    expect(b['2026-12-07']).toBe(2600);
    expect(b['2026-12-09']).toBeCloseTo((14000 - 4600) / 5);
  });
  it('never goes below the floor', () => {
    const b = weeklyBudget(7 * 1300, days, {}, { '2026-12-12': 3500 }, '2026-12-07', 1200);
    expect(b['2026-12-07']).toBe(1200);
  });
});

describe('curated candidates', () => {
  it('all resolve to foods and close a protein gap', () => {
    const c = curatedCandidates();
    expect(c.length).toBeGreaterThan(10);
    const r = closeTheDay({ kcal: 310, p: 38, c: 22, f: 6 }, c);
    expect(r[0].p).toBeGreaterThan(25);
  });
  it('scaledItems multiplies grams and macros', () => {
    const [first] = curatedCandidates();
    const items = scaledItems({ ...first, scale: 2, kcal: first.kcal * 2, p: first.p * 2, c: first.c * 2, f: first.f * 2 });
    expect(items[0].grams).toBe(first.items![0].grams! * 2);
  });
});
