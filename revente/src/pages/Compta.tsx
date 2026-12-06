import { useMemo, useState } from 'react';
import { itemCost, itemNet, type Summary } from '../lib/ledger';
import { today, uid, useStore } from '../lib/store';
import type { Contribution, PartnerId, Withdrawal } from '../lib/types';
import { Empty, Field, fmtDate, num, PartnerPicker, Sheet, useMoney } from '../ui';

type Mode = 'contribution' | 'withdrawal';

interface Line {
  key: string;
  date: string;
  label: string;
  who: string;
  amount: number;
  edit?: Contribution | Withdrawal;
}

export function Compta({ summary, action, clearAction }: { summary: Summary; action?: string; clearAction: () => void }) {
  const { contributions, withdrawals, items, settings } = useStore();
  const m = useMoney();
  const [form, setForm] = useState<{ mode: Mode; rec?: Contribution | Withdrawal } | null>(
    action === 'contribution' || action === 'withdrawal' ? { mode: action } : null,
  );
  const [who, setWho] = useState<'all' | PartnerId | 'common'>('all');

  const lines = useMemo(() => {
    const out: Line[] = [];
    for (const c of contributions)
      out.push({ key: c.id, date: c.date, label: 'Apport' + (c.note ? ` · ${c.note}` : ''), who: c.partner, amount: c.amount, edit: c });
    for (const w of withdrawals)
      out.push({ key: w.id, date: w.date, label: 'Retrait' + (w.note ? ` · ${w.note}` : ''), who: w.partner, amount: -w.amount, edit: w });
    for (const i of items) {
      out.push({ key: i.id + 'b', date: i.buyDate, label: `Achat · ${i.name}`, who: 'common', amount: -itemCost(i) });
      if (i.sold) out.push({ key: i.id + 's', date: i.saleDate ?? i.buyDate, label: `Vente · ${i.name}`, who: 'common', amount: itemNet(i) });
    }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [contributions, withdrawals, items]);

  const shown = lines.filter((l) => who === 'all' || l.who === who);
  const name = (w: string) => (w === 'common' ? 'Commun' : settings.names[w as PartnerId]);
  const close = () => {
    setForm(null);
    clearAction();
  };

  return (
    <div className="page">
      <div className="actions">
        <button className="primary" onClick={() => setForm({ mode: 'contribution' })}>+ Apport</button>
        <button onClick={() => setForm({ mode: 'withdrawal' })}>− Retrait</button>
      </div>

      <div className="card">
        <table className="tbl">
          <thead>
            <tr><th></th><th>{settings.names.a}</th><th>{settings.names.b}</th></tr>
          </thead>
          <tbody>
            <tr><td>Apports</td><td>{m(summary.partners.a.contributed)}</td><td>{m(summary.partners.b.contributed)}</td></tr>
            <tr><td>Retraits</td><td>{m(-summary.partners.a.withdrawn)}</td><td>{m(-summary.partners.b.withdrawn)}</td></tr>
            <tr><td>Bénéfices</td><td>{m(summary.partners.a.profitShare, true)}</td><td>{m(summary.partners.b.profitShare, true)}</td></tr>
            <tr className="total"><td>Part</td><td>{m(summary.partners.a.equity)}</td><td>{m(summary.partners.b.equity)}</td></tr>
          </tbody>
        </table>
        <small>Commun : caisse {m(summary.cash)} + stock {m(summary.stockCost)}</small>
      </div>

      <h3>Mouvements</h3>
      <div className="seg small">
        {(['all', 'a', 'b', 'common'] as const).map((k) => (
          <button key={k} className={who === k ? 'on' : ''} onClick={() => setWho(k)}>
            {k === 'all' ? 'Tous' : name(k)}
          </button>
        ))}
      </div>
      {shown.length === 0 && <Empty>Commencez par un apport de départ (ex. 50.– chacun, ou 20 / 80).</Empty>}
      <ul className="list">
        {shown.map((l) => (
          <li
            key={l.key}
            onClick={() => l.edit && setForm({ mode: l.edit.kind, rec: l.edit })}
            className={l.edit ? '' : 'static'}
          >
            <div>
              <b>{l.label}</b>
              <small>{fmtDate(l.date)} · <span className={`who who-${l.who}`}>{name(l.who)}</span></small>
            </div>
            <span className={l.amount < 0 ? 'neg' : 'pos'}>{m(l.amount, true)}</span>
          </li>
        ))}
      </ul>

      {form && <MoveForm mode={form.mode} rec={form.rec} summary={summary} onClose={close} />}
    </div>
  );
}

function MoveForm({ mode, rec, summary, onClose }: { mode: Mode; rec?: Contribution | Withdrawal; summary: Summary; onClose: () => void }) {
  const { save, remove } = useStore();
  const m = useMoney();
  const [partner, setPartner] = useState<PartnerId>(rec?.partner ?? 'a');
  const [amount, setAmount] = useState(rec ? String(rec.amount) : '');
  const [date, setDate] = useState(rec?.date ?? today());
  const [note, setNote] = useState(rec?.note ?? '');
  const isW = mode === 'withdrawal';

  // pour une modification, on « rend » l'ancien montant avant de vérifier
  const prev = rec && isW && rec.partner === partner ? rec.amount : 0;
  const maxCash = summary.cash + (rec && isW ? rec.amount : 0);
  const maxPerson = summary.partners[partner].equity + prev;
  const a = num(amount);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isW && a > maxCash) return alert(`Pas assez d'argent dans la caisse (dispo : ${m(maxCash)}).`);
    if (isW && a > maxPerson && !confirm(`Ce retrait dépasse la part de la personne (${m(maxPerson)}). Continuer ?`)) return;
    save<Contribution | Withdrawal>({ kind: mode, id: rec?.id ?? uid(), partner, amount: a, date, note: note.trim() });
    onClose();
  };

  return (
    <Sheet title={isW ? 'Retrait' : 'Apport'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Qui"><PartnerPicker value={partner} onChange={setPartner} /></Field>
        <Field
          label="Montant"
          hint={isW ? <>Retrait possible : {m(Math.max(0, Math.min(maxCash, maxPerson)))}</> : undefined}
        >
          <input required autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Note"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder={isW ? 'ex. remboursement' : 'ex. budget de départ'} /></Field>
        <div className="form-actions">
          {rec && (
            <button type="button" className="danger" onClick={() => confirm('Supprimer ?') && (remove(rec.id), onClose())}>
              Supprimer
            </button>
          )}
          <button className="primary" type="submit">Enregistrer</button>
        </div>
      </form>
    </Sheet>
  );
}
