import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addEntries, copyDay, copyMeal, db, deleteEntry, MEALS, MEAL_LABEL, setSteps, uid, type Entry, type Meal, type StoredProfile } from '../data/db';
import { useDay } from '../data/hooks';
import { closeTheDay, curatedCandidates, habitual, mealForHour, scaledItems, type Candidate } from '../domain/suggest';
import { stepsRecommendation } from '../domain/coach';
import { sumMacros } from '../domain/parser';
import { MacroBar, MacroLine, NumInput, Ring, Sheet } from '../components/ui';
import { QuickMacros } from '../components/QuickMacros';
import { useApp } from '../lib/ctx';
import { addDays, fmtDayLabel, fmtInt, todayISO } from '../lib/format';

export function Today({ profile }: { profile: StoredProfile }) {
  const { date, setDate, openLog, toast } = useApp();
  const today = todayISO();
  const day = useDay(profile, date);
  const [open, setOpen] = useState<Meal | null>(null);
  const [closing, setClosing] = useState(false);
  const [stepsEdit, setStepsEdit] = useState(false);
  const [stepsVal, setStepsVal] = useState<number | null>(null);
  const [quick, setQuick] = useState('');

  const isToday = date === today;
  const currentMeal: Meal = isToday ? mealForHour(new Date().getHours()) : 'almoco';
  const recent = useLiveQuery(() => db.entries.where('date').between(addDays(date, -28), addDays(date, -1), true, true).toArray(), [date], [] as Entry[]);
  const favorites = useLiveQuery(() => db.favorites.toArray(), [], []);
  const favNames = useMemo(() => Object.fromEntries(favorites.map((f) => [f.id, f.name])), [favorites]);
  const habits = useMemo(() => habitual(recent, currentMeal, date, favNames, 5), [recent, currentMeal, date, favNames]);
  const yesterday = addDays(date, -1);
  const yMeal = recent.filter((e) => e.date === yesterday && e.meal === currentMeal);
  const yAll = recent.filter((e) => e.date === yesterday);

  if (!day) return null;
  const { plan, entries, totals } = day;
  const t = plan.day;
  const remaining = t.kcal - totals.kcal;
  const byMeal = (m: Meal) => entries.filter((e) => e.meal === m);
  const stepsGoal = stepsRecommendation(plan.avgSteps);

  const label = isToday ? 'Hoje' : date === addDays(today, -1) ? 'Ontem' : date === addDays(today, 1) ? 'Amanhã' : fmtDayLabel(date).split(',')[0].replace(/^./, (c) => c.toUpperCase());
  const remMacros = { kcal: Math.max(0, remaining), p: Math.max(0, t.proteinG - totals.p), c: Math.max(0, t.carbG - totals.c), f: Math.max(0, t.fatG - totals.f) };

  return (
    <>
      <div className="hdr">
        <div className="row" style={{ gap: 6 }}>
          <button className="iconbtn" style={{ width: 28, height: 28, background: 'none', color: 'var(--mut)' }} onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior">‹</button>
          <h1>{label}</h1>
          {!isToday && <button className="iconbtn" style={{ width: 28, height: 28, background: 'none', color: 'var(--mut)' }} onClick={() => setDate(addDays(date, 1))} aria-label="Dia seguinte">›</button>}
        </div>
        <div className="side">{isToday ? fmtDayLabel(date) : <button className="link" onClick={() => setDate(today)}>Ir para hoje</button>}</div>
      </div>

      <div className="card row" style={{ gap: 16 }}>
        <Ring value={totals.kcal} max={t.kcal} size={136}>
          <div className="num" style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-.03em', color: remaining < 0 ? 'var(--f)' : undefined }}>{fmtInt(Math.abs(remaining))}</div>
          <div style={{ fontSize: 11, color: 'var(--mut)' }}>{remaining < 0 ? 'kcal acima' : 'kcal restantes'}</div>
        </Ring>
        <div style={{ flex: 1, display: 'grid', gap: 12 }}>
          <MacroBar label="Proteína" value={totals.p} max={t.proteinG} color="var(--p)" />
          <MacroBar label="Hidratos" value={totals.c} max={t.carbG} color="var(--c)" />
          <MacroBar label="Gordura" value={totals.f} max={t.fatG} color="var(--f)" />
        </div>
      </div>
      <div className="between mut num" style={{ fontSize: 12, padding: '8px 4px 0' }}>
        <span>Meta {fmtInt(t.kcal)}{t.kcal !== plan.base.kcal ? ` (orçamento semanal)` : ''}</span>
        <span>Comido {fmtInt(totals.kcal)}</span>
      </div>

      <form className="row" style={{ marginTop: 14, background: 'var(--card2)', border: '1px solid var(--line2)', borderRadius: 18, padding: '6px 6px 6px 14px' }}
        onSubmit={(e) => { e.preventDefault(); openLog({ meal: currentMeal, draft: quick }); setQuick(''); }}>
        <input style={{ flex: 1, background: 'none', border: 0, outline: 'none', fontSize: 15, padding: '8px 0' }} placeholder="Escreve o que comeste…" value={quick} onChange={(e) => setQuick(e.target.value)} />
        <button type="submit" className="iconbtn solid" aria-label="Registar">+</button>
      </form>

      {(habits.length > 0 || yMeal.length > 0) && (
        <>
          <div className="sec">Costumas comer agora · {MEAL_LABEL[currentMeal]}</div>
          <div className="chips">
            {habits.map((h) => (
              <button key={h.key} className="chip" onClick={async () => {
                await addEntries(date, currentMeal, h.items, h.key.startsWith('fav:') ? { favoriteId: h.key.slice(4) } : {});
                toast(`${h.name} adicionado`);
              }}>
                {h.key.startsWith('fav:') ? '★ ' : ''}{h.name}<small className="num">{fmtInt(h.kcal)} kcal · {fmtInt(h.p)}P</small>
              </button>
            ))}
            {yMeal.length > 0 && (
              <button className="chip" onClick={async () => { await copyMeal(yesterday, currentMeal, date, currentMeal); toast(`${MEAL_LABEL[currentMeal]} de ontem copiado`); }}>
                ↻ {MEAL_LABEL[currentMeal]} de ontem<small className="num">{fmtInt(sumMacros(yMeal).kcal)} kcal</small>
              </button>
            )}
          </div>
        </>
      )}

      <div className="sec">
        Refeições
        {entries.length === 0 && yAll.length > 0 && <button onClick={async () => { const n = await copyDay(yesterday, date); toast(`${n} registos copiados de ontem`); }}>↻ Copiar dia de ontem</button>}
      </div>
      <div className="card" style={{ padding: '2px 16px' }}>
        {MEALS.map((m, idx) => {
          const list = byMeal(m);
          const tot = sumMacros(list);
          const expanded = open === m;
          return (
            <div key={m} style={{ borderBottom: idx < 3 ? '1px solid var(--line)' : 0 }}>
              <button className="between" style={{ width: '100%', padding: '13px 0', textAlign: 'left' }} onClick={() => setOpen(expanded ? null : m)}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 15 }}>{MEAL_LABEL[m]}</div>
                  <div className="mut" style={{ fontSize: 12, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 230 }}>
                    {list.length ? list.map((e) => e.name.replace(/\s*\(.*\)$/, '')).join(', ') : '—'}
                  </div>
                </div>
                {list.length ? <span className="num mut" style={{ fontSize: 14 }}>{fmtInt(tot.kcal)}</span>
                  : <span className="acc" style={{ fontSize: 13 }} onClick={(e) => { e.stopPropagation(); openLog({ meal: m }); }}>+ Adicionar</span>}
              </button>
              {expanded && (
                <div className="fade-in" style={{ paddingBottom: 12 }}>
                  {list.map((e) => (
                    <div key={e.id} className="between" style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14 }}>{e.name}</div>
                        <div className="mut" style={{ fontSize: 11, marginTop: 2 }}>{e.grams ? `${fmtInt(e.grams)} g · ` : ''}<MacroLine m={e} /></div>
                      </div>
                      <button className="iconbtn" style={{ color: 'var(--mut)', width: 28, height: 28 }} aria-label={`Apagar ${e.name}`} onClick={async () => {
                        await deleteEntry(e.id);
                        toast('Apagado');
                      }}>×</button>
                    </div>
                  ))}
                  <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <button className="btn small" onClick={() => openLog({ meal: m })}>+ Adicionar</button>
                    <button className="btn ghost small" onClick={async () => {
                      const n = await copyMeal(yesterday, m, date, m);
                      toast(n ? `${n} itens copiados de ontem` : `Ontem não registaste ${MEAL_LABEL[m].toLowerCase()}`);
                    }}>↻ De ontem</button>
                    {list.length > 0 && <button className="btn ghost small" onClick={async () => {
                      const name = prompt('Nome da refeição favorita', `${MEAL_LABEL[m]} habitual`);
                      if (!name) return;
                      const id = uid();
                      await db.favorites.add({ id, name, createdAt: Date.now(), items: list.map(({ name, grams, kcal, p, c, f, foodId }) => ({ name, grams, kcal, p, c, f, foodId })) });
                      await Promise.all(list.map((e) => db.entries.update(e.id, { favoriteId: id })));
                      toast('Guardada nas favoritas ★');
                    }}>☆ Favorita</button>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isToday && remaining > 50 && totals.kcal > 0 && (
        <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setClosing(true)}>✦ O que como agora?</button>
      )}

      <div className="sec">Atividade</div>
      <div className="card">
        <div className="between">
          <div>
            <div className="mut" style={{ fontSize: 12 }}>Passos {isToday ? 'hoje' : 'neste dia'}</div>
            <div className="num" style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-.02em', marginTop: 2 }}>
              {day.steps === null ? <span className="dim">—</span> : fmtInt(day.steps)} <span className="mut" style={{ fontSize: 13, fontWeight: 400 }}>/ {fmtInt(stepsGoal)}</span>
            </div>
          </div>
          <button className="btn ghost small" onClick={() => { setStepsVal(day.steps); setStepsEdit(true); }}>{day.steps === null ? 'Registar' : 'Editar'}</button>
        </div>
        <div className="bar" style={{ marginTop: 12 }}><i style={{ width: `${Math.min(100, ((day.steps ?? 0) / stepsGoal) * 100)}%`, background: 'var(--blue)' }} /></div>
        <div className="mut" style={{ fontSize: 12, marginTop: 10 }}>Copia o valor da app da Mi Band no fim do dia. Treino de força: 3×/semana.</div>
      </div>

      <Sheet open={stepsEdit} onClose={() => setStepsEdit(false)} title="Passos">
        <NumInput value={stepsVal} onChange={setStepsVal} suffix="passos" autoFocus ariaLabel="Passos" />
        <button className="btn" style={{ marginTop: 12 }} disabled={stepsVal === null || stepsVal > 100000} onClick={async () => {
          await setSteps(date, Math.round(stepsVal!));
          setStepsEdit(false);
          toast(stepsVal! >= stepsGoal ? 'Meta de passos cumprida 🎯' : 'Passos guardados');
        }}>Guardar</button>
      </Sheet>

      <CloseDaySheet open={closing} onClose={() => setClosing(false)} remaining={remMacros} date={date} favorites={favorites} />
    </>
  );
}

function CloseDaySheet({ open, onClose, remaining, date, favorites }: {
  open: boolean; onClose: () => void; remaining: { kcal: number; p: number; c: number; f: number }; date: string;
  favorites: { id: string; name: string; items: { name: string; kcal: number; p: number; c: number; f: number }[] }[];
}) {
  const { toast } = useApp();
  const [quick, setQuick] = useState(false);
  const meal = mealForHour(new Date().getHours());
  const suggestions = useMemo(() => {
    const favCands: Candidate[] = favorites.map((f) => ({ name: `★ ${f.name}`, items: f.items, ...sumMacros(f.items) }));
    return closeTheDay(remaining, [...favCands, ...curatedCandidates()], 4);
  }, [remaining, favorites]);
  const mainGap = remaining.p >= 20 ? 'proteína' : remaining.c >= 30 ? 'hidratos' : null;
  return (
    <Sheet open={open} onClose={onClose} title="Fechar o dia">
      <div className="card" style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
        {[['kcal', remaining.kcal, ''], ['proteína', remaining.p, 'pP'], ['hidratos', remaining.c, 'pC'], ['gordura', remaining.f, 'pF']].map(([l, v, cls]) => (
          <div key={l as string}><div className={`num ${cls}`} style={{ fontSize: 22, fontWeight: 700 }}>{fmtInt(v as number)}{l !== 'kcal' ? 'g' : ''}</div><div className="mut" style={{ fontSize: 11 }}>{l}</div></div>
        ))}
      </div>
      <div className="coach" style={{ marginTop: 12 }}>
        <div className="who">Coach</div>
        <p>{mainGap ? `Falta-te sobretudo ${mainGap}. ` : ''}{suggestions.length ? 'Uma destas opções aproxima-te das metas sem passar das calorias.' : 'Já estás muito perto das metas — se tiveres fome, escolhe algo leve e rico em proteína.'}</p>
      </div>
      <div className="sec">Sugestões</div>
      {suggestions.map((s) => (
        <div key={s.name} className="card between" style={{ padding: '12px 14px', marginTop: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14 }}>{s.name}</div>
            <div className="mut" style={{ fontSize: 11, marginTop: 3 }}><MacroLine m={s} /></div>
            <div className="dim" style={{ fontSize: 11, marginTop: 2 }}>{scaledItems(s).map((i) => (i.grams ? `${fmtInt(i.grams)} g ${i.name.split(' (')[0].toLowerCase()}` : i.name)).join(' + ')}</div>
          </div>
          <button className="iconbtn" aria-label={`Adicionar ${s.name}`} onClick={async () => {
            await addEntries(date, meal, scaledItems(s));
            toast(`${s.name.replace('★ ', '')} adicionado`);
            onClose();
          }}>+</button>
        </div>
      ))}
      <button className="card between" style={{ width: '100%', marginTop: 8, padding: '12px 14px', textAlign: 'left' }} onClick={() => setQuick(!quick)}>
        <div><div style={{ fontSize: 14 }}>Registo rápido</div><div className="mut" style={{ fontSize: 11, marginTop: 3 }}>Só calorias e macros, sem alimentos</div></div>
        <span className="iconbtn">⚡</span>
      </button>
      {quick && <div style={{ marginTop: 12 }}><QuickMacros date={date} meal={meal} onDone={onClose} /></div>}
    </Sheet>
  );
}
