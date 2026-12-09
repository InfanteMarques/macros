import { FOODS, type Food, type Macros } from './foods';

export interface ParsedItem {
  raw: string;
  food: Food | null;
  grams: number;
  qtyLabel: string;
}

function singular(w: string): string {
  if (w.length > 3 && w.endsWith('es') && /[rzl]es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s')) return w.slice(0, -1);
  return w;
}

export function normalize(s: string): string {
  return s
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%\s-]/g, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/).filter(Boolean).map(singular).join(' ');
}

const STOP = new Set(['de', 'do', 'da', 'com', 'ao', 'a', 'o', 'em', 'no', 'na']);
const tokens = (s: string) => s.split(' ').filter((t) => t && !STOP.has(t));

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]; dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

interface Indexed { food: Food; keys: string[]; order: number }
let indexCache: { src: Food[]; idx: Indexed[] } | null = null;
function buildIndex(foods: Food[]): Indexed[] {
  if (indexCache && indexCache.src === foods) return indexCache.idx;
  const idx = foods.map((food, order) => ({ food, order, keys: [food.name, ...food.aliases].map(normalize) }));
  indexCache = { src: foods, idx };
  return idx;
}

function scoreKey(q: string, key: string): number {
  if (!q) return 0;
  if (key === q) return 100;
  if (key.startsWith(q)) return 85 - Math.min(10, key.length - q.length) * 0.5;
  const qt = tokens(q), kt = tokens(key);
  if (qt.length && qt.every((t) => kt.some((k) => k.startsWith(t)))) return 70 - Math.min(15, kt.length - qt.length) * 2;
  if (kt.length && kt.every((t) => qt.includes(t))) return 50 + Math.min(15, key.length);
  if (q.length >= 4 && lev(q, key) <= (q.length >= 6 ? 2 : 1)) return 55 - lev(q, key) * 5;
  if (qt.length && qt.every((t) => t.length >= 4 && kt.some((k) => lev(t, k) <= 1))) return 45;
  return 0;
}

export function scoreFood(query: string, food: Food, foods: Food[] = FOODS): number {
  const it = buildIndex(foods).find((i) => i.food === food);
  if (!it) return 0;
  const q = normalize(query);
  return Math.max(...it.keys.map((k) => scoreKey(q, k)));
}

export function searchFoods(query: string, limit = 8, foods: Food[] = FOODS): Food[] {
  const q = normalize(query);
  if (!q) return [];
  return buildIndex(foods)
    .map((i) => ({ i, s: Math.max(...i.keys.map((k) => scoreKey(q, k))) }))
    .filter((x) => x.s >= 40)
    .sort((a, b) => b.s - a.s || a.i.order - b.i.order)
    .slice(0, limit)
    .map((x) => x.i.food);
}

// unit aliases -> canonical
const UNIT_ALIASES: [RegExp, string][] = [
  [/^(kg|kilos?|quilos?)$/, 'kg'],
  [/^(g|gr|grs|gramas?)$/, 'g'],
  [/^(ml|mls|mililitros?)$/, 'ml'],
  [/^(cl)$/, 'cl'],
  [/^(l|lt|litros?)$/, 'l'],
  [/^(c\.? ?sopa|colher(es)? de sopa|colher(es)?|cs)$/, 'c. sopa'],
  [/^(c\.? ?cha|colher(es)? de cha|colher(zinha)?s?|cc)$/, 'c. chá'],
  [/^(chavenas?|xicaras?|tigelas?|taças?|tacas?)$/, 'chávena'],
  [/^(fatias?)$/, 'fatia'],
  [/^(un|uni|unid|unidades?)$/, 'un'],
  [/^(latas?)$/, 'lata'],
  [/^(copos?)$/, 'copo'],
  [/^(scoops?|doseadores?|medidas?)$/, 'scoop'],
  [/^(porcao|porcoes|porção|porções|doses?)$/, 'porção'],
  [/^(pratos?)$/, 'prato'],
  [/^(pacotes?)$/, 'pacote'],
  [/^(dentes?)$/, 'dente'],
  [/^(quadrados?)$/, 'quadrado'],
  [/^(bolas?)$/, 'bola'],
  [/^(pecas?|peças?)$/, 'peca'],
  [/^(garrafas?)$/, 'garrafa'],
  [/^(fios?)$/, 'fio'],
];
const UNIT_DEFAULT_G: Record<string, number> = {
  'c. sopa': 15, 'c. chá': 5, chávena: 240, fatia: 30, lata: 120, copo: 200, scoop: 30, pacote: 30, dente: 4, quadrado: 5, bola: 60, peca: 30, garrafa: 330, fio: 5,
};
const WORD_QTY: Record<string, number> = { meia: 0.5, meio: 0.5, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, 'três': 3, quatro: 4, cinco: 5 };

const UNIT_WORDS = 'kg|kilos?|quilos?|g|gr|grs|gramas?|ml|mls|mililitros?|cl|l|lt|litros?|c\\.? ?sopa|colher(?:es)? de sopa|c\\.? ?ch[aá]|colher(?:es)? de ch[aá]|colher(?:es)?|colherzinhas?|cs|cc|ch[aá]venas?|x[ií]caras?|tigelas?|ta[cç]as?|fatias?|un|unid|unidades?|latas?|copos?|scoops?|doseadores?|medidas?|por[cç](?:ão|ao|ões|oes)|doses?|pratos?|pacotes?|dentes?|quadrados?|bolas?|pe[cç]as?|garrafas?|fios?';
const NUM = '(\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|meia|meio|uma|um|duas|dois|tr[eê]s|quatro|cinco)';
const LEAD = new RegExp(`^${NUM}\\s*(?:(${UNIT_WORDS})\\b\\.?)?\\s*(?:de\\s+)?(.*)$`, 'i');
const TRAIL = new RegExp(`^(.*?)\\s+${NUM}\\s*(?:(${UNIT_WORDS})\\b\\.?)?$`, 'i');

function toNum(s: string): number {
  const k = s.toLowerCase();
  if (k in WORD_QTY) return WORD_QTY[k];
  if (k.includes('/')) { const [a, b] = k.split('/').map(Number); return b ? a / b : a; }
  return Number(k.replace(',', '.'));
}

function canonUnit(u: string | undefined): string | null {
  if (!u) return null;
  const n = u.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\.$/, '').trim();
  for (const [re, c] of UNIT_ALIASES) if (re.test(n)) return c;
  return null;
}

export function gramsFor(food: Food | null, qty: number | null, unit: string | null): { grams: number; label: string } {
  const fmt = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
  if (qty === null) {
    const g = food?.defaultG ?? 100;
    return { grams: g, label: `1 porção · ${fmt(g)} g` };
  }
  switch (unit) {
    case 'g': case 'ml': return { grams: qty, label: `${fmt(qty)} ${unit}` };
    case 'kg': case 'l': return { grams: Math.round(qty * 1000 * 100) / 100, label: `${fmt(qty * 1000)} ${unit === 'kg' ? 'g' : 'ml'}` };
    case 'cl': return { grams: qty * 10, label: `${fmt(qty * 10)} ml` };
    case 'porção': { const g = qty * (food?.defaultG ?? 100); return { grams: g, label: `${fmt(qty)} porç. · ${fmt(g)} g` }; }
    case null: {
      if (qty >= 20) return { grams: qty, label: `${fmt(qty)} g` };
      const per = food?.units?.un ?? food?.defaultG ?? 100;
      const g = qty * per;
      return { grams: g, label: food?.units?.un ? `${fmt(qty)} un · ${fmt(g)} g` : `${fmt(qty)} porç. · ${fmt(g)} g` };
    }
    default: {
      const per = food?.units?.[unit] ?? UNIT_DEFAULT_G[unit] ?? 100;
      const g = qty * per;
      return { grams: g, label: `${fmt(qty)} ${unit} · ${fmt(g)} g` };
    }
  }
}

export function parsePart(raw: string, foods: Food[] = FOODS): ParsedItem | null {
  const text = raw.trim().replace(/\s+/g, ' ');
  if (!text) return null;
  let qty: number | null = null, unit: string | null = null, name = text;
  const m = text.match(LEAD);
  if (m && m[3] !== undefined && (m[3].trim() || m[2])) {
    qty = toNum(m[1]); unit = canonUnit(m[2]); name = m[3].trim();
  } else {
    const t = text.match(TRAIL);
    if (t && t[1].trim()) { name = t[1].trim(); qty = toNum(t[2]); unit = canonUnit(t[3]); }
  }
  if (qty !== null && !Number.isFinite(qty)) qty = null;
  const food = name ? searchFoods(name, 1, foods)[0] ?? null : null;
  const { grams, label } = gramsFor(food, qty, unit);
  return { raw: text, food, grams, qtyLabel: label };
}

export function parseLine(text: string, foods: Food[] = FOODS): ParsedItem[] {
  return text
    .split(/(?<!\d),|,(?!\d)|[;\n+()[\]]+|\s+e\s+/i)
    .map((p) => parsePart(p, foods))
    .filter((x): x is ParsedItem => x !== null);
}

export function macrosOf(food: Pick<Food, 'per100'>, grams: number): Macros {
  const k = grams / 100;
  return { kcal: food.per100.kcal * k, p: food.per100.p * k, c: food.per100.c * k, f: food.per100.f * k };
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce((a, b) => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f }), { kcal: 0, p: 0, c: 0, f: 0 });
}
