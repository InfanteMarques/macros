import Dexie, { type Table } from 'dexie';
import type { Profile, Targets } from '../domain/coach';
import type { Food } from '../domain/foods';

export type Meal = 'pa' | 'almoco' | 'lanche' | 'jantar';
export const MEALS: Meal[] = ['pa', 'almoco', 'lanche', 'jantar'];
export const MEAL_LABEL: Record<Meal, string> = { pa: 'Pequeno-almoço', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar' };

export interface EntryItem {
  name: string;
  grams?: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  foodId?: string;
}

export interface Entry extends EntryItem {
  id: string;
  date: string;
  meal: Meal;
  favoriteId?: string;
  recipeId?: string;
  createdAt: number;
}

export interface Favorite { id: string; name: string; items: EntryItem[]; createdAt: number }
export interface Recipe { id: string; name: string; items: EntryItem[]; servings: number; createdAt: number }
export interface StoredProfile extends Profile {
  id: 'me';
  createdAt: number;
  /** TDEE accepted from the adaptive estimate; null = use formula */
  tdeeOverride?: number | null;
  tdeeUpdatedAt?: string;
  manualTargets?: Targets | null;
}
export interface WeightRow { date: string; kg: number }
export interface WaistRow { date: string; cm: number }
export interface StepsRow { date: string; steps: number }
export interface BudgetRow { weekStart: string; dayKcal: Record<string, number> }

class MacrosDB extends Dexie {
  profile!: Table<StoredProfile, string>;
  entries!: Table<Entry, string>;
  favorites!: Table<Favorite, string>;
  recipes!: Table<Recipe, string>;
  customFoods!: Table<Food, string>;
  weights!: Table<WeightRow, string>;
  waist!: Table<WaistRow, string>;
  steps!: Table<StepsRow, string>;
  budgets!: Table<BudgetRow, string>;

  constructor() {
    super('macros');
    this.version(1).stores({
      profile: 'id',
      entries: 'id, date, [date+meal], createdAt',
      favorites: 'id, createdAt',
      recipes: 'id, createdAt',
      customFoods: 'id, name',
      weights: 'date',
      waist: 'date',
      steps: 'date',
      budgets: 'weekStart',
    });
  }
}

export const db = new MacrosDB();
export const TABLES = ['profile', 'entries', 'favorites', 'recipes', 'customFoods', 'weights', 'waist', 'steps', 'budgets'] as const;
export type TableName = (typeof TABLES)[number];

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const pick = (i: EntryItem): EntryItem => {
  const o: EntryItem = { name: i.name, kcal: i.kcal, p: i.p, c: i.c, f: i.f };
  if (i.grams !== undefined) o.grams = i.grams;
  if (i.foodId) o.foodId = i.foodId;
  return o;
};

export async function addEntries(date: string, meal: Meal, items: EntryItem[], extra: Partial<Pick<Entry, 'favoriteId' | 'recipeId'>> = {}): Promise<void> {
  const now = Date.now();
  await db.entries.bulkAdd(items.map((i, k) => ({ ...pick(i), ...extra, id: uid(), date, meal, createdAt: now + k })));
}

export const entriesFor = (date: string) => db.entries.where('date').equals(date).sortBy('createdAt');
export const entriesBetween = (from: string, to: string) => db.entries.where('date').between(from, to, true, true).toArray();
export const deleteEntry = (id: string) => db.entries.delete(id);
export const updateEntry = (id: string, patch: Partial<Entry>) => db.entries.update(id, patch);

export async function copyMeal(fromDate: string, meal: Meal, toDate: string, toMeal: Meal): Promise<number> {
  const src = await db.entries.where('[date+meal]').equals([fromDate, meal]).sortBy('createdAt');
  await addEntries(toDate, toMeal, src);
  return src.length;
}

export async function copyDay(fromDate: string, toDate: string): Promise<number> {
  const src = await entriesFor(fromDate);
  const now = Date.now();
  await db.entries.bulkAdd(src.map((e, k) => ({ ...pick(e), id: uid(), date: toDate, meal: e.meal, createdAt: now + k })));
  return src.length;
}

export const setWeight = (date: string, kg: number) => db.weights.put({ date, kg });
export const setWaist = (date: string, cm: number) => db.waist.put({ date, cm });
export const setSteps = (date: string, steps: number) => db.steps.put({ date, steps });
