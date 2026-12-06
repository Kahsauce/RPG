import { useState } from 'react';
import { itemCost, itemProfit, type Summary } from '../lib/ledger';
import { today, uid, useStore } from '../lib/store';
import type { Item, PartnerId } from '../lib/types';
import { Empty, Field, fmtDate, num, PartnerPicker, PhotoField, Sheet, Thumb, useMoney } from '../ui';

type Filter = 'stock' | 'sold' | 'all';

export function Stock({ summary, action, clearAction }: { summary: Summary; action?: string; clearAction: () => void }) {
  const { items } = useStore();
  const m = useMoney();
  const [filter, setFilter] = useState<Filter>('stock');
  const [editing, setEditing] = useState<Item | 'new' | null>(action === 'buy' ? 'new' : null);
  const list = items.filter((i) => filter === 'all' || (filter === 'sold' ? i.sold : !i.sold));

  const close = () => {
    setEditing(null);
    clearAction();
  };

  return (
    <div className="page">
      <div className="row-between">
        <div className="seg small">
          {([['stock', 'En stock'], ['sold', 'Vendus'], ['all', 'Tous']] as const).map(([k, l]) => (
            <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        <button className="primary" onClick={() => setEditing('new')}>+ Achat</button>
      </div>

      {list.length === 0 && <Empty>Aucun objet ici pour l'instant.</Empty>}
      <ul className="list">
        {list.map((i) => {
          const p = itemProfit(i);
          return (
            <li key={i.id} onClick={() => setEditing(i)}>
              <Thumb photos={i.photos} />
              <div>
                <b>{i.name}</b>
                <small>
                  {i.category || 'Divers'} · acheté {fmtDate(i.buyDate)} {m(itemCost(i))}
                  {i.sold && i.saleDate && <> · vendu {fmtDate(i.saleDate)}</>}
                </small>
              </div>
              {i.sold ? (
                <span className={p < 0 ? 'neg' : 'pos'}>{m(p, true)}</span>
              ) : (
                <span className="tag">en stock</span>
              )}
            </li>
          );
        })}
      </ul>

      {editing && <ItemForm item={editing === 'new' ? null : editing} cash={summary.cash} onClose={close} />}
    </div>
  );
}

function ItemForm({ item, cash, onClose }: { item: Item | null; cash: number; onClose: () => void }) {
  const { save, remove, items } = useStore();
  const m = useMoney();
  const [f, setF] = useState({
    name: item?.name ?? '',
    category: item?.category ?? '',
    buyPrice: item ? String(item.buyPrice) : '',
    buyFees: item ? String(item.buyFees) : '0',
    buyDate: item?.buyDate ?? today(),
    buyPlatform: item?.buyPlatform ?? '',
    buyer: (item?.buyer ?? 'a') as PartnerId,
    sold: item?.sold ?? false,
    salePrice: item?.salePrice != null ? String(item.salePrice) : '',
    saleFees: item?.saleFees != null ? String(item.saleFees) : '0',
    saleDate: item?.saleDate ?? today(),
    salePlatform: item?.salePlatform ?? '',
    notes: item?.notes ?? '',
  });
  const [photos, setPhotos] = useState<string[]>(item?.photos ?? []);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))];

  const cost = num(f.buyPrice) + num(f.buyFees);
  // pour un objet existant, son coût est déjà déduit de la caisse
  const available = cash + (item ? itemCost(item) : 0);
  const profit = num(f.salePrice) - num(f.saleFees) - cost;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save<Item>({
      kind: 'item',
      id: item?.id ?? uid(),
      name: f.name.trim(),
      category: f.category.trim(),
      buyPrice: num(f.buyPrice),
      buyFees: num(f.buyFees),
      buyDate: f.buyDate,
      buyPlatform: f.buyPlatform,
      buyer: f.buyer,
      sold: f.sold,
      salePrice: f.sold ? num(f.salePrice) : undefined,
      saleFees: f.sold ? num(f.saleFees) : undefined,
      saleDate: f.sold ? f.saleDate : undefined,
      salePlatform: f.sold ? f.salePlatform : undefined,
      notes: f.notes,
      photos,
    });
    onClose();
  };

  return (
    <Sheet title={item ? item.name : 'Nouvel achat'} onClose={onClose}>
      <form onSubmit={submit}>
        <PhotoField photos={photos} onChange={setPhotos} />
        <Field label="Objet"><input required value={f.name} onChange={set('name')} placeholder="ex. Lego Technic 42115" /></Field>
        <Field label="Catégorie">
          <input list="cats" value={f.category} onChange={set('category')} placeholder="ex. Lego, Vélo, Console…" />
          <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <div className="grid2">
          <Field label="Prix d'achat"><input required inputMode="decimal" value={f.buyPrice} onChange={set('buyPrice')} /></Field>
          <Field label="Frais (port, essence…)"><input inputMode="decimal" value={f.buyFees} onChange={set('buyFees')} /></Field>
          <Field label="Date d'achat"><input type="date" value={f.buyDate} onChange={set('buyDate')} /></Field>
          <Field label="Acheté sur"><input value={f.buyPlatform} onChange={set('buyPlatform')} placeholder="Ricardo…" /></Field>
        </div>
        <Field label="Qui s'en occupe"><PartnerPicker value={f.buyer} onChange={(buyer) => setF({ ...f, buyer })} /></Field>
        {cost > available && (
          <p className="warn">Attention : coût {m(cost)} supérieur au disponible ({m(available)}).</p>
        )}

        <label className="check">
          <input type="checkbox" checked={f.sold} onChange={(e) => setF({ ...f, sold: e.target.checked })} /> Vendu
        </label>
        {f.sold && (
          <>
            <div className="grid2">
              <Field label="Prix de revente"><input required inputMode="decimal" value={f.salePrice} onChange={set('salePrice')} /></Field>
              <Field label="Frais de vente"><input inputMode="decimal" value={f.saleFees} onChange={set('saleFees')} /></Field>
              <Field label="Date de vente"><input type="date" value={f.saleDate} onChange={set('saleDate')} /></Field>
              <Field label="Vendu sur"><input value={f.salePlatform} onChange={set('salePlatform')} /></Field>
            </div>
            <p className={profit < 0 ? 'warn' : 'ok'}>
              Bénéfice : {m(num(f.salePrice))} − {m(num(f.saleFees))} − {m(cost)} = <b>{m(profit, true)}</b>
            </p>
          </>
        )}
        <Field label="Notes"><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
        <div className="form-actions">
          {item && (
            <button type="button" className="danger" onClick={() => confirm('Supprimer cet objet ?') && (remove(item.id), onClose())}>
              Supprimer
            </button>
          )}
          <button className="primary" type="submit">Enregistrer</button>
        </div>
      </form>
    </Sheet>
  );
}
