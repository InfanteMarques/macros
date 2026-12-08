import { useEffect, useMemo, useState } from 'react';
import type { Food } from '../domain/foods';
import { macrosOf, searchFoods } from '../domain/parser';
import { offSearch } from '../data/off';
import { MacroLine, NumInput, Sheet } from './ui';
import { fmtInt } from '../lib/format';

/** Choose grams (and optionally swap the food) then confirm. */
export function FoodEditor({ open, food, grams, onClose, onConfirm, confirmLabel, allowSwap, foods, initialQuery }: {
  open: boolean; food: Food | null; grams: number; onClose: () => void; onConfirm: (food: Food, grams: number) => void;
  confirmLabel: string; allowSwap?: boolean; foods: Food[]; initialQuery?: string;
}) {
  const [f, setF] = useState<Food | null>(food);
  const [g, setG] = useState<number | null>(grams);
  const [swap, setSwap] = useState(!food);
  useEffect(() => { if (open) { setF(food); setG(grams); setSwap(!food); } }, [open, food, grams]);
  const m = f && g ? macrosOf(f, g) : null;
  const units = f ? Object.entries(f.units ?? {}) : [];
  return (
    <Sheet open={open} onClose={onClose} title={f && !swap ? f.name : 'Escolher alimento'}>
      {swap || !f ? (
        <FoodSearch foods={foods} initialQuery={initialQuery ?? food?.name ?? ''} onPick={(x) => { setF(x); setG(x.defaultG); setSwap(false); }} />
      ) : (
        <>
          <div className="mut" style={{ fontSize: 13, marginTop: -8, marginBottom: 14 }}>
            Por 100 g: <MacroLine m={f.per100} />
            {allowSwap && <> · <button className="link" style={{ fontSize: 13 }} onClick={() => setSwap(true)}>trocar</button></>}
          </div>
          <NumInput value={g} onChange={setG} suffix="g" ariaLabel="Gramas" />
          <div className="chips" style={{ marginTop: 10 }}>
            {[...units.map(([u, w]) => [`1 ${u}`, w] as const), ['100 g', 100] as const, [`porção`, f.defaultG] as const]
              .filter((x, i, arr) => arr.findIndex((y) => y[0] === x[0]) === i)
              .map(([label, w]) => (
                <button key={label} className="chip" onClick={() => setG(Math.round(w * 10) / 10)}>{label}<small className="num">{fmtInt(w)} g</small></button>
              ))}
            {g ? <button className="chip" onClick={() => setG(Math.round(g * 1.25))}>+25%</button> : null}
            {g ? <button className="chip" onClick={() => setG(Math.round(g * 0.8))}>−20%</button> : null}
          </div>
          {m && (
            <div className="card" style={{ marginTop: 14, display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
              <div><div className="num" style={{ fontSize: 22, fontWeight: 700 }}>{fmtInt(m.kcal)}</div><div className="mut" style={{ fontSize: 11 }}>kcal</div></div>
              <div><div className="num pP" style={{ fontSize: 22, fontWeight: 700 }}>{fmtInt(m.p)}g</div><div className="mut" style={{ fontSize: 11 }}>proteína</div></div>
              <div><div className="num pC" style={{ fontSize: 22, fontWeight: 700 }}>{fmtInt(m.c)}g</div><div className="mut" style={{ fontSize: 11 }}>hidratos</div></div>
              <div><div className="num pF" style={{ fontSize: 22, fontWeight: 700 }}>{fmtInt(m.f)}g</div><div className="mut" style={{ fontSize: 11 }}>gordura</div></div>
            </div>
          )}
          <button className="btn" style={{ marginTop: 14 }} disabled={!g || g <= 0} onClick={() => onConfirm(f, g!)}>{confirmLabel}</button>
        </>
      )}
    </Sheet>
  );
}

export function FoodSearch({ foods, onPick, initialQuery = '', onCreate }: { foods: Food[]; onPick: (f: Food) => void; initialQuery?: string; onCreate?: (q: string) => void }) {
  const [q, setQ] = useState(initialQuery);
  const local = useMemo(() => (q.trim() ? searchFoods(q, 12, foods) : []), [q, foods]);
  const [remote, setRemote] = useState<Food[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setRemote([]);
    if (q.trim().length < 3 || !navigator.onLine) return;
    const ac = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try { setRemote((await offSearch(q.trim(), ac.signal)).slice(0, 12)); } catch { /* offline or blocked */ } finally { setLoading(false); }
    }, 600);
    return () => { clearTimeout(t); ac.abort(); };
  }, [q]);
  const row = (f: Food) => (
    <button key={f.id} className="item" style={{ width: '100%', textAlign: 'left' }} onClick={() => onPick(f)}>
      <div style={{ minWidth: 0 }}>{f.name}<small><MacroLine m={f.per100} /> · por 100 g</small></div>
      <span className="iconbtn">+</span>
    </button>
  );
  return (
    <div>
      <input className="input" placeholder="Procurar alimento…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      {local.length > 0 && <div className="list" style={{ marginTop: 6 }}>{local.map(row)}</div>}
      {(remote.length > 0 || loading) && <div className="sec">Open Food Facts {loading && <span className="dim">a procurar…</span>}</div>}
      {remote.length > 0 && <div className="list">{remote.map(row)}</div>}
      {q.trim() && !local.length && !remote.length && !loading && <div className="empty">Sem resultados.</div>}
      {onCreate && q.trim() && <button className="link" style={{ display: 'block', margin: '14px auto 0' }} onClick={() => onCreate(q.trim())}>+ Criar “{q.trim()}” a partir do rótulo</button>}
    </div>
  );
}

export function CustomFoodForm({ initialName = '', barcode, onSave }: { initialName?: string; barcode?: string; onSave: (f: Food) => void }) {
  const [name, setName] = useState(initialName);
  const [kcal, setKcal] = useState<number | null>(null);
  const [p, setP] = useState<number | null>(null);
  const [c, setC] = useState<number | null>(null);
  const [fat, setFat] = useState<number | null>(null);
  const [portion, setPortion] = useState<number | null>(100);
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="mut" style={{ fontSize: 13 }}>Copia os valores do rótulo <b>por 100 g</b>.</div>
      <input className="input" placeholder="Nome do produto" value={name} onChange={(e) => setName(e.target.value)} />
      <NumInput value={kcal} onChange={setKcal} placeholder="Energia" suffix="kcal / 100 g" ariaLabel="Calorias por 100 g" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        <NumInput value={p} onChange={setP} placeholder="Prot." suffix="g" ariaLabel="Proteína por 100 g" />
        <NumInput value={c} onChange={setC} placeholder="Hidr." suffix="g" ariaLabel="Hidratos por 100 g" />
        <NumInput value={fat} onChange={setFat} placeholder="Gord." suffix="g" ariaLabel="Gordura por 100 g" />
      </div>
      <NumInput value={portion} onChange={setPortion} placeholder="Porção habitual" suffix="g por porção" ariaLabel="Porção" />
      <button className="btn" disabled={!name.trim() || kcal === null} onClick={() => onSave({
        id: barcode ? `bar-${barcode}` : `custom-${Date.now().toString(36)}`, name: name.trim(), aliases: barcode ? [barcode] : [],
        per100: { kcal: kcal!, p: p ?? 0, c: c ?? 0, f: fat ?? 0 }, defaultG: portion && portion > 0 ? portion : 100, source: 'custom',
      })}>Guardar alimento</button>
    </div>
  );
}
