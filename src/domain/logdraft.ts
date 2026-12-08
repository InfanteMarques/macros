import type { Food } from './foods';

export type DraftEdit = { food: Food | null; grams: number };

/** Keep user corrections for items still in the text; drop the ones the user deleted. */
export function reconcileEdits(edits: Record<string, DraftEdit>, raws: string[]): Record<string, DraftEdit> {
  const keep = new Set(raws);
  return Object.fromEntries(Object.entries(edits).filter(([k]) => keep.has(k)));
}

export function unmatchedWarning(items: { raw: string; matched: boolean }[]): string | null {
  const miss = items.filter((i) => !i.matched).map((i) => `“${i.raw}”`);
  if (!miss.length) return null;
  return `${miss.length === 1 ? 'Este item não foi reconhecido e será ignorado' : 'Estes itens não foram reconhecidos e serão ignorados'}: ${miss.join(', ')}. Continuar?`;
}
