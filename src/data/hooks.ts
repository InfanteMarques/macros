import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Entry, type StoredProfile } from './db';
import { computePlan, type Plan } from '../domain/plan';
import { addDays, todayISO } from '../lib/format';
import { weekStart, weekDays } from '../domain/suggest';
import { sumMacros } from '../domain/parser';
import type { Macros } from '../domain/foods';

export function useProfile(): StoredProfile | null | 'loading' {
  const p = useLiveQuery(async () => (await db.profile.get('me')) ?? null, [], 'loading' as const);
  return p;
}

export function kcalByDate(entries: Entry[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of entries) out[e.date] = (out[e.date] ?? 0) + e.kcal;
  return out;
}

export interface DayData {
  plan: Plan;
  entries: Entry[];
  totals: Macros;
  steps: number | null;
}

export function useDay(profile: StoredProfile | null | 'loading', date: string): DayData | null {
  return useLiveQuery(async () => {
    if (!profile || profile === 'loading') return null;
    const today = todayISO();
    const days = weekDays(weekStart(date));
    const [weekEntries, stepsRows, budgetRow, todaySteps] = await Promise.all([
      db.entries.where('date').between(days[0], days[6], true, true).toArray(),
      db.steps.where('date').between(addDays(date, -7), addDays(date, -1), true, true).toArray(),
      db.budgets.get(days[0]),
      db.steps.get(date),
    ]);
    const plan = computePlan({
      profile, steps: stepsRows.map((s) => s.steps), weekKcal: kcalByDate(weekEntries),
      overrides: budgetRow?.dayKcal ?? {}, date, today,
    });
    const entries = weekEntries.filter((e) => e.date === date).sort((a, b) => a.createdAt - b.createdAt);
    return { plan, entries, totals: sumMacros(entries), steps: todaySteps?.steps ?? null };
  }, [profile, date], null);
}
