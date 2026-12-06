/**
 * Liens de recherche vers les sites d'annonces, avec le filtre de prix quand le site le permet.
 * Les formats d'URL peuvent changer côté sites : à ajuster ici si un lien ne filtre plus.
 */
export interface Platform {
  id: string;
  name: string;
  /** true si le filtre de prix est appliqué automatiquement par le lien */
  priceFilter: boolean;
  url: (q: string, min: number, max: number) => string;
}

const e = encodeURIComponent;

export const PLATFORMS: Platform[] = [
  {
    id: 'ricardo',
    name: 'Ricardo',
    priceFilter: true,
    url: (q, min, max) =>
      `https://www.ricardo.ch/fr/s/${e(q)}/?range_filters.price.min=${min}&range_filters.price.max=${max}`,
  },
  {
    id: 'tutti',
    name: 'Tutti / Anibis',
    priceFilter: false,
    url: (q) => `https://www.tutti.ch/fr/q/suche?query=${e(q)}`,
  },
  {
    id: 'fb',
    name: 'Marketplace',
    priceFilter: true,
    url: (q, min, max) => `https://www.facebook.com/marketplace/search/?query=${e(q)}&minPrice=${min}&maxPrice=${max}`,
  },
  {
    id: 'ebay',
    name: 'eBay',
    priceFilter: true,
    url: (q, min, max) => `https://www.ebay.ch/sch/i.html?_nkw=${e(q)}&_udlo=${min}&_udhi=${max}`,
  },
  {
    id: 'vinted',
    name: 'Vinted',
    priceFilter: true,
    url: (q, min, max) => `https://www.vinted.fr/catalog?search_text=${e(q)}&price_from=${min}&price_to=${max}`,
  },
  {
    id: 'lbc',
    name: 'Leboncoin',
    priceFilter: true,
    url: (q, min, max) => `https://www.leboncoin.fr/recherche?text=${e(q)}&price=${min}-${max}`,
  },
];

/** Prix de revente constatés : annonces vendues sur eBay (pour estimer la revente). */
export const soldPricesUrl = (q: string) => `https://www.ebay.ch/sch/i.html?_nkw=${e(q)}&LH_Sold=1&LH_Complete=1`;
