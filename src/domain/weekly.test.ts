import { describe, it, expect } from 'vitest';
import { weeklyVerdict, type WeekInput } from './weekly';

const base: WeekInput = { avgKcal: 2050, kcalTarget: 2100, avgProtein: 175, proteinTarget: 175, daysLogged: 7, trendDeltaKg: -0.55, weightKg: 85, waistDeltaCm: null, stalledWeeks: 0 };

describe('weeklyVerdict', () => {
  it('asks for more logging under 4 days', () => {
    const v = weeklyVerdict({ ...base, daysLogged: 3 });
    expect(v.adjustKcal).toBe(0);
    expect(v.tone).toBe('info');
  });
  it('on pace', () => {
    const v = weeklyVerdict(base);
    expect(v.tone).toBe('good');
    expect(v.adjustKcal).toBe(0);
  });
  it('too fast (>1%/week) adds 150 kcal', () => {
    expect(weeklyVerdict({ ...base, trendDeltaKg: -1.1 }).adjustKcal).toBe(150);
  });
  it('stalled 3 weeks with adherence removes 150 kcal', () => {
    expect(weeklyVerdict({ ...base, trendDeltaKg: -0.02, stalledWeeks: 3 }).adjustKcal).toBe(-150);
  });
  it('stalled without adherence does not cut', () => {
    expect(weeklyVerdict({ ...base, avgKcal: 2600, trendDeltaKg: 0, stalledWeeks: 3 }).adjustKcal).toBe(0);
  });
  it('waist down while weight flat says water, keep going', () => {
    const v = weeklyVerdict({ ...base, trendDeltaKg: -0.03, waistDeltaCm: -0.8 });
    expect(v.adjustKcal).toBe(0);
    expect(v.text).toMatch(/água/);
  });
  it('flags low protein', () => {
    expect(weeklyVerdict({ ...base, avgProtein: 120 }).text).toMatch(/proteína/);
  });
});
