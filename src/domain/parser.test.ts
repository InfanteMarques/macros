import { describe, it, expect } from 'vitest';
import { parseLine, searchFoods, normalize, macrosOf } from './parser';
import { FOODS } from './foods';

const byName = (s: string) => FOODS.find((f) => f.name.toLowerCase().includes(s))!;

describe('normalize', () => {
  it('lowercases, strips accents and plural', () => expect(normalize('Brócolos Cozidos')).toBe('brocolo cozido'));
});

describe('searchFoods', () => {
  it('prefix finds frango', () => expect(searchFoods('frang')[0].name).toMatch(/frango/i));
  it('typo tolerant', () => expect(searchFoods('salmao')[0].name).toMatch(/Salmão/));
  it('accentless query finds pão', () => expect(searchFoods('pao')[0].name).toMatch(/Pão/));
});

describe('parseLine', () => {
  it('parses the classic sentence', () => {
    const r = parseLine('200g frango, 150g arroz, 1 c. sopa azeite');
    expect(r).toHaveLength(3);
    expect(r[0].food?.name).toMatch(/frango/i);
    expect(r[0].grams).toBe(200);
    expect(r[1].food?.name).toMatch(/Arroz/);
    expect(r[1].grams).toBe(150);
    expect(r[2].food?.name).toMatch(/Azeite/);
    expect(r[2].grams).toBe(13);
  });
  it('counts units: 2 ovos', () => {
    const [it0] = parseLine('2 ovos');
    expect(it0.food?.name).toMatch(/Ovo/);
    expect(it0.grams).toBe(2 * it0.food!.units!.un);
  });
  it('decimal comma with spoon unit', () => {
    const [it0] = parseLine('1,5 c. sopa manteiga de amendoim');
    expect(it0.food?.name).toMatch(/Manteiga de amendoim/);
    expect(it0.grams).toBeCloseTo(1.5 * it0.food!.units!['c. sopa']);
  });
  it('no quantity uses default portion', () => {
    const [it0] = parseLine('brócolos');
    expect(it0.food?.name).toMatch(/Brócolos/);
    expect(it0.grams).toBe(it0.food!.defaultG);
  });
  it('unknown food stays unmatched and keeps the others', () => {
    const r = parseLine('200g xpto, 100g arroz');
    expect(r[0].food).toBeNull();
    expect(r[0].grams).toBe(200);
    expect(r[1].food?.name).toMatch(/Arroz/);
  });
  it('ml counts as grams', () => {
    const [it0] = parseLine('150 ml leite');
    expect(it0.food?.name).toMatch(/Leite/);
    expect(it0.grams).toBe(150);
  });
  it('splits on " e " and words like meia', () => {
    const r = parseLine('meia banana e 30g aveia');
    expect(r).toHaveLength(2);
    expect(r[0].grams).toBe(0.5 * r[0].food!.units!.un);
    expect(r[1].food?.name).toMatch(/Aveia/);
  });
  it('quantity after the name', () => {
    const [it0] = parseLine('salmão 200g');
    expect(it0.food?.name).toMatch(/Salmão/);
    expect(it0.grams).toBe(200);
  });
  it('kg', () => expect(parseLine('0,2 kg frango')[0].grams).toBe(200));
  it('empty input', () => expect(parseLine('  ,  ')).toEqual([]));
});

describe('macrosOf', () => {
  it('scales per 100 g', () => {
    const f = byName('azeite');
    expect(macrosOf(f, 200).kcal).toBeCloseTo(f.per100.kcal * 2);
  });
});

describe('food data sanity', () => {
  it('has at least 250 foods with unique ids', () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(250);
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
  });
  it('macros are energy-consistent (Atwater within 25% or 25 kcal)', () => {
    const bad = FOODS.filter((f) => {
      const { kcal, p, c, f: fat } = f.per100;
      const est = 4 * p + 4 * c + 9 * fat;
      return Math.abs(est - kcal) > Math.max(25, 0.25 * kcal) && !f.alcohol;
    }).map((f) => f.name);
    expect(bad).toEqual([]);
  });
});

describe('parentheses', () => {
  it('treats text inside parentheses as its own item', () => {
    const r = parseLine('300 gramas batata cozida + 150 gramas frango grelhado (10 gramas de azeite) + brócolos e cenoura');
    expect(r.map((x) => x.food?.name)).toEqual(['Batata cozida', 'Peito de frango grelhado', 'Azeite', 'Brócolos cozidos', 'Cenoura']);
    expect(r[2].grams).toBe(10);
  });
});
