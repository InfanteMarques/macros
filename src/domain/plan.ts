import { estimatedTdee, floorKcal, targets, dayTargets, type Profile, type Targets } from './coach';
import { weekStart, weekDays, weeklyBudget } from './suggest';

export const DEFAULT_STEPS = 7000;

export interface PlanInput {
  profile: Profile & { tdeeOverride?: number | null };
  /** daily step counts from the last 7 days */
  steps: number[];
  /** kcal logged per day in the date's week (only days with entries) */
  weekKcal: Record<string, number>;
  overrides: Record<string, number>;
  date: string;
  today: string;
}

export interface Plan {
  tdee: number;
  tdeeSource: 'formula' | 'adaptive';
  avgSteps: number;
  base: Targets;
  day: Targets;
  budget: Record<string, number>;
  days: string[];
}

export function computePlan(i: PlanInput): Plan {
  const avgSteps = i.steps.length ? Math.round(i.steps.reduce((a, b) => a + b, 0) / i.steps.length) : i.profile.stepsGoal ?? DEFAULT_STEPS;
  const adaptive = typeof i.profile.tdeeOverride === 'number' && i.profile.tdeeOverride > 0;
  const tdee = adaptive ? (i.profile.tdeeOverride as number) : estimatedTdee(i.profile, avgSteps);
  const base = targets(i.profile, tdee);
  const days = weekDays(weekStart(i.date));
  const asOf = i.date < i.today ? i.date : i.today;
  const budget = weeklyBudget(base.kcal * 7, days, i.weekKcal, i.overrides, asOf, floorKcal(i.profile.sex));
  return { tdee, tdeeSource: adaptive ? 'adaptive' : 'formula', avgSteps, base, day: dayTargets(base, budget[i.date] ?? base.kcal), budget, days };
}
