import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, setWaist, setWeight, type StoredProfile } from '../data/db';
import { kcalByDate, useDay } from '../data/hooks';
import { adaptiveTdee, trendWeights, floorKcal, trendAt as trendOn, canApplyAdjust } from '../domain/coach';
import { weeklyVerdict } from '../domain/weekly';
import { weekStart } from '../domain/suggest';
import { LineChart } from '../components/LineChart';
import { NumInput, Sheet } from '../components/ui';
import { useApp } from '../lib/ctx';
import { addDays, daysBetween, fmtDec, fmtInt, fmtSigned, fmtShortDate, todayISO } from '../lib/format';

const DOW = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

export function Progress({ profile }: { profile: StoredProfile }) {
  const { toast } = useApp();
  const today = todayISO();
  const day = useDay(profile, today);
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [], []);
  const waist = useLiveQuery(() => db.waist.orderBy('date').toArray(), [], []);
  const entries = useLiveQuery(() => db.entries.where('date').between(addDays(today, -42), today, true, true).toArray(), [today], []);
  const budgetRow = useLiveQuery(() => db.budgets.get(weekStart(today)), [today]);
  const [sheet, setSheet] = useState<'peso' | 'cintura' | null>(null);
  const [val, setVal] = useState<number | null>(null);
  const [budgetDay, setBudgetDay] = useState<string | null>(null);
  const [budgetVal, setBudgetVal] = useState<number | null>(null);

  const trend = useMemo(() => trendWeights(weights), [weights]);
  const trendAt = (d: string) => trendOn(trend, d);
  const kcalDay = useMemo(() => kcalByDate(entries), [entries]);
  const protDay = useMemo(() => { const o: Record<string, number> = {}; for (const e of entries) o[e.date] = (o[e.date] ?? 0) + e.p; return o; }, [entries]);

  if (!day) return null;
  const plan = day.plan;
  const adjustable = canApplyAdjust(profile.tdeeUpdatedAt, today);
  const latestTrend = trend.length ? trend[trend.length - 1].kg : profile.weightKg;
  const firstW = weights[0]?.kg ?? profile.weightKg;
  const lastWaist = waist[waist.length - 1];
  const weeks = weights.length ? Math.max(1, Math.ceil(daysBetween(weights[0].date, today) / 7)) : 0;

  // weekly summary: last 7 days ending yesterday
  const end = addDays(today, -1), start = addDays(today, -7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const logged = week.filter((d) => kcalDay[d] !== undefined);
  const avgKcal = logged.length ? logged.reduce((s, d) => s + kcalDay[d], 0) / logged.length : 0;
  const avgProt = logged.length ? logged.reduce((s, d) => s + (protDay[d] ?? 0), 0) / logged.length : 0;
  const tEnd = trendAt(end), tStart = trendAt(addDays(start, -1));
  const trendDelta = tEnd !== null && tStart !== null ? tEnd - tStart : 0;
  const waistIn = waist.filter((w) => w.date >= start && w.date <= end);
  const waistBefore = waist.filter((w) => w.date < start);
  const waistDelta = waistIn.length && waistBefore.length ? waistIn[waistIn.length - 1].cm - waistBefore[waistBefore.length - 1].cm : null;
  let stalled = 0;
  for (let k = 0; k < 8; k++) {
    const a = trendAt(addDays(end, -7 * (k + 1))), b = trendAt(addDays(end, -7 * k));
    if (a === null || b === null || a - b >= 0.1) break;
    stalled++;
  }
  const verdict = weeklyVerdict({ avgKcal, kcalTarget: plan.base.kcal, avgProtein: avgProt, proteinTarget: plan.base.proteinG, daysLogged: logged.length, trendDeltaKg: trendDelta, weightKg: latestTrend, waistDeltaCm: waistDelta, stalledWeeks: stalled });

  // adaptive TDEE over last 28 days ending yesterday
  const win = Array.from({ length: 28 }, (_, i) => addDays(end, -27 + i)).filter((d) => trendAt(d) !== null);
  const adaptive = adaptiveTdee(win.map((d) => ({ date: d, kcal: kcalDay[d] ?? null, trendKg: trendAt(d)! })), weights.filter((w) => w.date >= (win[0] ?? today) && w.date <= end).length);
  const maxBar = Math.max(plan.base.kcal * 1.3, ...week.map((d) => kcalDay[d] ?? 0));

  async function saveVal() {
    if (val === null) return;
    if (sheet === 'peso') {
      await setWeight(today, val);
      await db.profile.update('me', { weightKg: val });
      toast('Pesagem guardada');
    } else {
      await setWaist(today, val);
      toast('Cintura guardada');
    }
    setSheet(null);
  }

  return (
    <>
      <div className="hdr"><h1>Progresso</h1><div className="side">{weeks ? `${weeks} ${weeks === 1 ? 'semana' : 'semanas'}` : ''}</div></div>

      <div className="card">
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="mut" style={{ fontSize: 11 }}>Peso (tendência)</div>
            <div className="num" style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-.03em' }}>{fmtDec(latestTrend)} <span className="mut" style={{ fontSize: 15, fontWeight: 400 }}>kg</span></div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="num" style={{ color: latestTrend <= firstW ? 'var(--p)' : 'var(--f)', fontSize: 14 }}>{fmtSigned(latestTrend - firstW)} kg</div>
            <button className="btn small" style={{ marginTop: 8 }} onClick={() => { setVal(weights[weights.length - 1]?.kg ?? profile.weightKg); setSheet('peso'); }}>+ Pesagem</button>
          </div>
        </div>
        <LineChart raw={weights.slice(-60).map((w) => ({ date: w.date, v: w.kg }))} trend={trend.slice(-60).map((t) => ({ date: t.date, v: t.kg }))} />
        <div className="dim" style={{ fontSize: 11 }}>Pontos = pesagens · linha = tendência real (ignora oscilações de água)</div>
      </div>

      <div className="grid2" style={{ marginTop: 10 }}>
        <button className="card stat" style={{ textAlign: 'left' }} onClick={() => { setVal(lastWaist?.cm ?? null); setSheet('cintura'); }}>
          <div className="l">Cintura</div>
          <div className="v num">{lastWaist ? `${fmtDec(lastWaist.cm)} cm` : '—'}</div>
          <div className="d" style={{ color: waist.length > 1 && lastWaist.cm <= waist[0].cm ? 'var(--p)' : 'var(--acc)' }}>{waist.length > 1 ? `${fmtSigned(lastWaist.cm - waist[0].cm)} cm` : '+ registar'}</div>
        </button>
        <div className="card stat" style={{ marginTop: 0 }}>
          <div className="l">{plan.tdeeSource === 'adaptive' ? 'Gasto real medido' : 'Gasto estimado'}</div>
          <div className="v num">{fmtInt(plan.tdee)}</div>
          <div className="d mut">kcal / dia</div>
        </div>
      </div>
      {waist.length > 1 && <div className="card" style={{ marginTop: 10 }}><LineChart raw={waist.map((w) => ({ date: w.date, v: w.cm }))} unit="cm" height={80} /></div>}

      {adjustable && adaptive !== null && Math.abs(adaptive - plan.tdee) >= 75 && (
        <div className="coach" style={{ marginTop: 12 }}>
          <div className="who">Gasto real calculado</div>
          <p>Com base nas últimas semanas de registos e na tendência do peso, o teu gasto real é ~<b className="num">{fmtInt(adaptive)} kcal</b> (a app estava a usar {fmtInt(plan.tdee)}).</p>
          <button className="btn small" style={{ marginTop: 10 }} onClick={async () => {
            await db.profile.update('me', { tdeeOverride: Math.round(adaptive), tdeeUpdatedAt: today });
            toast('Meta atualizada');
          }}>Atualizar meta</button>
        </div>
      )}

      <div className="coach" style={{ marginTop: 12 }}>
        <div className="who">Resumo da semana · {fmtShortDate(start)}–{fmtShortDate(end)}</div>
        <p>
          {logged.length > 0 && <>Média de <b className="num">{fmtInt(avgKcal)} kcal</b> e <b className="num">{fmtInt(avgProt)} g</b> de proteína em {logged.length} de 7 dias. </>}
          {verdict.text}
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', height: 76, marginTop: 12 }}>
          {week.map((d, i) => {
            const k = kcalDay[d];
            const h = k ? Math.max(6, (k / maxBar) * 60) : 6;
            const ok = k !== undefined && Math.abs(k - plan.base.kcal) <= plan.base.kcal * 0.1;
            const dow = (new Date(d + 'T12:00').getDay() + 6) % 7;
            return (
              <div key={d} style={{ width: 30, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, fontSize: 10, color: 'var(--mut)' }}>
                <i style={{ display: 'block', width: '100%', height: h, borderRadius: 7, background: k === undefined ? '#2a2a30' : ok ? 'var(--acc)' : k > plan.base.kcal ? 'var(--c)' : 'var(--acc2)', transition: `height .6s ${i * 0.05}s` }} />
                {DOW[dow]}
              </div>
            );
          })}
        </div>
        {verdict.adjustKcal !== 0 && !adjustable && <p className="dim" style={{ fontSize: 12, marginTop: 10 }}>Meta ajustada recentemente — espera uma semana de dados antes de mexer outra vez.</p>}
        {verdict.adjustKcal !== 0 && adjustable && (
          <button className="btn small" style={{ marginTop: 12 }} onClick={async () => {
            await db.profile.update('me', { tdeeOverride: Math.round(plan.tdee + verdict.adjustKcal), tdeeUpdatedAt: today });
            toast(`Meta ajustada ${verdict.adjustKcal > 0 ? '+' : ''}${verdict.adjustKcal} kcal`);
          }}>Aplicar ajuste ({verdict.adjustKcal > 0 ? '+' : ''}{verdict.adjustKcal} kcal/dia)</button>
        )}
      </div>

      <div className="sec">Orçamento semanal<span className="dim" style={{ textTransform: 'none', letterSpacing: 0 }}>{fmtInt(plan.base.kcal * 7)} kcal</span></div>
      <div className="card list" style={{ padding: '2px 16px' }}>
        {plan.days.map((d) => {
          const past = d < today;
          const ov = budgetRow?.dayKcal?.[d];
          return (
            <button key={d} className="item" style={{ width: '100%', textAlign: 'left', opacity: past ? 0.55 : 1 }} disabled={past} onClick={() => { setBudgetDay(d); setBudgetVal(Math.round(plan.budget[d])); }}>
              <div>{d === today ? 'Hoje' : fmtShortDate(d)}<small>{past ? `comido: ${kcalDay[d] !== undefined ? fmtInt(kcalDay[d]) : '—'}` : ov !== undefined ? 'planeado por ti' : 'automático'}</small></div>
              <span className="num" style={{ color: ov !== undefined ? 'var(--acc)' : undefined }}>{fmtInt(plan.budget[d])}</span>
            </button>
          );
        })}
      </div>
      <p className="dim" style={{ fontSize: 12, marginTop: 8, lineHeight: 1.5 }}>Vais jantar fora no sábado? Dá mais calorias a esse dia e os outros ajustam-se sozinhos. A proteína mantém-se igual todos os dias.</p>

      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'peso' ? 'Pesagem de hoje' : 'Cintura'}>
        <NumInput value={val} onChange={setVal} suffix={sheet === 'peso' ? 'kg' : 'cm'} autoFocus ariaLabel={sheet === 'peso' ? 'Peso' : 'Cintura'} />
        <p className="mut" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>{sheet === 'peso' ? 'De manhã, depois da casa de banho e antes de comer. Pesa-te 4+ vezes por semana para o ajuste automático funcionar.' : 'À altura do umbigo, de manhã, sem apertar a fita.'}</p>
        <button className="btn" style={{ marginTop: 12 }} disabled={val === null || val <= 0 || (sheet === 'peso' ? val < 35 || val > 300 : val < 40 || val > 200)} onClick={saveVal}>Guardar</button>
      </Sheet>

      <Sheet open={!!budgetDay} onClose={() => setBudgetDay(null)} title={budgetDay ? `Calorias para ${budgetDay === today ? 'hoje' : fmtShortDate(budgetDay)}` : ''}>
        <NumInput value={budgetVal} onChange={setBudgetVal} suffix="kcal" autoFocus ariaLabel="Calorias do dia" />
        <p className="mut" style={{ fontSize: 12, marginTop: 10 }}>Mínimo seguro: {fmtInt(floorKcal(profile.sex))} kcal. Os restantes dias da semana compensam.</p>
        <button className="btn" style={{ marginTop: 12 }} disabled={budgetVal === null || budgetVal < floorKcal(profile.sex)} onClick={async () => {
          const ws = weekStart(today);
          const cur = (await db.budgets.get(ws))?.dayKcal ?? {};
          await db.budgets.put({ weekStart: ws, dayKcal: { ...cur, [budgetDay!]: budgetVal! } });
          setBudgetDay(null);
          toast('Orçamento atualizado');
        }}>Guardar</button>
        {budgetDay && budgetRow?.dayKcal?.[budgetDay] !== undefined && (
          <button className="btn ghost" style={{ marginTop: 8 }} onClick={async () => {
            const ws = weekStart(today);
            const cur = { ...((await db.budgets.get(ws))?.dayKcal ?? {}) };
            delete cur[budgetDay];
            await db.budgets.put({ weekStart: ws, dayKcal: cur });
            setBudgetDay(null);
          }}>Repor automático</button>
        )}
      </Sheet>
    </>
  );
}
