import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Tab } from '../components/TabBar';
import type { Meal } from '../data/db';
import { rolloverDate, todayISO } from './format';
import { mealForHour } from '../domain/suggest';

interface Ctx {
  tab: Tab;
  setTab: (t: Tab) => void;
  date: string;
  setDate: (d: string) => void;
  meal: Meal;
  setMeal: (m: Meal) => void;
  draft: string;
  setDraft: (s: string) => void;
  openLog: (opts?: { meal?: Meal; draft?: string; mode?: LogMode }) => void;
  logMode: LogMode;
  setLogMode: (m: LogMode) => void;
  toast: (msg: string) => void;
  toastMsg: string | null;
}
export type LogMode = 'escrever' | 'favoritas' | 'pesquisar' | 'codigo';

const C = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>('hoje');
  const [date, setDate] = useState(todayISO());
  const [meal, setMeal] = useState<Meal>(mealForHour(new Date().getHours()));
  const [draft, setDraft] = useState('');
  const [logMode, setLogMode] = useState<LogMode>('escrever');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const timer = useRef<number>();
  const lastToday = useRef(todayISO());
  useEffect(() => {
    const onWake = () => {
      const now = todayISO();
      setDate((d) => rolloverDate(d, lastToday.current, now));
      if (lastToday.current !== now) setMeal(mealForHour(new Date().getHours()));
      lastToday.current = now;
    };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    return () => { document.removeEventListener('visibilitychange', onWake); window.removeEventListener('focus', onWake); };
  }, []);
  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);
  const openLog: Ctx['openLog'] = (o = {}) => {
    if (o.meal) setMeal(o.meal);
    if (o.draft !== undefined) setDraft(o.draft);
    setLogMode(o.mode ?? 'escrever');
    setTab('registar');
  };
  return (
    <C.Provider value={{ tab, setTab, date, setDate, meal, setMeal, draft, setDraft, openLog, logMode, setLogMode, toast, toastMsg }}>
      {children}
    </C.Provider>
  );
}
