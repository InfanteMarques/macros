import { useCallback, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addEntries, db, MEALS, MEAL_LABEL, uid, type EntryItem, type StoredProfile } from '../data/db';
import { FOODS, type Food } from '../domain/foods';
import { macrosOf, parseLine, sumMacros, type ParsedItem } from '../domain/parser';
import { offByBarcode } from '../data/off';
import { MacroLine, Sheet } from '../components/ui';
import { CustomFoodForm, FoodEditor, FoodSearch } from '../components/FoodEditor';
import { QuickMacros } from '../components/QuickMacros';
import { Scanner } from '../components/Scanner';
import { useApp, type LogMode } from '../lib/ctx';
import { reconcileEdits, unmatchedWarning } from '../domain/logdraft';
import { addDays, fmtDayLabel, fmtInt, todayISO } from '../lib/format';

type Edit = { food: Food | null; grams: number };

export function Log(_: { profile: StoredProfile }) {
  const { meal, setMeal, date, draft, setDraft, logMode, setLogMode, toast, setTab } = useApp();
  const custom = useLiveQuery(() => db.customFoods.toArray(), [], [] as Food[]);
  const foods = useMemo(() => [...custom, ...FOODS], [custom]);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [editing, setEditing] = useState<{ key: string; item: ParsedItem } | null>(null);
  const [picked, setPicked] = useState<Food | null>(null);
  const [creating, setCreating] = useState<{ name?: string; barcode?: string } | null>(null);
  const [quick, setQuick] = useState(false);
  const [scanState, setScanState] = useState<'scan' | 'loading'>('scan');

  const parsed = useMemo(() => parseLine(draft, foods), [draft, foods]);
  const items = parsed.map((p) => {
    const key = p.raw;
    const e = edits[key];
    const food = e ? e.food : p.food;
    const grams = e ? e.grams : p.grams;
    return { key, p, food, grams, m: food ? macrosOf(food, grams) : null };
  });
  const matched = items.filter((x) => x.food && x.m);
  const total = sumMacros(matched.map((x) => x.m!));
  const toItems = (): EntryItem[] => matched.map((x) => ({ name: x.food!.name, grams: Math.round(x.grams * 10) / 10, foodId: x.food!.id, ...x.m! }));

  const finish = (msg: string) => { setDraft(''); setEdits({}); toast(msg); setTab('hoje'); };

  async function addFood(f: Food, g: number) {
    if (f.source === 'off' && !(await db.customFoods.get(f.id))) await db.customFoods.put(f);
    await addEntries(date, meal, [{ name: f.name, grams: g, foodId: f.id, ...macrosOf(f, g) }]);
    setPicked(null);
    toast(`${f.name} adicionado ao ${MEAL_LABEL[meal].toLowerCase()}`);
  }

  const onCode = useCallback(async (code: string) => {
    setScanState('loading');
    const local = await db.customFoods.get(`bar-${code}`) ?? await db.customFoods.get(`off-${code}`);
    if (local) { setPicked(local); setScanState('scan'); return; }
    try {
      const r = await offByBarcode(code);
      if (r && r !== 'notfound') { await db.customFoods.put(r); setPicked(r); }
      else setCreating({ barcode: code });
    } catch {
      toast('Sem ligação. Cria o produto a partir do rótulo.');
      setCreating({ barcode: code });
    }
    setScanState('scan');
  }, [toast]);

  const isToday = date === todayISO();
  return (
    <>
      <div className="hdr">
        <h1>Registar</h1>
        <div className="side">{isToday ? 'hoje' : date === addDays(todayISO(), -1) ? 'ontem' : fmtDayLabel(date)}</div>
      </div>
      <div className="chips" style={{ marginBottom: 12 }}>
        {MEALS.map((m) => (
          <button key={m} className="chip" style={{ borderColor: meal === m ? 'var(--acc)' : undefined, color: meal === m ? 'var(--acc)' : undefined, padding: '8px 12px' }} onClick={() => setMeal(m)}>{MEAL_LABEL[m]}</button>
        ))}
      </div>
      <div className="seg" style={{ marginBottom: 14 }}>
        {(['escrever', 'favoritas', 'pesquisar', 'codigo'] as LogMode[]).map((m) => (
          <button key={m} className={logMode === m ? 'on' : ''} onClick={() => setLogMode(m)}>{{ escrever: 'Escrever', favoritas: 'Favoritas', pesquisar: 'Pesquisar', codigo: 'Código' }[m]}</button>
        ))}
      </div>

      {logMode === 'escrever' && (
        <>
          <textarea className="input" style={{ borderColor: draft ? 'var(--acc)' : undefined }} autoFocus value={draft} onChange={(e) => { const v = e.target.value; setDraft(v); setEdits((cur) => reconcileEdits(cur, parseLine(v, foods).map((x) => x.raw))); }}
            placeholder={'ex. 200g frango, 150g arroz, brócolos, 1 c. sopa azeite'} />
          {items.length === 0 && (
            <div className="mut" style={{ fontSize: 13, lineHeight: 1.6, marginTop: 12 }}>
              Escreve como falas: <span className="acc">2 ovos</span>, <span className="acc">meia banana</span>, <span className="acc">1 iogurte grego</span>, <span className="acc">salmão 180g</span>. Separa com vírgulas. Sem quantidade, uso uma porção normal.
              <button className="card between" style={{ width: '100%', marginTop: 16, padding: '12px 14px', textAlign: 'left' }} onClick={() => setQuick(true)}>
                <div><div style={{ fontSize: 14, color: 'var(--txt)' }}>⚡ Registo rápido</div><div className="mut" style={{ fontSize: 11, marginTop: 3 }}>Só calorias e macros — ideal para comer fora</div></div>
                <span className="acc">›</span>
              </button>
            </div>
          )}
          {items.length > 0 && (
            <>
              <div className="sec">A app percebeu</div>
              <div className="card list" style={{ padding: '2px 16px' }}>
                {items.map((x) => (
                  <button key={x.key} className="item" style={{ width: '100%', textAlign: 'left' }} onClick={() => setEditing({ key: x.key, item: x.p })}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: x.food ? undefined : 'var(--warn)' }}>{x.food ? x.food.name : `“${x.p.raw}”`}</div>
                      <small>{x.food ? `${fmtInt(x.grams)} g` : 'não encontrei — toca para escolher'} {x.food && <span className="acc">· editar</span>}</small>
                    </div>
                    {x.m ? <span className="mut num" style={{ fontSize: 12, textAlign: 'right' }}><b style={{ color: 'var(--txt)' }}>{fmtInt(x.m.kcal)}</b> kcal<br /><span className="pP">{fmtInt(x.m.p)}P</span> <span className="pC">{fmtInt(x.m.c)}H</span> <span className="pF">{fmtInt(x.m.f)}G</span></span> : <span className="iconbtn">?</span>}
                  </button>
                ))}
              </div>
              <div className="between num" style={{ marginTop: 12, fontSize: 13 }}>
                <span className="mut">Total</span>
                <span><b>{fmtInt(total.kcal)} kcal</b> <span className="mut">· {fmtInt(total.p)}P · {fmtInt(total.c)}H · {fmtInt(total.f)}G</span></span>
              </div>
              <button className="btn" style={{ marginTop: 14 }} disabled={!matched.length} onClick={async () => {
                const warn = unmatchedWarning(items.map((x) => ({ raw: x.p.raw, matched: !!x.food })));
                if (warn && !confirm(warn)) return;
                await addEntries(date, meal, toItems());
                finish(`Adicionado ao ${MEAL_LABEL[meal].toLowerCase()}`);
              }}>Adicionar ao {MEAL_LABEL[meal].toLowerCase()}</button>
              <div className="row" style={{ justifyContent: 'center', gap: 22, marginTop: 14, fontSize: 13 }}>
                <button className="mut" disabled={!matched.length} onClick={async () => {
                  const name = prompt('Nome da favorita', matched.map((x) => x.food!.name.split(' ')[0]).slice(0, 3).join(' + '));
                  if (!name) return;
                  const id = uid();
                  await db.favorites.add({ id, name, items: toItems(), createdAt: Date.now() });
                  await addEntries(date, meal, toItems(), { favoriteId: id });
                  finish('Guardada nas favoritas e adicionada ★');
                }}>☆ Adicionar e guardar como favorita</button>
              </div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 12, fontSize: 13 }}>
                <button className="mut" disabled={!matched.length} onClick={async () => {
                  const name = prompt('Nome da receita (ex. Marmita frango/arroz)');
                  if (!name) return;
                  const s = Number((prompt('Quantas doses rende?', '4') ?? '').replace(',', '.'));
                  if (!s || s <= 0) return;
                  await db.recipes.add({ id: uid(), name, items: toItems(), servings: s, createdAt: Date.now() });
                  setDraft(''); setEdits({});
                  toast(`Receita guardada: ${s} doses`);
                  setLogMode('favoritas');
                }}>🍲 Guardar como receita em lote</button>
              </div>
            </>
          )}
        </>
      )}

      {logMode === 'favoritas' && <Favorites />}

      {logMode === 'pesquisar' && <FoodSearch foods={foods} onPick={setPicked} onCreate={(name) => setCreating({ name })} />}

      {logMode === 'codigo' && (
        scanState === 'loading' ? <div className="empty" style={{ padding: 60 }}>A procurar produto…</div>
          : !picked && !creating ? <Scanner onCode={onCode} /> : <div className="empty">Produto encontrado.</div>
      )}

      <FoodEditor open={!!editing} foods={foods} allowSwap
        food={editing ? (edits[editing.key]?.food ?? editing.item.food) : null}
        grams={editing ? (edits[editing.key]?.grams ?? editing.item.grams) : 100}
        initialQuery={editing?.item.raw.replace(/[\d.,]+\s*(g|kg|ml)?/gi, '').trim()}
        confirmLabel="Confirmar" onClose={() => setEditing(null)}
        onConfirm={(f, g) => { setEdits({ ...edits, [editing!.key]: { food: f, grams: g } }); setEditing(null); }} />

      <FoodEditor open={!!picked} food={picked} grams={picked?.defaultG ?? 100} foods={foods}
        confirmLabel={`Adicionar ao ${MEAL_LABEL[meal].toLowerCase()}`} onClose={() => setPicked(null)} onConfirm={addFood} />

      <Sheet open={!!creating} onClose={() => setCreating(null)} title={creating?.barcode ? 'Produto não encontrado' : 'Novo alimento'}>
        {creating && <CustomFoodForm initialName={creating.name} barcode={creating.barcode} onSave={async (f) => {
          await db.customFoods.put(f);
          setCreating(null);
          setPicked(f);
        }} />}
      </Sheet>

      <Sheet open={quick} onClose={() => setQuick(false)} title="Registo rápido">
        <QuickMacros date={date} meal={meal} onDone={() => { setQuick(false); setTab('hoje'); }} />
      </Sheet>
    </>
  );
}

function Favorites() {
  const { date, meal, toast } = useApp();
  const favs = useLiveQuery(() => db.favorites.orderBy('createdAt').reverse().toArray(), [], []);
  const recipes = useLiveQuery(() => db.recipes.orderBy('createdAt').reverse().toArray(), [], []);
  const recent = useLiveQuery(async () => {
    const list = await db.entries.where('date').between(addDays(todayISO(), -21), todayISO(), true, true).reverse().sortBy('createdAt');
    const seen = new Set<string>();
    return list.filter((e) => e.foodId && !seen.has(e.name) && seen.add(e.name)).slice(0, 12);
  }, [], []);
  const [doses, setDoses] = useState<Record<string, number>>({});

  return (
    <>
      <div className="sec" style={{ marginTop: 4 }}>★ Refeições favoritas</div>
      {favs.length === 0 && <div className="empty">Guarda uma refeição como favorita para a repetires com um toque.</div>}
      {favs.length > 0 && (
        <div className="card list" style={{ padding: '2px 16px' }}>
          {favs.map((f) => {
            const m = sumMacros(f.items);
            return (
              <div key={f.id} className="item">
                <div style={{ minWidth: 0 }}>{f.name}<small><MacroLine m={m} /></small><small className="dim">{f.items.map((i) => i.name).join(', ')}</small></div>
                <div className="row" style={{ gap: 6 }}>
                  <button className="iconbtn" style={{ color: 'var(--dim)', background: 'none' }} aria-label="Apagar favorita" onClick={async () => { if (confirm(`Apagar “${f.name}”?`)) await db.favorites.delete(f.id); }}>×</button>
                  <button className="iconbtn solid" aria-label={`Adicionar ${f.name}`} onClick={async () => { await addEntries(date, meal, f.items, { favoriteId: f.id }); toast(`${f.name} adicionado`); }}>+</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="sec">🍲 Receitas em lote</div>
      {recipes.length === 0 && <div className="empty">Escreve os ingredientes da panela inteira e guarda como receita. Depois registas só “1 dose”.</div>}
      {recipes.length > 0 && (
        <div className="card list" style={{ padding: '2px 16px' }}>
          {recipes.map((r) => {
            const per = sumMacros(r.items);
            const n = doses[r.id] ?? 1;
            const k = n / r.servings;
            const m = { kcal: per.kcal * k, p: per.p * k, c: per.c * k, f: per.f * k };
            return (
              <div key={r.id} className="item">
                <div style={{ minWidth: 0 }}>{r.name}<small><MacroLine m={m} /></small>
                  <div className="row" style={{ gap: 6, marginTop: 6 }}>
                    {[0.5, 1, 1.5, 2].map((d) => (
                      <button key={d} className="tag" style={{ color: n === d ? 'var(--acc)' : undefined }} onClick={() => setDoses({ ...doses, [r.id]: d })}>{String(d).replace('.', ',')} dose</button>
                    ))}
                    <span className="dim" style={{ fontSize: 11 }}>de {r.servings}</span>
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button className="iconbtn" style={{ color: 'var(--dim)', background: 'none' }} aria-label="Apagar receita" onClick={async () => { if (confirm(`Apagar “${r.name}”?`)) await db.recipes.delete(r.id); }}>×</button>
                  <button className="iconbtn solid" aria-label={`Adicionar ${r.name}`} onClick={async () => {
                    await addEntries(date, meal, [{ name: `${r.name} · ${String(n).replace('.', ',')} de ${r.servings}`, ...m }], { recipeId: r.id });
                    toast(`${r.name} adicionado`);
                  }}>+</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {recent.length > 0 && (
        <>
          <div className="sec">Recentes</div>
          <div className="card list" style={{ padding: '2px 16px' }}>
            {recent.map((e) => (
              <div key={e.id} className="item">
                <div style={{ minWidth: 0 }}>{e.name}<small>{e.grams ? `${fmtInt(e.grams)} g · ` : ''}<MacroLine m={e} /></small></div>
                <button className="iconbtn" aria-label={`Adicionar ${e.name}`} onClick={async () => {
                  await addEntries(date, meal, [{ name: e.name, grams: e.grams, foodId: e.foodId, kcal: e.kcal, p: e.p, c: e.c, f: e.f }]);
                  toast(`${e.name} adicionado`);
                }}>+</button>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
