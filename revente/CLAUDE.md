# Revente Duo : contexte pour Claude Code

App mobile (PWA) d'achat-revente pour **2 associés** (l'un sur Android, l'autre sur iPhone).
Langue de l'app et des échanges : **français** ; monnaie par défaut **CHF** ; utilisateurs en Suisse romande.

## Stack
- React 19 + TypeScript + Vite, PWA via `vite-plugin-pwa` (installée depuis le navigateur, pas de store).
- Pas de framework CSS : `src/styles.css`, mobile d'abord.
- Données : local (localStorage) + synchro Supabase (`src/lib/sync.ts`, `src/lib/store.tsx`).
- Tests : `npm test` (vitest) : compta et tranches de prix dans `src/lib/logic.test.ts`.

## Commandes (dans `revente/`)
`npm install` · `npm run dev` · `npm test` · `npm run build`

## Fonctionnel (décisions prises avec l'utilisateur)
- **Compta** (`src/lib/ledger.ts`) : apports par personne, achats (prix + frais) payés par la caisse commune,
  ventes (prix − frais) qui y reviennent, retraits par personne. Disponible = apports − achats + ventes nettes − retraits.
  Bénéfices/pertes partagés **au prorata des apports à la date de chaque vente** (défaut) ou % fixe.
  Invariant : part A + part B = caisse + stock.
- **Recherche par tranches sans doublon** (`src/lib/ranges.ts`) : après 0–100, une demande 0–234 ne propose que 100–234.
  Historique par mot-clé, mémoire réglable (défaut 7 jours).
- **Objets repérés** (watchlist : achat max / revente estimée) filtrés par le solde, + stats par catégorie des ventes passées.
- **Sites** (`src/lib/links.ts`) : ~20 sites par pays, liens avec filtre de prix. Formats d'URL **non vérifiés** sur les vrais sites.
- **Photos** sur achats et objets repérés : compressées côté téléphone, envoyées dans le bucket Supabase `photos`.
- **Pas de mot de passe** (choix de l'utilisateur) : un « code du duo » (≥ 8 caractères) partagé entre les 2 téléphones.

## Supabase
- Projet : `https://yteqtizlxqbyfunbtznr.supabase.co`, clé **publishable** intégrée dans `src/lib/sync.ts` (publique par conception).
- **Ne jamais** utiliser ni committer de clé `sb_secret_...`.
- Schéma et règles : `supabase.sql` (table `records` en last-write-wins, RLS par en-tête `x-duo-code`, grants anon, bucket photos en insert seul).
- Temps réel : simple signal broadcast « changed » sur un canal dérivé (SHA-256) du code ; l'autre téléphone recharge.
- Dépôt GitHub **public**, d'où la protection par le code du duo.

## Déploiement
- Netlify, projet `revente-duo` → https://revente-duo.netlify.app, branche `claude/resale-search-app-p7p5cd`,
  config dans `../netlify.toml` (base `revente`). Chaque push redéploie.
- Netlify injecte un bandeau « Powered by Netlify » : masqué par `src/main.tsx` (éléments fixes hors de `#root`).

## Pistes en attente
- Recherche **automatique** de bonnes affaires : eBay Browse API (officielle, gratuite, compte développeur requis),
  via une Supabase Edge Function planifiée + onglet « Bonnes affaires » + notifications. Les autres sites n'ont pas d'API publique.
- Estimation de revente via les ventes conclues eBay ; plus tard, estimation par IA (titre + photo).
- Faire vérifier par l'utilisateur quels liens de sites filtrent bien les prix.
