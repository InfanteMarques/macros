import { describe, it, expect } from 'vitest';
import { computePlan } from './plan';
import { estimatedTdee, targets, type Profile } from './coach';

const p: Profile = { sex: 'm', age: 30, heightCm: 180, weightKg: 86.5, activity: 'leve', lossRatePct: 0.6 };

describe('computePlan', () => {
  it('uses step goal fallback (7000) when no steps logged', () => {
    const r = computePlan({ profile: p, steps: [], weekKcal: {}, overrides: {}, date: '2026-12-08', today: '2026-12-08' });
    expect(r.avgSteps).toBe(7000);
    expect(r.base).toEqual(targets(p, estimatedTdee(p, 7000)));
    expect(r.day.kcal).toBe(r.base.kcal);
    expect(r.tdeeSource).toBe('formula');
  });
  it('uses average of logged steps', () => {
    const r = computePlan({ profile: p, steps: [4000, 6000], weekKcal: {}, overrides: {}, date: '2026-12-08', today: '2026-12-08' });
    expect(r.avgSteps).toBe(5000);
  });
  it('accepted adaptive TDEE overrides the formula', () => {
    const r = computePlan({ profile: { ...p, tdeeOverride: 2600 } as Profile & { tdeeOverride: number }, steps: [], weekKcal: {}, overrides: {}, date: '2026-12-08', today: '2026-12-08' });
    expect(r.tdee).toBe(2600);
    expect(r.tdeeSource).toBe('adaptive');
  });
  it('over-eating Monday lowers the rest of the week', () => {
    const r0 = computePlan({ profile: p, steps: [], weekKcal: {}, overrides: {}, date: '2026-12-08', today: '2026-12-08' });
    const r = computePlan({ profile: p, steps: [], weekKcal: { '2026-12-07': r0.base.kcal + 600 }, overrides: {}, date: '2026-12-08', today: '2026-12-08' });
    expect(r.day.kcal).toBe(Math.round(r0.base.kcal - 100));
  });
  it('a past date is judged as of that day, not today', () => {
    const r = computePlan({ profile: p, steps: [], weekKcal: { '2026-12-07': 9999 }, overrides: {}, date: '2026-12-07', today: '2026-12-09' });
    expect(r.day.kcal).toBe(r.base.kcal);
  });
});
