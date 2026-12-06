import { PARTNERS, type Contribution, type Item, type PartnerId, type Settings, type Withdrawal } from './types';

export const round2 = (n: number) => Math.round(n * 100) / 100;

export const itemCost = (i: Item) => i.buyPrice + i.buyFees;
export const itemNet = (i: Item) => (i.salePrice ?? 0) - (i.saleFees ?? 0);
export const itemProfit = (i: Item) => (i.sold ? itemNet(i) - itemCost(i) : 0);

type PerPartner = Record<PartnerId, number>;
const zero = (): PerPartner => ({ a: 0, b: 0 });

/** Parts de chacun (somme = 1) pour partager un bénéfice ou une perte réalisé à une date donnée. */
export function sharesAt(date: string, contributions: Contribution[], split: Settings['profitSplit']): PerPartner {
  if (split !== 'prorata') {
    const a = Math.min(100, Math.max(0, split)) / 100;
    return { a, b: 1 - a };
  }
  const c = zero();
  for (const x of contributions) if (x.date <= date) c[x.partner] += x.amount;
  const total = c.a + c.b;
  if (total <= 0) return { a: 0.5, b: 0.5 };
  return { a: c.a / total, b: c.b / total };
}

export interface PartnerSummary {
  contributed: number;
  withdrawn: number;
  profitShare: number;
  /** Ce qui revient à la personne : apports - retraits + part des bénéfices */
  equity: number;
  /** Retrait possible sans toucher au stock ni à la part de l'autre */
  maxWithdraw: number;
}

export interface Summary {
  /** Argent disponible pour le prochain achat */
  cash: number;
  /** Valeur du stock (prix d'achat + frais des objets pas encore vendus) */
  stockCost: number;
  realizedProfit: number;
  totalContributed: number;
  totalWithdrawn: number;
  soldCount: number;
  stockCount: number;
  partners: Record<PartnerId, PartnerSummary>;
}

export function summarize(
  settings: Settings,
  contributions: Contribution[],
  withdrawals: Withdrawal[],
  items: Item[],
): Summary {
  const contributed = zero();
  const withdrawn = zero();
  const profitShare = zero();
  for (const c of contributions) contributed[c.partner] += c.amount;
  for (const w of withdrawals) withdrawn[w.partner] += w.amount;

  let cash = 0;
  let stockCost = 0;
  let realizedProfit = 0;
  let soldCount = 0;
  for (const i of items) {
    cash -= itemCost(i);
    if (i.sold) {
      soldCount++;
      cash += itemNet(i);
      const p = itemProfit(i);
      realizedProfit += p;
      const s = sharesAt(i.saleDate ?? i.buyDate, contributions, settings.profitSplit);
      for (const k of PARTNERS) profitShare[k] += p * s[k];
    } else {
      stockCost += itemCost(i);
    }
  }
  const totalContributed = contributed.a + contributed.b;
  const totalWithdrawn = withdrawn.a + withdrawn.b;
  cash += totalContributed - totalWithdrawn;

  const partners = {} as Record<PartnerId, PartnerSummary>;
  for (const k of PARTNERS) {
    const equity = contributed[k] - withdrawn[k] + profitShare[k];
    partners[k] = {
      contributed: round2(contributed[k]),
      withdrawn: round2(withdrawn[k]),
      profitShare: round2(profitShare[k]),
      equity: round2(equity),
      maxWithdraw: round2(Math.max(0, Math.min(equity, cash))),
    };
  }
  return {
    cash: round2(cash),
    stockCost: round2(stockCost),
    realizedProfit: round2(realizedProfit),
    totalContributed: round2(totalContributed),
    totalWithdrawn: round2(totalWithdrawn),
    soldCount,
    stockCount: items.length - soldCount,
    partners,
  };
}

export interface CategoryStat {
  category: string;
  count: number;
  avgCost: number;
  avgProfit: number;
  /** Rendement moyen : bénéfice / coût */
  roi: number;
  avgDays: number | null;
}

/** Statistiques des ventes passées par catégorie, triées par bénéfice moyen. */
export function categoryStats(items: Item[]): CategoryStat[] {
  const groups = new Map<string, Item[]>();
  for (const i of items) {
    if (!i.sold) continue;
    const key = i.category.trim() || 'Divers';
    groups.set(key, [...(groups.get(key) ?? []), i]);
  }
  const out: CategoryStat[] = [];
  for (const [category, list] of groups) {
    const cost = list.reduce((s, i) => s + itemCost(i), 0);
    const profit = list.reduce((s, i) => s + itemProfit(i), 0);
    const days = list
      .filter((i) => i.saleDate)
      .map((i) => (Date.parse(i.saleDate!) - Date.parse(i.buyDate)) / 86_400_000);
    out.push({
      category,
      count: list.length,
      avgCost: round2(cost / list.length),
      avgProfit: round2(profit / list.length),
      roi: cost > 0 ? profit / cost : 0,
      avgDays: days.length ? Math.round(days.reduce((s, d) => s + d, 0) / days.length) : null,
    });
  }
  return out.sort((x, y) => y.avgProfit - x.avgProfit);
}
