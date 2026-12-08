import { useRef, useState } from 'react';
import { db, setWeight, type StoredProfile } from '../data/db';
import { useDay } from '../data/hooks';
import { exportBackup, importBackup } from '../data/backup';
import { ACTIVITY_LABEL, type Activity } from '../domain/coach';
import { CoachExplain, TargetsGrid, DISCLAIMER } from '../components/CoachExplain';
import { NumInput, Sheet } from '../components/ui';
import { useApp } from '../lib/ctx';
import { fmtDec, todayISO } from '../lib/format';

const RATES = [0.5, 0.6, 0.75];

export function Profile({ profile }: { profile: StoredProfile }) {
  const { toast } = useApp();
  const day = useDay(profile, todayISO());
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState(profile);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = async (patch: Partial<StoredProfile>) => { await db.profile.update('me', patch); };

  async function doExport() {
    const json = await exportBackup();
    const name = `macros-backup-${todayISO()}.json`;
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Backup Macros' }); return; } catch { /* fall back */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function doImport(f: File) {
    if (!confirm('Restaurar este backup substitui todos os dados atuais. Continuar?')) return;
    const r = await importBackup(await f.text());
    toast(r.ok ? 'Backup restaurado' : r.error);
  }

  async function resetAll() {
    if (!confirm('Apagar todos os dados da app? Isto não pode ser desfeito.')) return;
    await db.delete();
    location.reload();
  }

  return (
    <>
      <div className="hdr"><h1>Perfil</h1></div>
      <div className="card between">
        <div>
          <div style={{ fontSize: 17, fontWeight: 600 }}>{profile.sex === 'm' ? 'Masculino' : 'Feminino'} · {profile.age} anos</div>
          <div className="mut" style={{ fontSize: 13, marginTop: 4 }}>{profile.heightCm} cm · {fmtDec(profile.weightKg)} kg · {ACTIVITY_LABEL[profile.activity].label}</div>
        </div>
        <button className="btn ghost small" onClick={() => { setForm(profile); setEdit(true); }}>Editar</button>
      </div>

      <div className="sec">Ritmo de perda</div>
      <div className="seg">
        {RATES.map((r) => (
          <button key={r} className={profile.lossRatePct === r ? 'on' : ''} onClick={() => save({ lossRatePct: r })}>
            {fmtDec(r, r === 0.75 ? 2 : 1)}%/sem
          </button>
        ))}
      </div>
      <p className="dim" style={{ fontSize: 12, marginTop: 8, lineHeight: 1.5 }}>0,5% preserva mais músculo · 0,75% é mais rápido mas exige mais disciplina.</p>

      {day && (
        <>
          <div className="sec">As tuas metas</div>
          <TargetsGrid plan={day.plan} />
          {day.plan.tdeeSource === 'adaptive' && (
            <div className="between" style={{ marginTop: 10, fontSize: 13 }}>
              <span className="mut">Gasto medido pela tua evolução real.</span>
              <button className="link" onClick={() => save({ tdeeOverride: null })}>Usar fórmula</button>
            </div>
          )}
          <div style={{ height: 12 }} />
          <CoachExplain profile={profile} plan={day.plan} />
        </>
      )}

      <div className="sec">Dados</div>
      <div className="card list" style={{ padding: '2px 16px' }}>
        <button className="item" style={{ width: '100%', textAlign: 'left' }} onClick={doExport}>
          <div>Exportar backup<small>Guarda um ficheiro com todos os teus dados</small></div><span className="acc">↗</span>
        </button>
        <button className="item" style={{ width: '100%', textAlign: 'left' }} onClick={() => fileRef.current?.click()}>
          <div>Restaurar backup<small>Substitui os dados atuais</small></div><span className="acc">↙</span>
        </button>
        <button className="item" style={{ width: '100%', textAlign: 'left' }} onClick={resetAll}>
          <div style={{ color: 'var(--f)' }}>Apagar todos os dados</div>
        </button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ''; }} />
      <p className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginTop: 18 }}>Os teus dados ficam apenas neste telemóvel. Faz um backup de vez em quando.</p>
      <p className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginTop: 10 }}>{DISCLAIMER}</p>

      <Sheet open={edit} onClose={() => setEdit(false)} title="Editar perfil">
        <div style={{ display: 'grid', gap: 12 }}>
          <div className="seg">
            {(['m', 'f'] as const).map((s) => <button key={s} className={form.sex === s ? 'on' : ''} onClick={() => setForm({ ...form, sex: s })}>{s === 'm' ? 'Masculino' : 'Feminino'}</button>)}
          </div>
          <label className="mut" style={{ fontSize: 12 }}>Idade<NumInput value={form.age} onChange={(n) => setForm({ ...form, age: n ?? 0 })} suffix="anos" /></label>
          <label className="mut" style={{ fontSize: 12 }}>Altura<NumInput value={form.heightCm} onChange={(n) => setForm({ ...form, heightCm: n ?? 0 })} suffix="cm" /></label>
          <label className="mut" style={{ fontSize: 12 }}>Peso atual<NumInput value={form.weightKg} onChange={(n) => setForm({ ...form, weightKg: n ?? 0 })} suffix="kg" /></label>
          <label className="mut" style={{ fontSize: 12 }}>Treinos por semana
            <select className="input" value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value as Activity })}>
              {(Object.keys(ACTIVITY_LABEL) as Activity[]).map((a) => <option key={a} value={a}>{ACTIVITY_LABEL[a].label}</option>)}
            </select>
          </label>
          <button className="btn" disabled={!(form.age >= 16 && form.age <= 90 && form.heightCm >= 130 && form.heightCm <= 230 && form.weightKg >= 35 && form.weightKg <= 300)}
            onClick={async () => {
              const { id: _id, ...rest } = form;
              await save(rest);
              if (form.weightKg !== profile.weightKg) await setWeight(todayISO(), form.weightKg);
              setEdit(false);
              toast('Perfil atualizado');
            }}>Guardar</button>
        </div>
      </Sheet>
    </>
  );
}
