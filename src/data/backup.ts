import { db, TABLES, type TableName } from './db';

export const BACKUP_VERSION = 1;

export async function exportBackup(): Promise<string> {
  const tables: Record<string, unknown[]> = {};
  for (const t of TABLES) tables[t] = await db.table(t).toArray();
  return JSON.stringify({ app: 'macros', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), tables });
}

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
    if (!Array.isArray(v) || v.some((row) => !row || typeof row !== 'object')) return { ok: false, error: `Dados inválidos em ${k}.` };
  }
  try {
    await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
      for (const t of TABLES) {
        await db.table(t).clear();
        const rows = (d.tables![t as TableName] as unknown[] | undefined) ?? [];
        if (rows.length) await db.table(t).bulkAdd(rows);
      }
    });
  } catch {
    return { ok: false, error: 'Não foi possível restaurar o backup.' };
  }
  return { ok: true };
}
