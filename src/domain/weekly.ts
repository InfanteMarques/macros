import { fmtDec } from '../lib/format';

export interface WeekInput {
  avgKcal: number;
  kcalTarget: number;
  avgProtein: number;
  proteinTarget: number;
  daysLogged: number;
  /** change in trend weight over the week (negative = loss) */
  trendDeltaKg: number;
  weightKg: number;
  waistDeltaCm: number | null;
  /** consecutive weeks with < 0.1 kg trend loss, including this one */
  stalledWeeks: number;
}

export interface Verdict { tone: 'good' | 'warn' | 'info'; text: string; adjustKcal: number }

export function weeklyVerdict(w: WeekInput): Verdict {
  if (w.daysLogged < 4) {
    return { tone: 'info', adjustKcal: 0, text: `Registaste ${w.daysLogged} de 7 dias. Com pelo menos 4 dias registados consigo avaliar a semana com rigor.` };
  }
  const ratePct = (-w.trendDeltaKg / w.weightKg) * 100;
  const adherent = Math.abs(w.avgKcal - w.kcalTarget) <= w.kcalTarget * 0.1;
  const lost = fmtDec(Math.abs(w.trendDeltaKg));
  let v: Verdict;
  if (ratePct > 1.0) {
    v = { tone: 'warn', adjustKcal: 150, text: `Perdeste ${lost} kg esta semana: rápido demais, o que arrisca massa muscular. Sugiro subir 150 kcal por dia.` };
  } else if (w.stalledWeeks >= 3 && adherent) {
    v = { tone: 'warn', adjustKcal: -150, text: `O peso está estável há ${w.stalledWeeks} semanas apesar de cumprires a meta. O teu gasto baixou: sugiro descer 150 kcal por dia.` };
  } else if (Math.abs(w.trendDeltaKg) < 0.1 && w.waistDeltaCm !== null && w.waistDeltaCm <= -0.5) {
    v = { tone: 'good', adjustKcal: 0, text: `O peso não mexeu, mas a cintura desceu ${fmtDec(-w.waistDeltaCm)} cm. Estás a perder gordura e a reter água — mantém o plano.` };
  } else if (w.trendDeltaKg > 0.2 && !adherent) {
    v = { tone: 'info', adjustKcal: 0, text: `A tendência subiu ${lost} kg e a média ficou longe da meta. Foca-te em cumprir as calorias esta semana antes de mudarmos algo.` };
  } else if (ratePct >= 0.4) {
    v = { tone: 'good', adjustKcal: 0, text: `Perdeste ${lost} kg, mesmo no ritmo certo. Mantemos a meta.` };
  } else if (!adherent) {
    v = { tone: 'info', adjustKcal: 0, text: `Progresso lento e a média ficou ${w.avgKcal > w.kcalTarget ? 'acima' : 'abaixo'} da meta. Tenta aproximar-te mais das calorias diárias.` };
  } else {
    v = { tone: 'info', adjustKcal: 0, text: `Progresso lento mas consistente. Uma semana não chega para concluir — damos mais tempo antes de ajustar.` };
  }
  if (w.avgProtein < w.proteinTarget * 0.9) {
    v.text += ` A proteína ficou em ${Math.round(w.avgProtein)} g de ${w.proteinTarget} g: sobe-a para proteger o músculo.`;
  }
  return v;
}
