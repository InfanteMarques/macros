import type { Entry, EntryItem, Meal } from '../data/db';
import type { Macros } from './foods';
import { FOODS } from './foods';
import { macrosOf } from './parser';
import { addDays, daysBetween } from '../lib/format';

export function mealForHour(h: number): Meal {
  if (h < 11) return 'pa';
  if (h < 15) return 'almoco';
  if (h < 19) return 'lanche';
  return 'jantar';
}

export interface Habit extends Macros {
  key: string;
  name: string;
  items: EntryItem[];
  count: number;
  score: number;
}

const strip = (e: Entry): EntryItem => {
  const o: EntryItem = { name: e.name, kcal: e.kcal, p: e.p, c: e.c, f: e.f };
  if (e.grams !== undefined) o.grams = e.grams;
  if (e.foodId) o.foodId = e.foodId;
  return o;
};

/** What the user usually eats at this meal, last 28 days, frequency x recency. */
export function habitual(entries: Entry[], meal: Meal, today: string, favNames: Record<string, string> = {}, limit = 6): Habit[] {
  const groups = new Map<string, Habit & { seen: Set<string> }>();
  const instances = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.meal !== meal || e.date >= today) continue;
    const ago = daysBetween(e.date, today);
    if (ago > 28) continue;
    const key = e.favoriteId ? `fav:${e.favoriteId}` : `item:${e.name.toLowerCase()}`;
    const instKey = `${key}|${e.date}`;
    if (!instances.has(instKey)) instances.set(instKey, []);
    instances.get(instKey)!.push(e);
  }
  for (const [instKey, list] of instances) {
    const [key, date] = instKey.split('|');
    const ago = daysBetween(date, today);
    const w = 1 + (28 - ago) / 28;
    let g = groups.get(key);
    if (!g) {
      const items = list.map(strip);
      const tot = items.reduce((a, b) => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f }), { kcal: 0, p: 0, c: 0, f: 0 });
      const favId = list[0].favoriteId;
      g = { key, name: favId ? favNames[favId] ?? list.map((x) => x.name).join(' + ') : list[0].name, items, ...tot, count: 0, score: 0, seen: new Set() };
      groups.set(key, g);
    }
    if (!g.seen.has(date)) { g.seen.add(date); g.count++; g.score += w; }
  }
  return [...groups.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ seen: _seen, ...h }) => h);
}

export interface Candidate extends Macros {
  name: string;
  items?: EntryItem[];
  tag?: string;
  /** curated foods can be portioned 0.5x–2x; favourites keep their portion */
  scalable?: boolean;
}

function fit(rem: Macros, c: Macros): number {
  return (
    Math.abs(rem.kcal - c.kcal) / Math.max(rem.kcal, 1) +
    (2 * Math.abs(rem.p - c.p)) / Math.max(rem.p, 1) +
    Math.abs(rem.c - c.c) / Math.max(rem.c, 10) +
    Math.abs(rem.f - c.f) / Math.max(rem.f, 5)
  );
}

/** Best options to close the day's remaining macros, scaling portions 0.5x–2x. */
export function closeTheDay(remaining: Macros, candidates: Candidate[], n = 3): (Candidate & { scale: number })[] {
  if (remaining.kcal <= 50) return [];
  const best = candidates.map((c) => {
    let top: { s: number; scale: number } | null = null;
    for (const scale of [0.5, 1, 1.5, 2]) {
      if (!c.scalable && scale !== 1) continue;
      const kcal = c.kcal * scale;
      if (kcal > remaining.kcal + 50) continue;
      const s = fit(remaining, { kcal, p: c.p * scale, c: c.c * scale, f: c.f * scale });
      if (!top || s < top.s) top = { s, scale };
    }
    return top ? { cand: c, ...top } : null;
  }).filter((x): x is { cand: Candidate; s: number; scale: number } => x !== null);
  return best
    .sort((a, b) => a.s - b.s)
    .slice(0, n)
    .map(({ cand, scale }) => ({
      ...cand,
      scale,
      kcal: cand.kcal * scale, p: cand.p * scale, c: cand.c * scale, f: cand.f * scale,
    }));
}

// Curated high-protein options with sensible portions [food id, grams][]
const CURATED: [string, [string, number][]][] = [
  ['Skyr natural + mirtilos', [['skyr-natural', 300], ['mirtilos', 80]]],
  ['Batido whey + leite magro', [['whey-protein', 30], ['leite-magro', 250]]],
  ['Atum ao natural + 2 tostas', [['atum-ao-natural-lata', 80], ['tostas', 16]]],
  ['Iogurte grego 0% + mel', [['iogurte-grego-0', 170], ['mel', 7]]],
  ['Queijo cottage + tomate cherry', [['queijo-cottage', 200], ['tomate-cherry', 80]]],
  ['Peito de frango grelhado', [['peito-de-frango-grelhado', 150]]],
  ['3 claras + 1 ovo mexidos', [['clara-de-ovo', 99], ['ovo-cozido', 55]]],
  ['Iogurte proteico', [['iogurte-proteico', 160]]],
  ['Fiambre de peru + pão integral', [['fiambre-de-peru', 60], ['pao-integral', 50]]],
  ['Queijo fresco magro + tostas', [['queijo-fresco-magro', 100], ['tostas', 16]]],
  ['Banana + manteiga de amendoim', [['banana', 120], ['manteiga-de-amendoim', 16]]],
  ['Maçã', [['maca', 150]]],
  ['Pescada cozida + legumes', [['pescada-cozida', 150], ['brocolos-cozidos', 150]]],
  ['Tremoços', [['tremocos', 100]]],
  ['Gelado proteico', [['gelado-proteico', 100]]],
  ['Edamame', [['edamame', 100]]],
];

export function curatedCandidates(): Candidate[] {
  const byId = new Map(FOODS.map((f) => [f.id, f]));
  return CURATED.map(([name, parts]) => {
    const items: EntryItem[] = parts.map(([id, g]) => {
      const food = byId.get(id);
      if (!food) throw new Error(`curated food missing: ${id}`);
      return { name: food.name, grams: g, foodId: food.id, ...macrosOf(food, g) };
    });
    const tot = items.reduce((a, b) => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f }), { kcal: 0, p: 0, c: 0, f: 0 });
    return { name, ...tot, items, scalable: true, tag: 'sugestão' };
  });
}

/** Multiply every item of a candidate by its chosen scale. */
export function scaledItems(c: Candidate & { scale: number }): EntryItem[] {
  const base = c.items ?? [{ name: c.name, kcal: c.kcal / c.scale, p: c.p / c.scale, c: c.c / c.scale, f: c.f / c.scale }];
  return base.map((i) => ({ ...i, grams: i.grams !== undefined ? i.grams * c.scale : undefined, kcal: i.kcal * c.scale, p: i.p * c.scale, c: i.c * c.scale, f: i.f * c.scale }));
}

export function weekStart(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay(); // 0 sunday
  return addDays(iso, -((dow + 6) % 7));
}

export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * Daily kcal targets for a week. Past days count what was logged (or the even share
 * if nothing or under half of it was logged — likely incomplete); override days are fixed; the rest share what remains, never below the floor.
 */
export function weeklyBudget(
  weekTarget: number, days: string[], logged: Record<string, number>, overrides: Record<string, number>, today: string, floor: number,
): Record<string, number> {
  const even = weekTarget / days.length;
  const out: Record<string, number> = {};
  let remaining = weekTarget;
  const open: string[] = [];
  for (const d of days) {
    if (d < today) { const l = logged[d]; out[d] = l !== undefined && l >= even * 0.5 ? l : even; remaining -= out[d]; }
    else if (overrides[d] !== undefined) { out[d] = overrides[d]; remaining -= overrides[d]; }
    else open.push(d);
  }
  const share = open.length ? remaining / open.length : 0;
  for (const d of open) out[d] = Math.max(floor, share);
  return out;
}
