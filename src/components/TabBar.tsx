export type Tab = 'hoje' | 'registar' | 'progresso' | 'perfil';

const icons: Record<Tab, JSX.Element> = {
  hoje: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" strokeLinecap="round" strokeWidth="3" /></svg>,
  registar: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><path d="M12 8v8M8 12h8" /></svg>,
  progresso: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 18l5-6 4 3 7-9" /><path d="M4 21h16" /></svg>,
  perfil: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" strokeLinecap="round" /></svg>,
};
const labels: Record<Tab, string> = { hoje: 'Hoje', registar: 'Registar', progresso: 'Progresso', perfil: 'Perfil' };

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="tabs">
      {(Object.keys(labels) as Tab[]).map((t) => (
        <button key={t} className={t === tab ? 'on' : ''} onClick={() => onChange(t)} aria-label={labels[t]}>
          {icons[t]}
          {labels[t]}
        </button>
      ))}
    </nav>
  );
}
