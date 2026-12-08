import { useState } from 'react';
import { db, setWeight } from '../data/db';
import { ACTIVITY_LABEL, type Activity, type Sex, type Profile } from '../domain/coach';
import { computePlan } from '../domain/plan';
import { NumInput } from '../components/ui';
import { CoachExplain, TargetsGrid, DISCLAIMER } from '../components/CoachExplain';
import { todayISO } from '../lib/format';

const STEPS = ['inicio', 'sexo', 'idade', 'altura', 'peso', 'atividade', 'passos', 'resultado'] as const;

export function Onboarding() {
  const [i, setI] = useState(0);
  const [sex, setSex] = useState<Sex | null>(null);
  const [age, setAge] = useState<number | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [weight, setW] = useState<number | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [steps, setSteps] = useState<number | null>(null);
  const step = STEPS[i];

  const valid = {
    inicio: true, sexo: !!sex, idade: !!age && age >= 16 && age <= 90, altura: !!height && height >= 130 && height <= 230,
    peso: !!weight && weight >= 35 && weight <= 300, atividade: !!activity, passos: steps === null || (steps >= 0 && steps <= 50000), resultado: true,
  }[step];

  const profile: Profile | null = sex && age && height && weight && activity
    ? { sex, age, heightCm: height, weightKg: weight, activity, lossRatePct: 0.6, stepsGoal: steps ?? 7000 } : null;

  async function finish() {
    if (!profile) return;
    await db.profile.put({ ...profile, id: 'me', createdAt: Date.now(), tdeeOverride: null });
    await setWeight(todayISO(), profile.weightKg);
    try { await navigator.storage?.persist?.(); } catch { /* ignore */ }
  }

  const title: Record<typeof step, string> = {
    inicio: '', sexo: 'Qual é o teu sexo?', idade: 'Que idade tens?', altura: 'Qual é a tua altura?', peso: 'Quanto pesas hoje?',
    atividade: 'Quantas vezes treinas por semana?', passos: 'Quantos passos dás num dia normal?', resultado: 'O teu plano',
  };
  const hint: Partial<Record<typeof step, string>> = {
    sexo: 'Usado na fórmula do metabolismo.', idade: 'O metabolismo baixa ligeiramente com a idade.', peso: 'De manhã, em jejum, é o mais fiável.',
    atividade: 'Conta só treino a sério (ginásio, corrida, desporto). Os passos vêm a seguir.', passos: 'Vê a média dos últimos 7 dias na app da Mi Band. Podes deixar em branco.',
  };

  return (
    <div className="app">
      <main className="scroll fade-in" key={step} style={{ paddingBottom: 'calc(var(--sb) + 120px)' }}>
        {i > 0 && (
          <div className="row" style={{ marginBottom: 26 }}>
            <button className="iconbtn" onClick={() => setI(i - 1)} aria-label="Voltar">‹</button>
            <div className="bar" style={{ flex: 1 }}><i style={{ width: `${(i / (STEPS.length - 1)) * 100}%`, background: 'var(--acc)' }} /></div>
          </div>
        )}
        {step === 'inicio' && (
          <div style={{ paddingTop: '18vh' }}>
            <div style={{ fontSize: 13, color: 'var(--acc)', letterSpacing: '.12em', textTransform: 'uppercase', marginBottom: 14 }}>Macros</div>
            <h1 style={{ fontSize: 40, lineHeight: 1.05, letterSpacing: '-.035em', fontWeight: 700 }}>Perde gordura.<br /><span className="mut">Mantém o músculo.</span></h1>
            <p className="mut" style={{ marginTop: 18, fontSize: 16, lineHeight: 1.5 }}>Seis perguntas rápidas e calculo as tuas calorias, macros e meta de atividade — como um nutricionista e um treinador fariam.</p>
          </div>
        )}
        {step !== 'inicio' && step !== 'resultado' && (
          <>
            <h1 style={{ fontSize: 30, letterSpacing: '-.03em', lineHeight: 1.15 }}>{title[step]}</h1>
            {hint[step] && <p className="mut" style={{ marginTop: 8, fontSize: 14 }}>{hint[step]}</p>}
            <div style={{ marginTop: 26 }}>
              {step === 'sexo' && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {(['m', 'f'] as Sex[]).map((s) => (
                    <button key={s} className="card" style={{ textAlign: 'left', borderColor: sex === s ? 'var(--acc)' : undefined, fontSize: 17 }} onClick={() => { setSex(s); setI(i + 1); }}>
                      {s === 'm' ? 'Masculino' : 'Feminino'}
                    </button>
                  ))}
                </div>
              )}
              {step === 'idade' && <NumInput value={age} onChange={setAge} suffix="anos" autoFocus ariaLabel="Idade" />}
              {step === 'altura' && <NumInput value={height} onChange={setHeight} suffix="cm" autoFocus ariaLabel="Altura" />}
              {step === 'peso' && <NumInput value={weight} onChange={setW} suffix="kg" autoFocus ariaLabel="Peso" />}
              {step === 'passos' && <NumInput value={steps} onChange={setSteps} suffix="passos" placeholder="ex. 7000" autoFocus ariaLabel="Passos" />}
              {step === 'atividade' && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {(Object.keys(ACTIVITY_LABEL) as Activity[]).map((a) => (
                    <button key={a} className="card" style={{ textAlign: 'left', borderColor: activity === a ? 'var(--acc)' : undefined, margin: 0 }} onClick={() => { setActivity(a); setI(i + 1); }}>
                      <div style={{ fontSize: 16 }}>{ACTIVITY_LABEL[a].label}</div>
                      <div className="mut" style={{ fontSize: 13, marginTop: 3 }}>{ACTIVITY_LABEL[a].hint}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
        {step === 'resultado' && profile && (() => {
          const plan = computePlan({ profile, steps: steps ? [steps] : [], weekKcal: {}, overrides: {}, date: todayISO(), today: todayISO() });
          return (
            <>
              <h1 style={{ fontSize: 30, letterSpacing: '-.03em' }}>O teu plano</h1>
              <p className="mut" style={{ margin: '8px 0 18px', fontSize: 14 }}>Ajusta-se sozinho à medida que registas o peso.</p>
              <TargetsGrid plan={plan} />
              <div style={{ height: 12 }} />
              <CoachExplain profile={profile} plan={plan} />
              <p className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginTop: 14 }}>{DISCLAIMER}</p>
            </>
          );
        })()}
      </main>
      {step !== 'sexo' && step !== 'atividade' && (
        <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 520, padding: '14px 18px calc(var(--sb) + 18px)', background: 'linear-gradient(transparent, var(--bg) 30%)' }}>
          <button className="btn" disabled={!valid} onClick={() => (step === 'resultado' ? finish() : setI(i + 1))}>
            {step === 'inicio' ? 'Começar' : step === 'resultado' ? 'Vamos a isto' : step === 'passos' && steps === null ? 'Saltar' : 'Continuar'}
          </button>
        </div>
      )}
    </div>
  );
}
