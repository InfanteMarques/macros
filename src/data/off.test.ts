import { describe, it, expect } from 'vitest';
import { mapOffProduct } from './off';

describe('mapOffProduct', () => {
  it('maps per-100g nutriments into a Food', () => {
    const f = mapOffProduct({
      code: '5601234567890', product_name: 'Skyr Natural', brands: 'Marca',
      serving_quantity: 150,
      nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 },
    })!;
    expect(f.name).toBe('Skyr Natural (Marca)');
    expect(f.per100).toEqual({ kcal: 63, p: 11, c: 4, f: 0.2 });
    expect(f.defaultG).toBe(150);
    expect(f.source).toBe('off');
    expect(f.id).toBe('off-5601234567890');
  });
  it('derives kcal from kJ when kcal is missing', () => {
    const f = mapOffProduct({ code: '1', product_name: 'X', nutriments: { energy_100g: 418.4, proteins_100g: 1, carbohydrates_100g: 1, fat_100g: 1 } })!;
    expect(f.per100.kcal).toBeCloseTo(100);
  });
  it('returns null without energy or name', () => {
    expect(mapOffProduct({ code: '1', product_name: 'X', nutriments: {} })).toBeNull();
    expect(mapOffProduct({ code: '1', nutriments: { 'energy-kcal_100g': 10 } })).toBeNull();
  });
});
