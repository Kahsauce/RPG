import { describe, expect, it } from 'vitest';
import { merge, uncovered } from './ranges';
import { categoryStats, summarize } from './ledger';
import type { Contribution, Item, Settings, Withdrawal } from './types';

describe('tranches de prix', () => {
  it("0-234 après 0-100 ne propose que 100-234", () => {
    expect(uncovered([0, 234], [[0, 100]])).toEqual([[100, 234]]);
  });
  it('0-50 puis 0-100 => 50-100', () => {
    expect(uncovered([0, 100], [[0, 50]])).toEqual([[50, 100]]);
  });
  it('trou au milieu', () => {
    expect(uncovered([0, 300], [[0, 50], [100, 200]])).toEqual([[50, 100], [200, 300]]);
  });
  it('déjà entièrement couvert', () => {
    expect(uncovered([20, 80], [[0, 100]])).toEqual([]);
  });
  it('rien de fait', () => {
    expect(uncovered([10, 40], [])).toEqual([[10, 40]]);
  });
  it('fusion', () => {
    expect(merge([[50, 100], [0, 50], [200, 250], [90, 120]])).toEqual([[0, 120], [200, 250]]);
  });
});

const S = (split: Settings['profitSplit'] = 'prorata'): Settings => ({
  kind: 'settings', id: 'settings', updatedAt: 0, names: { a: 'A', b: 'B' }, profitSplit: split, currency: 'CHF', rangeMemoryDays: 0,
});
const C = (partner: 'a' | 'b', amount: number, date = '2026-01-01'): Contribution => ({
  kind: 'contribution', id: Math.random() + '', updatedAt: 0, partner, amount, date,
});
const W = (partner: 'a' | 'b', amount: number): Withdrawal => ({
  kind: 'withdrawal', id: Math.random() + '', updatedAt: 0, partner, amount, date: '2026-03-01',
});
const I = (p: Partial<Item>): Item => ({
  kind: 'item', id: Math.random() + '', updatedAt: 0, name: 'x', category: 'Lego',
  buyPrice: 0, buyFees: 0, buyDate: '2026-01-10', sold: false, ...p,
});

describe('compta', () => {
  it('20/80 : achat + frais, revente, solde dispo et partage au prorata', () => {
    const contribs = [C('a', 20), C('b', 80)];
    const items = [
      I({ buyPrice: 30, buyFees: 5, sold: true, salePrice: 60, saleFees: 5, saleDate: '2026-02-01' }), // +20
      I({ buyPrice: 10, buyFees: 0 }), // en stock
    ];
    const s = summarize(S(), contribs, [], items);
    expect(s.cash).toBe(100 - 35 + 55 - 10); // 110
    expect(s.stockCost).toBe(10);
    expect(s.realizedProfit).toBe(20);
    expect(s.partners.a.profitShare).toBe(4);
    expect(s.partners.b.profitShare).toBe(16);
    expect(s.partners.a.equity + s.partners.b.equity).toBe(s.cash + s.stockCost);
  });

  it('les retraits sont déduits du dispo et de la part de la personne', () => {
    const s = summarize(S(), [C('a', 50), C('b', 50)], [W('a', 30)], []);
    expect(s.cash).toBe(70);
    expect(s.partners.a.equity).toBe(20);
    expect(s.partners.a.maxWithdraw).toBe(20);
    expect(s.partners.b.maxWithdraw).toBe(50);
  });

  it('partage fixe 50/50 même avec apports inégaux', () => {
    const s = summarize(S(50), [C('a', 20), C('b', 80)], [], [
      I({ buyPrice: 10, sold: true, salePrice: 30, saleDate: '2026-02-01' }),
    ]);
    expect(s.partners.a.profitShare).toBe(10);
  });

  it('prorata selon les apports à la date de la vente', () => {
    const s = summarize(S(), [C('a', 50), C('b', 50), C('b', 100, '2026-06-01')], [], [
      I({ buyPrice: 10, sold: true, salePrice: 30, saleDate: '2026-02-01' }),
    ]);
    expect(s.partners.a.profitShare).toBe(10);
  });

  it('stats par catégorie', () => {
    const st = categoryStats([
      I({ category: 'Lego', buyPrice: 10, sold: true, salePrice: 30, saleDate: '2026-01-20' }),
      I({ category: 'Lego', buyPrice: 20, sold: true, salePrice: 30, saleDate: '2026-01-30' }),
      I({ category: 'Vélo', buyPrice: 50, sold: true, salePrice: 55, saleDate: '2026-01-11' }),
    ]);
    expect(st[0]).toMatchObject({ category: 'Lego', count: 2, avgProfit: 15, avgCost: 15, avgDays: 15 });
  });
});
