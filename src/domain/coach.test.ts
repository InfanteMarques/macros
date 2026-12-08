import { describe, it, expect } from 'vitest';
import { bmr, stepKcal, referenceWeight, targets, estimatedTdee, trendWeights, adaptiveTdee, stepsRecommendation, floorKcal, type Profile } from './coach';

const male: Profile = { sex: 'm', age: 30, heightCm: 180, weightKg: 86.5, activity: 'leve', lossRatePct: 0.6 };
const female: Profile = { sex: 'f', age: 25, heightCm: 165, weightKg: 60, activity: 'leve', lossRatePct: 0.6 };

describe('bmr (Mifflin-St Jeor)', () => {
  it('male', () => expect(bmr(male)).toBeCloseTo(1845, 2));
  it('female', () => expect(bmr(female)).toBeCloseTo(1345.25, 2));
});

describe('steps', () => {
  it('stepKcal scales with steps and weight', () => expect(stepKcal(10000, 80)).toBe(400));
  it('recommendation adds 1000 rounded to 500, capped 10k', () => {
    expect(stepsRecommendation(5200)).toBe(6000);
    expect(stepsRecommendation(9800)).toBe(10000);
  });
});

describe('referenceWeight', () => {
  it('uses actual weight when BMI <= 30', () => expect(referenceWeight(male)).toBe(86.5));
  it('uses weight at BMI 27 when BMI > 30', () => {
    expect(referenceWeight({ ...male, weightKg: 113.4 })).toBeCloseTo(87.48, 2);
  });
});

describe('targets', () => {
  it('deficit follows loss rate and protein is 2 g/kg', () => {
    const tdee = 2700;
    const t = targets(male, tdee);
    expect(t.kcal).toBe(Math.round(2700 - (86.5 * 0.006 * 7700) / 7));
    expect(t.proteinG).toBe(173);
    expect(t.fatG).toBeGreaterThanOrEqual(Math.round(0.7 * 86.5));
    expect(Math.abs(t.proteinG * 4 + t.carbG * 4 + t.fatG * 9 - t.kcal)).toBeLessThan(10);
    expect(t.floored).toBe(false);
  });
  it('high BMI protein uses reference weight', () => {
    const t = targets({ ...male, weightKg: 113.4 }, 3200);
    expect(t.proteinG).toBe(175);
  });
  it('applies the female floor of 1200 kcal', () => {
    const small: Profile = { sex: 'f', age: 25, heightCm: 155, weightKg: 48, activity: 'sedentario', lossRatePct: 0.6 };
    const t = targets(small, estimatedTdee(small, 3000));
    expect(t.kcal).toBe(1200);
    expect(t.floored).toBe(true);
  });
  it('floor values', () => { expect(floorKcal('m')).toBe(1500); expect(floorKcal('f')).toBe(1200); });
});

describe('trendWeights', () => {
  it('constant weights give constant trend', () => {
    const t = trendWeights([{ date: '2026-12-01', kg: 80 }, { date: '2026-12-05', kg: 80 }]);
    expect(t).toHaveLength(5);
    t.forEach((p) => expect(p.kg).toBeCloseTo(80));
  });
  it('a single spike moves trend only 10%', () => {
    const t = trendWeights([{ date: '2026-12-01', kg: 80 }, { date: '2026-12-02', kg: 82 }]);
    expect(t[1].kg).toBeCloseTo(80.2);
  });
  it('empty input', () => expect(trendWeights([])).toEqual([]));
});

describe('adaptiveTdee', () => {
  const mk = (n: number, kcal: (i: number) => number | null) =>
    Array.from({ length: n }, (_, i) => ({ date: `d${i}`, kcal: kcal(i), trendKg: 85 - 0.065 * i }));
  it('null with fewer than 14 days', () => expect(adaptiveTdee(mk(10, () => 2000), 10)).toBeNull());
  it('null with too few weigh-ins', () => expect(adaptiveTdee(mk(21, () => 2000), 5)).toBeNull());
  it('estimates intake minus energy from weight change', () => {
    expect(adaptiveTdee(mk(21, () => 2000), 15)!).toBeCloseTo(2500.5, 0);
  });
  it('excludes unlogged days instead of counting them as 0', () => {
    expect(adaptiveTdee(mk(21, (i) => (i % 10 === 3 ? null : 2000)), 15)!).toBeCloseTo(2500.5, 0);
  });
  it('null when under 80% of days are logged', () => {
    expect(adaptiveTdee(mk(21, (i) => (i % 3 === 0 ? null : 2000)), 15)).toBeNull();
  });
});

import { dayTargets } from './coach';
describe('dayTargets', () => {
  const base = { kcal: 2000, proteinG: 170, fatG: 60, carbG: 195, floored: false, belowBmr: false };
  it('extra kcal go to carbs, protein and fat fixed', () => {
    const t = dayTargets(base, 2400);
    expect(t).toMatchObject({ kcal: 2400, proteinG: 170, fatG: 60, carbG: 295 });
  });
  it('fewer kcal take from carbs, never below 0', () => {
    expect(dayTargets(base, 1000).carbG).toBe(0);
  });
});
