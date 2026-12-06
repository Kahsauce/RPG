import { useMemo, useState } from 'react';
import { summarize } from './lib/ledger';
import { useStore } from './lib/store';
import { Compta } from './pages/Compta';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { Settings } from './pages/Settings';
import { Stock } from './pages/Stock';

export type Tab = 'home' | 'search' | 'stock' | 'compta' | 'settings';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: 'Accueil', icon: '◉' },
  { id: 'search', label: 'Recherche', icon: '⌕' },
  { id: 'stock', label: 'Objets', icon: '▤' },
  { id: 'compta', label: 'Compta', icon: '≡' },
  { id: 'settings', label: 'Réglages', icon: '⚙' },
];

export function App() {
  const store = useStore();
  const [tab, setTab] = useState<Tab>('home');
  const [action, setAction] = useState<string>();
  const summary = useMemo(
    () => summarize(store.settings, store.contributions, store.withdrawals, store.items),
    [store.settings, store.contributions, store.withdrawals, store.items],
  );
  const go = (t: Tab, a?: string) => {
    setAction(a);
    setTab(t);
    window.scrollTo(0, 0);
  };
  const clearAction = () => setAction(undefined);
  const syncDot = { local: '', syncing: 'sync', ok: 'ok', error: 'err' }[store.sync.status];

  return (
    <>
      <header className="top">
        <span>{TABS.find((t) => t.id === tab)!.label}</span>
        {syncDot && <i className={`dot ${syncDot}`} title={store.sync.status} />}
      </header>
      <main>
        {tab === 'home' && <Home summary={summary} go={go} />}
        {tab === 'search' && <Search summary={summary} />}
        {tab === 'stock' && <Stock key={action} summary={summary} action={action} clearAction={clearAction} />}
        {tab === 'compta' && <Compta key={action} summary={summary} action={action} clearAction={clearAction} />}
        {tab === 'settings' && <Settings />}
      </main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => go(t.id)}>
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </>
  );
}
