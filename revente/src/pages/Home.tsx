import { useStore } from '../lib/store';
import type { Summary } from '../lib/ledger';
import { useMoney } from '../ui';
import type { Tab } from '../App';

export function Home({ summary: s, go }: { summary: Summary; go: (t: Tab, action?: string) => void }) {
  const { settings } = useStore();
  const m = useMoney();
  const split =
    settings.profitSplit === 'prorata'
      ? 'au prorata des apports'
      : `${settings.profitSplit} / ${100 - settings.profitSplit}`;
  return (
    <div className="page">
      <section className="hero">
        <small>Disponible pour le prochain achat</small>
        <strong className={s.cash < 0 ? 'neg' : ''}>{m(s.cash)}</strong>
        <div className="hero-row">
          <span>Stock : {s.stockCount} obj. · {m(s.stockCost)}</span>
          <span>Bénéfice : {m(s.realizedProfit, true)}</span>
        </div>
      </section>

      <div className="actions">
        <button className="primary" onClick={() => go('stock', 'buy')}>+ Achat</button>
        <button onClick={() => go('compta', 'contribution')}>+ Apport</button>
        <button onClick={() => go('compta', 'withdrawal')}>− Retrait</button>
      </div>

      <h3>Par personne</h3>
      <div className="grid2">
        {(['a', 'b'] as const).map((p) => {
          const x = s.partners[p];
          return (
            <div key={p} className={`card partner-${p}`}>
              <h4>{settings.names[p]}</h4>
              <dl>
                <dt>Apporté</dt><dd>{m(x.contributed)}</dd>
                <dt>Retiré</dt><dd>{m(-x.withdrawn)}</dd>
                <dt>Bénéfices</dt><dd className={x.profitShare < 0 ? 'neg' : 'pos'}>{m(x.profitShare, true)}</dd>
                <dt className="total">Sa part</dt><dd className="total">{m(x.equity)}</dd>
              </dl>
              <small>Retrait possible : {m(x.maxWithdraw)}</small>
            </div>
          );
        })}
      </div>

      <h3>Commun</h3>
      <div className="card">
        <dl>
          <dt>Caisse (argent dispo)</dt><dd>{m(s.cash)}</dd>
          <dt>Stock au prix d'achat</dt><dd>{m(s.stockCost)}</dd>
          <dt className="total">Total commun</dt><dd className="total">{m(s.cash + s.stockCost)}</dd>
          <dt>Objets vendus</dt><dd>{s.soldCount}</dd>
          <dt>Partage des bénéfices</dt><dd>{split}</dd>
        </dl>
        <small>Total commun = part de {settings.names.a} + part de {settings.names.b}.</small>
      </div>
    </div>
  );
}
