export type PartnerId = 'a' | 'b';
export const PARTNERS: PartnerId[] = ['a', 'b'];

interface Base {
  id: string;
  updatedAt: number;
  deleted?: boolean;
}

export interface Settings extends Base {
  kind: 'settings';
  names: Record<PartnerId, string>;
  /** 'prorata' = bénéfices partagés selon les apports ; sinon % fixe pour A (B = 100 - A) */
  profitSplit: 'prorata' | number;
  currency: string;
  /** Durée (jours) pendant laquelle une tranche recherchée est mémorisée ; 0 = toujours */
  rangeMemoryDays: number;
  /** Sites d'annonces masqués dans la recherche */
  hiddenPlatforms?: string[];
}

/** Apport d'argent dans la caisse commune */
export interface Contribution extends Base {
  kind: 'contribution';
  partner: PartnerId;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

/** Retrait d'argent par une personne */
export interface Withdrawal extends Base {
  kind: 'withdrawal';
  partner: PartnerId;
  amount: number;
  date: string;
  note?: string;
}

/** Objet acheté (puis éventuellement revendu) avec l'argent commun */
export interface Item extends Base {
  kind: 'item';
  name: string;
  category: string;
  buyPrice: number;
  buyFees: number;
  buyDate: string;
  buyPlatform?: string;
  buyer?: PartnerId;
  sold: boolean;
  salePrice?: number;
  saleFees?: number;
  saleDate?: string;
  salePlatform?: string;
  notes?: string;
  /** Photos : URL (stockage en ligne) ou image locale (data:) en attente d'envoi */
  photos?: string[];
}

/** Tranche de prix déjà recherchée pour un mot-clé */
export interface SearchRange extends Base {
  kind: 'range';
  query: string; // normalisé (minuscules, trim) ; '' = recherche générale
  min: number;
  max: number;
  date: string;
}

/** Objet repéré comme rentable : prix d'achat max visé et revente estimée */
export interface Watch extends Base {
  kind: 'watch';
  name: string;
  category: string;
  maxBuy: number;
  expectedSale: number;
  notes?: string;
  photos?: string[];
  /** Lien vers une annonce intéressante */
  url?: string;
}

export type AnyRecord = Settings | Contribution | Withdrawal | Item | SearchRange | Watch;
export type Kind = AnyRecord['kind'];
