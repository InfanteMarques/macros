import { useState } from 'react';
import { TabBar, type Tab } from './components/TabBar';

export function App() {
  const [tab, setTab] = useState<Tab>('hoje');
  return (
    <div className="app">
      <main className="scroll">
        <div className="hdr"><h1>{tab}</h1></div>
      </main>
      <TabBar tab={tab} onChange={setTab} />
    </div>
  );
}
