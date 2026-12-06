import { useMemo, useRef, useState } from 'react';
import { categoryStats, type Summary } from '../lib/ledger';
import { PRICE_REFERENCES, REGIONS, visiblePlatforms } from '../lib/links';
import { normalizeQuery, uncovered, type Interval } from '../lib/ranges';
import { today, uid, useStore } from '../lib/store';
import type { SearchRange, Watch } from '../lib/types';
import { Empty, Field, fmtDate, num, PhotoField, Sheet, Thumb, useMoney } from '../ui';

export function Search({ summary }: { summary: Summary }) {
  const { watches, items, ranges, settings, save, remove } = useStore();
  const m = useMoney();
  const budget = Math.max(0, Math.floor(summary.cash));

  const [query, setQuery] = useState('');
  const [min, setMin] = useState('0');
  const [max, setMax] = useState(String(budget));
  const [force, setForce] = useState(false);
  const [watchForm, setWatchForm] = useState<Watch | 'new' | null>(null);
  const rangeBox = useRef<HTMLElement>(null);

  const q = normalizeQuery(query);
  const platforms = visiblePlatforms(settings.hiddenPlatforms);
  const cutoff = settings.rangeMemoryDays > 0
    ? new Date(Date.now() - settings.rangeMemoryDays * 86_400_000).toISOString().slice(0, 10)
    : '';
  const history = ranges.filter((r) => r.query === q && r.date >= cutoff);
  const request: Interval = [num(min), num(max)];
  const parts = force ? (request[1] > request[0] ? [request] : []) : uncovered(request, history.map((r) => [r.min, r.max]));
  const alreadyAll = !force && request[1] > request[0] && parts.length === 0;

  const recentQueries = useMemo(
    () => [...new Set(ranges.filter((r) => r.date >= cutoff).map((r) => r.query))].slice(0, 8),
    [ranges, cutoff],
  );

  const stats = useMemo(() => categoryStats(items), [items]);
  const inBudget = watches.filter((w) => w.maxBuy <= summary.cash);
  const outBudget = watches.filter((w) => w.maxBuy > summary.cash);

  const searchFor = (text: string, upTo: number) => {
    setQuery(text);
    setMin('0');
    setMax(String(Math.floor(Math.min(upTo, budget))));
    setForce(false);
    rangeBox.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const record = ([a, b]: Interval) => {
    const covered = uncovered([a, b], history.map((r) => [r.min, r.max])).length === 0;
    if (!covered) save<SearchRange>({ kind: 'range', id: uid(), query: q, min: a, max: b, date: today() });
  };

  return (
    <div className="page">
      <h3>Rentable avec le solde · {m(summary.cash)}</h3>
      <div className="card">
        <div className="row-between">
          <h4>Objets repérés</h4>
          <button className="small" onClick={() => setWatchForm('new')}>+ Repérer</button>
        </div>
        {watches.length === 0 && <Empty>Ajoutez les objets qui se revendent bien, avec le prix d'achat max visé.</Empty>}
        <ul className="list flat">
          {[...inBudget, ...outBudget].map((w) => {
            const ok = w.maxBuy <= summary.cash;
            return (
              <li key={w.id} className={ok ? '' : 'dim'}>
                <Thumb photos={w.photos} />
                <div onClick={() => setWatchForm(w)}>
                  <b>{w.name}</b>
                  <small>
                    achat ≤ {m(w.maxBuy)} · revente ~{m(w.expectedSale)} · <span className="pos">{m(w.expectedSale - w.maxBuy, true)}</span>
                    {!ok && ' · hors budget'}
                  </small>
                </div>
                {ok && <button className="small" onClick={() => searchFor(w.name, w.maxBuy)}>Chercher</button>}
              </li>
            );
          })}
        </ul>

        {stats.length > 0 && (
          <>
            <h4>Ce qui a marché pour vous</h4>
            <ul className="list flat">
              {stats.map((c) => {
                const ok = c.avgCost <= summary.cash;
                return (
                  <li key={c.category} className={ok ? '' : 'dim'}>
                    <div>
                      <b>{c.category}</b>
                      <small>
                        {c.count} vente{c.count > 1 ? 's' : ''} · coût moy. {m(c.avgCost)} ·{' '}
                        <span className={c.avgProfit < 0 ? 'neg' : 'pos'}>{m(c.avgProfit, true)}</span> ({Math.round(c.roi * 100)} %)
                        {c.avgDays != null && ` · ${c.avgDays} j`}
                      </small>
                    </div>
                    {ok && <button className="small" onClick={() => searchFor(c.category, summary.cash)}>Chercher</button>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <section ref={rangeBox}>
        <h3>Recherche par tranche de prix</h3>
        <div className="card">
          <Field label="Mot-clé" hint="Laisser vide pour une recherche générale. Chaque mot-clé a son propre historique.">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ex. lego, vélo route, switch…" />
          </Field>
          {query.trim() && (
            <div className="refs">
              <small>Prix de revente :</small>
              {PRICE_REFERENCES.map((r) => (
                <a key={r.name} href={r.url(query.trim())} target="_blank" rel="noreferrer">{r.name}</a>
              ))}
            </div>
          )}
          {recentQueries.length > 0 && (
            <div className="chips">
              {recentQueries.map((r) => (
                <button key={r || '_'} className={r === q ? 'chip on' : 'chip'} onClick={() => setQuery(r)}>{r || '(général)'}</button>
              ))}
            </div>
          )}
          <div className="grid2">
            <Field label="Prix min"><input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} /></Field>
            <Field label="Prix max"><input inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} /></Field>
          </div>
          <div className="chips">
            {[50, 100, 200].map((v) => (
              <button key={v} className="chip" onClick={() => { setMin('0'); setMax(String(v)); }}>0–{v}</button>
            ))}
            <button className="chip" onClick={() => { setMin('0'); setMax(String(budget)); }}>0–solde ({budget})</button>
          </div>

          {history.length > 0 && (
            <div className="history">
              <small>Déjà cherché pour « {q || 'général'} » :</small>
              <div className="chips">
                {history.map((r) => (
                  <span key={r.id} className="chip done">
                    {r.min}–{r.max} · {fmtDate(r.date)}
                    <button aria-label="Oublier" onClick={() => remove(r.id)}>✕</button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {alreadyAll ? (
            <p className="warn">
              Tranche {request[0]}–{request[1]} déjà entièrement recherchée.{' '}
              <button className="link" onClick={() => setForce(true)}>Rechercher quand même</button>
            </p>
          ) : (
            parts.map((p) => (
              <div key={p.join('-')} className="part">
                <div className="part-head">
                  À chercher : <b>{p[0]} – {p[1]} {settings.currency}</b>
                  {!force && (p[0] !== request[0] || p[1] !== request[1]) && <small> (le reste est déjà fait)</small>}
                </div>
                {REGIONS.map((region) => {
                  const list = platforms.filter((pl) => pl.region === region);
                  if (!list.length) return null;
                  return (
                    <div key={region}>
                      <div className="region">{region}</div>
                      <div className="platforms">
                        {list.map((pl) => (
                          <a key={pl.id} href={pl.url(query.trim(), p[0], p[1])} target="_blank" rel="noreferrer" onClick={() => record(p)}>
                            {pl.name}{!pl.priceFilter && <sup>*</sup>}
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <button className="link" onClick={() => record(p)}>Marquer comme recherché sans ouvrir</button>
              </div>
            ))
          )}
          {force && <button className="link" onClick={() => setForce(false)}>↩ Revenir aux tranches restantes</button>}
          <small className="muted">* prix à régler sur le site. Ouvrir un lien enregistre la tranche comme recherchée.</small>
        </div>
      </section>

      {watchForm && <WatchForm watch={watchForm === 'new' ? null : watchForm} onClose={() => setWatchForm(null)} />}
    </div>
  );
}

function WatchForm({ watch, onClose }: { watch: Watch | null; onClose: () => void }) {
  const { save, remove } = useStore();
  const m = useMoney();
  const [f, setF] = useState({
    name: watch?.name ?? '',
    category: watch?.category ?? '',
    maxBuy: watch ? String(watch.maxBuy) : '',
    expectedSale: watch ? String(watch.expectedSale) : '',
    notes: watch?.notes ?? '',
    url: watch?.url ?? '',
  });
  const [photos, setPhotos] = useState<string[]>(watch?.photos ?? []);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save<Watch>({
      kind: 'watch', id: watch?.id ?? uid(), name: f.name.trim(), category: f.category.trim(),
      maxBuy: num(f.maxBuy), expectedSale: num(f.expectedSale), notes: f.notes, photos, url: f.url.trim(),
    });
    onClose();
  };
  return (
    <Sheet title={watch ? 'Objet repéré' : 'Repérer un objet rentable'} onClose={onClose}>
      <form onSubmit={submit}>
        <PhotoField photos={photos} onChange={setPhotos} />
        <Field label="Objet / mot-clé"><input required value={f.name} onChange={set('name')} placeholder="ex. Nintendo Switch" /></Field>
        <Field label="Catégorie"><input value={f.category} onChange={set('category')} /></Field>
        <div className="grid2">
          <Field label="Achat max"><input required inputMode="decimal" value={f.maxBuy} onChange={set('maxBuy')} /></Field>
          <Field label="Revente estimée"><input required inputMode="decimal" value={f.expectedSale} onChange={set('expectedSale')} /></Field>
        </div>
        {f.name && (
          <div className="refs">
            <small>Vérifier la revente :</small>
            {PRICE_REFERENCES.map((r) => (
              <a key={r.name} href={r.url(f.name)} target="_blank" rel="noreferrer">{r.name}</a>
            ))}
          </div>
        )}
        <p className="ok">Marge visée : {m(num(f.expectedSale) - num(f.maxBuy), true)}</p>
        <Field label="Lien de l'annonce (optionnel)">
          <input type="url" value={f.url} onChange={set('url')} placeholder="https://…" />
        </Field>
        {f.url && <a className="link" href={f.url} target="_blank" rel="noreferrer">Ouvrir l'annonce ↗</a>}
        <Field label="Notes"><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
        <div className="form-actions">
          {watch && <button type="button" className="danger" onClick={() => (remove(watch.id), onClose())}>Supprimer</button>}
          <button className="primary" type="submit">Enregistrer</button>
        </div>
      </form>
    </Sheet>
  );
}
