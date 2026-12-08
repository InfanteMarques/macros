import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, addEntries, copyMeal, copyDay, entriesFor, setWeight, setSteps } from './db';
import { exportBackup, importBackup } from './backup';

const item = (name: string, kcal: number) => ({ name, kcal, p: 10, c: 10, f: 5, grams: 100 });

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('entries', () => {
  it('copyMeal duplicates entries into another day with new ids', async () => {
    await addEntries('2026-12-07', 'almoco', [item('Frango', 300), item('Arroz', 200)]);
    await copyMeal('2026-12-07', 'almoco', '2026-12-08', 'almoco');
    const src = await entriesFor('2026-12-07');
    const dst = await entriesFor('2026-12-08');
    expect(dst).toHaveLength(2);
    expect(dst.map((e) => e.name).sort()).toEqual(['Arroz', 'Frango']);
    expect(dst.every((e) => !src.some((s) => s.id === e.id))).toBe(true);
  });
  it('copyDay copies every meal keeping meal slots', async () => {
    await addEntries('2026-12-07', 'pa', [item('Aveia', 300)]);
    await addEntries('2026-12-07', 'jantar', [item('Salmão', 400)]);
    await copyDay('2026-12-07', '2026-12-08');
    const dst = await entriesFor('2026-12-08');
    expect(dst.map((e) => e.meal).sort()).toEqual(['jantar', 'pa']);
  });
  it('setWeight upserts by date', async () => {
    await setWeight('2026-12-08', 82);
    await setWeight('2026-12-08', 81.6);
    expect(await db.weights.toArray()).toEqual([{ date: '2026-12-08', kg: 81.6 }]);
  });
  it('setSteps upserts by date', async () => {
    await setSteps('2026-12-08', 8000);
    expect((await db.steps.get('2026-12-08'))?.steps).toBe(8000);
  });
});

describe('backup', () => {
  it('export then import round-trips', async () => {
    await db.profile.put({ id: 'me', sex: 'm', age: 30, heightCm: 180, weightKg: 80, activity: 'leve', lossRatePct: 0.6, createdAt: 1 });
    await addEntries('2026-12-07', 'pa', [item('Aveia', 300)]);
    await setWeight('2026-12-07', 82);
    const json = await exportBackup();
    await db.entries.clear();
    await db.weights.clear();
    const r = await importBackup(json);
    expect(r.ok).toBe(true);
    expect(await db.entries.count()).toBe(1);
    expect(await db.weights.count()).toBe(1);
  });
  it('rejects malformed json and leaves data untouched', async () => {
    await addEntries('2026-12-07', 'pa', [item('Aveia', 300)]);
    const r = await importBackup('{bad');
    expect(r.ok).toBe(false);
    expect(await db.entries.count()).toBe(1);
  });
  it('rejects wrong version or shape', async () => {
    await addEntries('2026-12-07', 'pa', [item('Aveia', 300)]);
    expect((await importBackup(JSON.stringify({ version: 99, tables: {} }))).ok).toBe(false);
    expect((await importBackup(JSON.stringify({ version: 1, app: 'macros', tables: { entries: 'x' } }))).ok).toBe(false);
    expect(await db.entries.count()).toBe(1);
  });
});
