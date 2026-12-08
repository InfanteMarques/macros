export type Sex = 'm' | 'f';
export type Activity = 'sedentario' | 'leve' | 'moderado' | 'ativo';

export interface Profile {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  lossRatePct: number;
  stepsGoal?: number;
}

export interface Targets {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbG: number;
  floored: boolean;
  belowBmr: boolean;
}

export const KCAL_PER_KG = 7700;

export const ACTIVITY_LABEL: Record<Activity, { label: string; hint: string }> = {
  sedentario: { label: 'Sem treino', hint: 'Não faço exercício além dos passos' },
  leve: { label: '1–2 treinos/semana', hint: 'Treino leve ou ocasional' },
  moderado: { label: '3–4 treinos/semana', hint: 'Treino regular de força ou cardio' },
  ativo: { label: '5+ treinos/semana', hint: 'Treino intenso quase todos os dias' },
};

/** Mifflin-St Jeor resting metabolic rate. */
export function bmr(p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'm' ? 5 : -161);
}

/** Energy from walking: ~0.5 kcal per kg per 1000 steps. */
export function stepKcal(steps: number, weightKg: number): number {
  return steps * weightKg * 0.0005;
}

/** Multiplier on BMR for everything except steps (training + baseline). */
export function baseFactor(a: Activity): number {
  return { sedentario: 1.2, leve: 1.3, moderado: 1.4, ativo: 1.5 }[a];
}

export function bmi(p: Pick<Profile, 'heightCm' | 'weightKg'>): number {
  const h = p.heightCm / 100;
  return p.weightKg / (h * h);
}

/** Weight used for protein/fat: capped at BMI 27 when BMI > 30. */
export function referenceWeight(p: Pick<Profile, 'heightCm' | 'weightKg'>): number {
  if (bmi(p) <= 30) return p.weightKg;
  const h = p.heightCm / 100;
  return 27 * h * h;
}

export function floorKcal(sex: Sex): number {
  return sex === 'm' ? 1500 : 1200;
}

export function estimatedTdee(p: Profile, avgSteps: number): number {
  return bmr(p) * baseFactor(p.activity) + stepKcal(avgSteps, p.weightKg);
}

export function dailyDeficit(p: Pick<Profile, 'weightKg' | 'lossRatePct'>): number {
  return (p.weightKg * (p.lossRatePct / 100) * KCAL_PER_KG) / 7;
}

export function targets(p: Profile, tdee: number): Targets {
  let kcal = Math.round(tdee - dailyDeficit(p));
  const floor = floorKcal(p.sex);
  const floored = kcal < floor;
  if (floored) kcal = floor;
  const ref = referenceWeight(p);
  const proteinG = Math.round(2.0 * ref);
  let fatG = Math.round(Math.max(0.7 * ref, (0.25 * kcal) / 9));
  let carbG = Math.round((kcal - proteinG * 4 - fatG * 9) / 4);
  if (carbG < 0) {
    fatG = Math.round(0.7 * ref);
    carbG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  }
  return { kcal, proteinG, fatG, carbG, floored, belowBmr: kcal < bmr(p) };
}

export interface WeighIn { date: string; kg: number }

function isoToUtc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function utcToIso(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

/** Daily EMA (alpha 0.1) over linearly interpolated weigh-ins. */
export function trendWeights(ws: WeighIn[], alpha = 0.1): WeighIn[] {
  if (ws.length === 0) return [];
  const sorted = [...ws].sort((a, b) => a.date.localeCompare(b.date));
  const out: WeighIn[] = [];
  let ema = sorted[0].kg;
  const DAY = 86400000;
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    if (i === 0) { out.push({ date: cur.date, kg: ema }); continue; }
    const prev = sorted[i - 1];
    const t0 = isoToUtc(prev.date), t1 = isoToUtc(cur.date);
    const n = Math.round((t1 - t0) / DAY);
    for (let k = 1; k <= n; k++) {
      const raw = prev.kg + ((cur.kg - prev.kg) * k) / n;
      ema = ema + alpha * (raw - ema);
      out.push({ date: utcToIso(t0 + k * DAY), kg: ema });
    }
  }
  return out;
}

export interface AdaptiveDay { date: string; kcal: number | null; trendKg: number }

/**
 * Real TDEE from intake vs trend change. Eligible only with >= 14 days,
 * >= 4 weigh-ins/week on average and food logged on >= 80% of days.
 */
export function adaptiveTdee(days: AdaptiveDay[], weighIns: number): number | null {
  if (days.length < 14) return null;
  const weeks = days.length / 7;
  if (weighIns / weeks < 4) return null;
  const logged = days.filter((d) => d.kcal !== null) as { kcal: number }[];
  if (logged.length / days.length < 0.8) return null;
  const avgKcal = logged.reduce((s, d) => s + d.kcal, 0) / logged.length;
  const span = days.length - 1;
  const delta = days[days.length - 1].trendKg - days[0].trendKg;
  return avgKcal - (delta * KCAL_PER_KG) / span;
}

export function stepsRecommendation(avg7: number): number {
  return Math.min(10000, Math.round((avg7 + 1000) / 500) * 500);
}

/** Adapt a base target to a day's kcal (weekly budget): the difference goes to carbs. */
export function dayTargets(base: Targets, dayKcal: number): Targets {
  const kcal = Math.round(dayKcal);
  return { ...base, kcal, carbG: Math.max(0, Math.round(base.carbG + (kcal - base.kcal) / 4)) };
}

/** Trend value on a date; null before the first weigh-in or > maxGap days after the last. */
export function trendAt(trend: WeighIn[], date: string, maxGapDays = 3): number | null {
  let v: WeighIn | null = null;
  for (const p of trend) { if (p.date <= date) v = p; else break; }
  if (!v) return null;
  const gap = (isoToUtc(date) - isoToUtc(v.date)) / 86400000;
  return gap > maxGapDays ? null : v.kg;
}

/** Coach adjustments need a week of new data before another one. */
export function canApplyAdjust(lastUpdated: string | undefined, today: string): boolean {
  if (!lastUpdated) return true;
  return (isoToUtc(today) - isoToUtc(lastUpdated)) / 86400000 >= 7;
}
