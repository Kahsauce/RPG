# Revente Duo

Application mobile (PWA) d'achat-revente à deux : **recherche d'objets** et **compta partagée**.
Une seule app pour Android et iPhone, à installer depuis le navigateur (pas besoin de store).

## Fonctionnalités

### Compta
- **Apports** par personne (ex. 50.– chacun, ou 20 / 80).
- **Achats** : prix + frais (port, essence…) sortent de la caisse commune.
- **Ventes** : prix de revente − frais de vente reviennent dans la caisse.
- **Disponible** = apports − achats − frais + ventes nettes − retraits → montant pour le prochain achat.
- **Retraits** par personne, déduits du disponible et de la part de la personne (bloqué si la caisse ne suffit pas, avertissement si on dépasse sa part).
- **Division claire** : pour chacun → apporté, retiré, part des bénéfices, *sa part* ; en commun → caisse + stock.
  Toujours : part A + part B = caisse + stock.
- Bénéfices / pertes partagés **au prorata des apports** (à la date de chaque vente) ou selon un **% fixe** (réglages).

### Recherche
- **Rentable avec le solde** : objets repérés (achat max visé / revente estimée) filtrés selon l'argent disponible,
  et statistiques de vos propres ventes par catégorie (bénéfice moyen, rendement, délai de revente).
- **Recherche par tranche de prix, sans doublon** : l'app mémorise les tranches déjà cherchées par mot-clé.
  Après 0–100, une demande 0–234 ne propose que **100–234** ; 0–300 après 0–50 et 100–200 donne 50–100 et 200–300.
  Mémoire réglable (1 j, 3 j, 7 j, 30 j, toujours), car de nouvelles annonces arrivent.
- Liens directs avec filtre de prix : Ricardo, Facebook Marketplace, eBay, Vinted, Leboncoin (Tutti/Anibis : prix à régler sur le site).
  Les formats d'URL sont dans `src/lib/links.ts`.

## Lancer en local

```bash
cd revente
npm install
npm run dev      # http://localhost:5173 (et sur le réseau local pour tester sur téléphone)
npm test         # tests de la compta et des tranches
npm run build    # version de production dans dist/
```

## Synchro entre les deux téléphones (Supabase, gratuit)

Sans synchro, les données restent sur le téléphone (sauvegarde possible en JSON dans les réglages).

1. Créer un projet sur https://supabase.com (gratuit).
2. SQL Editor → coller le contenu de `supabase.sql` → Run.
3. Project Settings → API : copier **Project URL** et **anon public key**.
4. Soit les mettre dans `.env` (voir `.env.example`) avant le build, soit les saisir dans **Réglages** de l'app.
5. Sur les deux téléphones, saisir le **même code du duo** (long, difficile à deviner) → Connecter.

> Sécurité : la clé anon + le code du duo donnent accès aux données. Suffisant entre deux associés ;
> pour plus, ajouter une vraie connexion (Supabase Auth).

## Mettre en ligne pour l'installer sur les téléphones

Il faut une adresse HTTPS. Le plus simple : **Netlify** ou **Vercel** (gratuit), en connectant ce dépôt avec
dossier de base `revente`, commande `npm run build`, dossier publié `dist`
(ou glisser-déposer le dossier `dist` sur https://app.netlify.com/drop).

Puis :
- **Android (Chrome)** : menu ⋮ → « Installer l'application ».
- **iPhone (Safari)** : Partager → « Sur l'écran d'accueil ».
