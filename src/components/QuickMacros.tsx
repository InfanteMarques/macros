import { useState } from 'react';
import { addEntries, MEAL_LABEL, type Meal } from '../data/db';
import { NumInput } from './ui';
import { useApp } from '../lib/ctx';

/** Log calories/macros without picking foods (restaurant, eating out). */
export function QuickMacros({ date, meal, onDone }: { date: string; meal: Meal; onDone?: () => void }) {
  const { toast } = useApp();
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState<number | null>(null);
  const [p, setP] = useState<number | null>(null);
  const [c, setC] = useState<number | null>(null);
  const [f, setF] = useState<number | null>(null);
  const derived = (p ?? 0) * 4 + (c ?? 0) * 4 + (f ?? 0) * 9;
  const total = kcal ?? (derived > 0 ? derived : null);
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <input className="input" placeholder="Nome (opcional) — ex. Jantar fora" value={name} onChange={(e) => setName(e.target.value)} />
      <NumInput value={kcal} onChange={setKcal} placeholder={derived > 0 ? `${Math.round(derived)} (calculado)` : 'Calorias'} suffix="kcal" ariaLabel="Calorias" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        <NumInput value={p} onChange={setP} placeholder="Prot." suffix="g" ariaLabel="Proteína" />
        <NumInput value={c} onChange={setC} placeholder="Hidr." suffix="g" ariaLabel="Hidratos" />
        <NumInput value={f} onChange={setF} placeholder="Gord." suffix="g" ariaLabel="Gordura" />
      </div>
      <button className="btn" disabled={!total} onClick={async () => {
        await addEntries(date, meal, [{ name: name.trim() || 'Registo rápido', kcal: total!, p: p ?? 0, c: c ?? 0, f: f ?? 0 }]);
        toast(`Adicionado ao ${MEAL_LABEL[meal].toLowerCase()}`);
        setName(''); setKcal(null); setP(null); setC(null); setF(null);
        onDone?.();
      }}>⚡ Adicionar ao {MEAL_LABEL[meal].toLowerCase()}</button>
    </div>
  );
}
