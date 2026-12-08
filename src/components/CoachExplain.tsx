import { bmr, referenceWeight, stepsRecommendation, ACTIVITY_LABEL, type Profile } from '../domain/coach';
import type { Plan } from '../domain/plan';
import { fmtDec, fmtInt } from '../lib/format';

export function TargetsGrid({ plan }: { plan: Plan }) {
  const t = plan.base;
  return (
    <div className="grid2">
      <div className="card stat"><div className="l">Calorias / dia</div><div className="v num">{fmtInt(t.kcal)}</div><div className="d mut">gasto {fmtInt(plan.tdee)} kcal</div></div>
      <div className="card stat" style={{ marginTop: 0 }}><div className="l">Proteína</div><div className="v num pP">{t.proteinG} g</div><div className="d mut">prioridade nº 1</div></div>
      <div className="card stat" style={{ marginTop: 0 }}><div className="l">Hidratos</div><div className="v num pC">{t.carbG} g</div><div className="d mut">energia para treinar</div></div>
      <div className="card stat" style={{ marginTop: 0 }}><div className="l">Gordura</div><div className="v num pF">{t.fatG} g</div><div className="d mut">hormonas e saciedade</div></div>
    </div>
  );
}

export function CoachExplain({ profile, plan }: { profile: Profile; plan: Plan }) {
  const t = plan.base;
  const ref = referenceWeight(profile);
  const weeklyLoss = (profile.weightKg * profile.lossRatePct) / 100;
  const steps = stepsRecommendation(plan.avgSteps);
  return (
    <div className="coach">
      <div className="who">Porquê estes números</div>
      <p>O teu metabolismo em repouso ronda <b className="num">{fmtInt(bmr(profile))} kcal</b> (fórmula Mifflin-St Jeor). Com a tua atividade ({ACTIVITY_LABEL[profile.activity].label.toLowerCase()}) e cerca de <b className="num">{fmtInt(plan.avgSteps)}</b> passos por dia, gastas ~<b className="num">{fmtInt(plan.tdee)} kcal</b>{plan.tdeeSource === 'adaptive' ? ' — valor medido a partir da tua evolução real' : ''}.</p>
      <p>Para perder ~<b className="num">{fmtDec(weeklyLoss)} kg/semana</b> ({fmtDec(profile.lossRatePct)}% do peso — rápido o suficiente para motivar, lento o suficiente para preservar músculo) comes <b className="num">{fmtInt(t.kcal)} kcal</b>.</p>
      <p>Proteína a <b>2 g/kg</b>{ref < profile.weightKg ? ` do peso de referência (${fmtDec(ref)} kg)` : ''}: é o que mais protege o músculo em défice e a que mais sacia. Gordura com mínimo saudável, o resto em hidratos.</p>
      {t.floored && <p style={{ color: 'var(--warn)' }}>As calorias foram limitadas a um mínimo seguro. Considera aumentar os passos em vez de comer menos.</p>}
      <p><b>Atividade:</b> meta de <b className="num">{fmtInt(steps)}</b> passos/dia (sobe 1 000 de cada vez até 10 000) e <b>3 treinos de força</b> por semana, corpo inteiro. O treino de força é o sinal que diz ao corpo para manter o músculo enquanto perdes gordura.</p>
    </div>
  );
}

export const DISCLAIMER = 'Estas recomendações são educativas e baseadas em evidência científica, mas não substituem um médico ou nutricionista. Se tens alguma condição de saúde, estás grávida ou tens historial de distúrbios alimentares, procura acompanhamento profissional.';
