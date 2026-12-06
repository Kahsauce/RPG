/**
 * Liens de recherche vers les sites d'annonces, avec le filtre de prix quand le site le permet.
 * Les formats d'URL peuvent changer côté sites : à ajuster ici si un lien ne filtre plus.
 */
export type Region = 'Suisse' | 'France' | 'Allemagne / Autriche' | 'Italie / Espagne / Benelux' | 'International';
export const REGIONS: Region[] = ['Suisse', 'France', 'Allemagne / Autriche', 'Italie / Espagne / Benelux', 'International'];

export interface Platform {
  id: string;
  name: string;
  region: Region;
  /** true si le filtre de prix est appliqué automatiquement par le lien */
  priceFilter: boolean;
  /** masqué par défaut (activable dans les réglages) */
  offByDefault?: boolean;
  url: (q: string, min: number, max: number) => string;
}

const e = encodeURIComponent;
const ebay = (domain: string) => (q: string, min: number, max: number) =>
  `https://www.${domain}/sch/i.html?_nkw=${e(q)}&_udlo=${min}&_udhi=${max}`;

export const PLATFORMS: Platform[] = [
  // Suisse
  {
    id: 'ricardo', name: 'Ricardo', region: 'Suisse', priceFilter: true,
    url: (q, min, max) => `https://www.ricardo.ch/fr/s/${e(q)}/?range_filters.price.min=${min}&range_filters.price.max=${max}`,
  },
  { id: 'tutti', name: 'Tutti', region: 'Suisse', priceFilter: false, url: (q) => `https://www.tutti.ch/fr/q/suche?query=${e(q)}` },
  { id: 'anibis', name: 'Anibis', region: 'Suisse', priceFilter: false, url: (q) => `https://www.anibis.ch/fr/q/toute-la-suisse/?query=${e(q)}` },
  {
    id: 'fb', name: 'Marketplace', region: 'Suisse', priceFilter: true,
    url: (q, min, max) => `https://www.facebook.com/marketplace/search/?query=${e(q)}&minPrice=${min}&maxPrice=${max}`,
  },
  { id: 'ebaych', name: 'eBay.ch', region: 'Suisse', priceFilter: true, url: ebay('ebay.ch') },
  {
    id: 'petites', name: 'PetitesAnnonces', region: 'Suisse', priceFilter: false,
    url: (q) => `https://www.petitesannonces.ch/recherche/?q=${e(q)}`,
  },
  // France
  {
    id: 'lbc', name: 'Leboncoin', region: 'France', priceFilter: true,
    url: (q, min, max) => `https://www.leboncoin.fr/recherche?text=${e(q)}&price=${min}-${max}`,
  },
  {
    id: 'vinted', name: 'Vinted', region: 'France', priceFilter: true,
    url: (q, min, max) => `https://www.vinted.fr/catalog?search_text=${e(q)}&price_from=${min}&price_to=${max}`,
  },
  { id: 'ebayfr', name: 'eBay.fr', region: 'France', priceFilter: true, url: ebay('ebay.fr') },
  { id: 'rakuten', name: 'Rakuten', region: 'France', priceFilter: false, url: (q) => `https://fr.shopping.rakuten.com/search/${e(q)}` },
  // Allemagne / Autriche
  {
    id: 'kleinanzeigen', name: 'Kleinanzeigen', region: 'Allemagne / Autriche', priceFilter: true,
    url: (q, min, max) => `https://www.kleinanzeigen.de/s-preis:${min}:${max}/${e(q)}/k0`,
  },
  { id: 'ebayde', name: 'eBay.de', region: 'Allemagne / Autriche', priceFilter: true, url: ebay('ebay.de') },
  {
    id: 'willhaben', name: 'Willhaben', region: 'Allemagne / Autriche', priceFilter: true, offByDefault: true,
    url: (q, min, max) =>
      `https://www.willhaben.at/iad/kaufen-und-verkaufen/marktplatz?keyword=${e(q)}&PRICE_FROM=${min}&PRICE_TO=${max}`,
  },
  // Italie / Espagne / Benelux
  {
    id: 'subito', name: 'Subito', region: 'Italie / Espagne / Benelux', priceFilter: true, offByDefault: true,
    url: (q, min, max) => `https://www.subito.it/annunci-italia/vendita/usato/?q=${e(q)}&ps=${min}&pe=${max}`,
  },
  {
    id: 'wallapop', name: 'Wallapop', region: 'Italie / Espagne / Benelux', priceFilter: true, offByDefault: true,
    url: (q, min, max) => `https://es.wallapop.com/app/search?keywords=${e(q)}&min_sale_price=${min}&max_sale_price=${max}`,
  },
  {
    id: '2ememain', name: '2ememain', region: 'Italie / Espagne / Benelux', priceFilter: true, offByDefault: true,
    url: (q, min, max) => `https://www.2ememain.be/q/${e(q)}/#PriceCentsFrom:${min * 100}|PriceCentsTo:${max * 100}`,
  },
  {
    id: 'marktplaats', name: 'Marktplaats', region: 'Italie / Espagne / Benelux', priceFilter: true, offByDefault: true,
    url: (q, min, max) => `https://www.marktplaats.nl/q/${e(q)}/#PriceCentsFrom:${min * 100}|PriceCentsTo:${max * 100}`,
  },
  // International
  {
    id: 'google', name: 'Google Shopping', region: 'International', priceFilter: true,
    url: (q, min, max) => `https://www.google.com/search?q=${e(q + ' occasion')}&tbm=shop&tbs=mr:1,price:1,ppr_min:${min},ppr_max:${max}`,
  },
  {
    id: 'etsy', name: 'Etsy (vintage)', region: 'International', priceFilter: true, offByDefault: true,
    url: (q, min, max) => `https://www.etsy.com/search?q=${e(q)}&min=${min}&max=${max}`,
  },
  { id: 'catawiki', name: 'Catawiki', region: 'International', priceFilter: false, offByDefault: true, url: (q) => `https://www.catawiki.com/fr/s?q=${e(q)}` },
];

export const defaultHidden = () => PLATFORMS.filter((p) => p.offByDefault).map((p) => p.id);

export function visiblePlatforms(hidden: string[] | undefined) {
  const h = hidden ?? defaultHidden();
  return PLATFORMS.filter((p) => !h.includes(p.id));
}

/** Où vérifier à combien ça se revend vraiment. */
export const PRICE_REFERENCES: { name: string; url: (q: string) => string }[] = [
  { name: 'eBay.ch vendus', url: (q) => `https://www.ebay.ch/sch/i.html?_nkw=${e(q)}&LH_Sold=1&LH_Complete=1` },
  { name: 'eBay.fr vendus', url: (q) => `https://www.ebay.fr/sch/i.html?_nkw=${e(q)}&LH_Sold=1&LH_Complete=1` },
  { name: 'eBay.de vendus', url: (q) => `https://www.ebay.de/sch/i.html?_nkw=${e(q)}&LH_Sold=1&LH_Complete=1` },
  { name: 'Back Market', url: (q) => `https://www.backmarket.fr/fr-fr/search?q=${e(q)}` },
  { name: 'Ricardo', url: (q) => `https://www.ricardo.ch/fr/s/${e(q)}/` },
  { name: 'Google Shopping', url: (q) => `https://www.google.com/search?q=${e(q)}&tbm=shop` },
];
