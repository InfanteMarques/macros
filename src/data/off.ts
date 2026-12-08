import type { Food } from '../domain/foods';

export interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_pt?: string;
  brands?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : (v as number);
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

export function mapOffProduct(p: OffProduct): Food | null {
  const name = (p.product_name_pt || p.product_name || '').trim();
  const n = p.nutriments ?? {};
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === null) { const kj = num(n['energy_100g']); kcal = kj === null ? null : kj / 4.184; }
  if (!name || kcal === null) return null;
  const brand = p.brands?.split(',')[0]?.trim();
  const serving = num(p.serving_quantity);
  return {
    id: `off-${p.code ?? name}`,
    name: brand ? `${name} (${brand})` : name,
    aliases: [],
    per100: { kcal: Math.round(kcal * 10) / 10, p: num(n.proteins_100g) ?? 0, c: num(n.carbohydrates_100g) ?? 0, f: num(n.fat_100g) ?? 0 },
    defaultG: serving && serving > 0 ? serving : 100,
    source: 'off',
  };
}

const FIELDS = 'code,product_name,product_name_pt,brands,serving_quantity,nutriments';

export async function offByBarcode(code: string, signal?: AbortSignal): Promise<Food | null | 'notfound'> {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, { signal });
  if (r.status === 404) return 'notfound';
  if (!r.ok) throw new Error(`OFF ${r.status}`);
  const j = await r.json();
  if (j.status !== 1 || !j.product) return 'notfound';
  return mapOffProduct({ ...j.product, code });
}

export async function offSearch(q: string, signal?: AbortSignal): Promise<Food[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=${FIELDS}&countries_tags_en=portugal`;
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`OFF ${r.status}`);
  const j = await r.json();
  return ((j.products ?? []) as OffProduct[]).map(mapOffProduct).filter((f): f is Food => f !== null);
}
