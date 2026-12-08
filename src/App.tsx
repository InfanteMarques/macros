import { TabBar } from './components/TabBar';
import { Toast } from './components/ui';
import { useProfile } from './data/hooks';
import { AppProvider, useApp } from './lib/ctx';
import { Onboarding } from './screens/Onboarding';
import { Profile } from './screens/Profile';
import { Today } from './screens/Today';
import { Log } from './screens/Log';
import { Progress } from './screens/Progress';

function Shell() {
  const profile = useProfile();
  const { tab, setTab, toastMsg } = useApp();
  if (profile === 'loading') return <div className="app" />;
  if (!profile) return <Onboarding />;
  return (
    <div className="app">
      <main className="scroll" key={tab}>
        <div className="fade-in">
          {tab === 'hoje' && <Today profile={profile} />}
          {tab === 'registar' && <Log profile={profile} />}
          {tab === 'progresso' && <Progress profile={profile} />}
          {tab === 'perfil' && <Profile profile={profile} />}
        </div>
      </main>
      <TabBar tab={tab} onChange={setTab} />
      <Toast msg={toastMsg} />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
