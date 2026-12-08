import { db, TABLES, type TableName } from './db';

export const BACKUP_VERSION = 1;

export async function exportBackup(): Promise<string> {
  const tables: Record<string, unknown[]> = {};
  for (const t of TABLES) tables[t] = await db.table(t).toArray();
  return JSON.stringify({ app: 'macros', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), tables });
}

type Row = Record<string, unknown>;
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown) => typeof v === 'string' && v.length > 0;
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const macros = (r: Row) => isStr(r.name) && ['kcal', 'p', 'c', 'f'].every((k) => isNum(r[k]));
const items = (v: unknown) => Array.isArray(v) && v.every((i) => i && typeof i === 'object' && macros(i as Row));

const VALIDATORS: Record<TableName, (r: Row) => boolean> = {
  profile: (r) => r.id === 'me' && (r.sex === 'm' || r.sex === 'f') && ['age', 'heightCm', 'weightKg', 'lossRatePct'].every((k) => isNum(r[k])) && isStr(r.activity),
  entries: (r) => isStr(r.id) && isDate(r.date) && isStr(r.meal) && macros(r),
  favorites: (r) => isStr(r.id) && isStr(r.name) && items(r.items),
  recipes: (r) => isStr(r.id) && isStr(r.name) && items(r.items) && isNum(r.servings),
  customFoods: (r) => isStr(r.id) && isStr(r.name) && !!r.per100 && typeof r.per100 === 'object' && isNum(r.defaultG),
  weights: (r) => isDate(r.date) && isNum(r.kg),
  waist: (r) => isDate(r.date) && isNum(r.cm),
  steps: (r) => isDate(r.date) && isNum(r.steps),
  budgets: (r) => isDate(r.weekStart) && !!r.dayKcal && typeof r.dayKcal === 'object',
};

type Result = { ok: true } | { ok: false; error: string };

export async function importBackup(json: string): Promise<Result> {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: 'O ficheiro não é um backup válido.' };
  }
  const d = data as { app?: string; version?: number; tables?: Record<string, unknown> };
  if (!d || typeof d !== 'object' || d.app !== 'macros') return { ok: false, error: 'Este ficheiro não é um backup da app Macros.' };
  if (d.version !== BACKUP_VERSION) return { ok: false, error: 'Versão de backup não suportada.' };
  if (!d.tables || typeof d.tables !== 'object') return { ok: false, error: 'Backup incompleto.' };
  for (const [k, v] of Object.entries(d.tables)) {
    if (!(TABLES as readonly string[]).includes(k)) return { ok: false, error: `Tabela desconhecida: ${k}` };
  }
  for (const t of TABLES) {
    const rows = d.tables[t];
    if (!Array.isArray(rows)) return { ok: false, error: 'Backup incompleto.' };
    const check = VALIDATORS[t];
    if (rows.some((r) => !r || typeof r !== 'object' || !check(r as Row))) return { ok: false, error: `Dados inválidos em ${t}.` };
  }
  if ((d.tables.profile as unknown[]).length !== 1) return { ok: false, error: 'Backup sem perfil.' };
  try {
    await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
      for (const t of TABLES) {
        await db.table(t).clear();
        const rows = d.tables![t] as unknown[];
        if (rows.length) await db.table(t).bulkAdd(rows);
      }
    });
  } catch {
    return { ok: false, error: 'Não foi possível restaurar o backup.' };
  }
  return { ok: true };
}
