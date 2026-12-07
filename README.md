# Portfolio

Portfolio full-stack : client React (Vite 7, Tailwind 3.4) et API Express 5.
Specification : `docs/CAHIER_DES_CHARGES.md` ; plan : `docs/PLAN_DE_TRAVAIL.md`.

## Prerequis
- Node.js 24 (voir `.nvmrc`) et npm 11.
- Aucun binaire natif de la liste interdite (rolldown, @tailwindcss/oxide, lightningcss).

## Installation
```
npm install
cp .env.example .env   # puis adapter les valeurs factices (jamais de secret commite)
```

## Scripts (racine)
| Commande | Effet |
| --- | --- |
| `npm run dev` | Vite (5173) + API (4000), proxy `/api` |
| `npm run lint` | ESLint 9 (flat config) |
| `npm test` | Vitest (client et serveur) |
| `npm run build` | Build du client pour dev/CI (hote factice `example.invalid` tolere) |
| `npm run build:prod` | Build de publication (voir ci-dessous) |

### build:prod
`VITE_SITE_URL=https://mon-domaine.tld npm run build:prod` echoue (code 1) si :
- `VITE_SITE_URL` est absent, non https, invalide ou `example.invalid` ;
- le registre `client/src/content/provisional.js` contient encore des entrees (contournement : `ALLOW_PROVISIONAL=1`) ;
- `example.invalid` apparait dans `client/dist` apres le build.
Il lance le build Vite puis ecrit `sitemap.xml` et `robots.txt` avec l'URL fournie directement dans `client/dist` (`writeSeoFiles` de `scripts/gen-sitemap.mjs`) : aucun fichier suivi par git n'est modifie (`client/public` garde les placeholders, utilises par `npm run build`/CI).
Le fichier `.env` n'est pas lu : passer la variable dans l'environnement. Pas de `hreflang` tant que la langue n'est pas dans l'URL (phase 6).

Verification : `GET http://localhost:4000/api/health` renvoie `{"status":"ok"}`.

## Structure
```
client/   React + Vite + Tailwind (src/App.jsx, src/main.jsx)
server/   Express (src/app.js, src/server.js, src/config/env.js) et tests/
docs/     cahier des charges, plan, verdicts
.github/  CI (lint, test, build ; aucun secret, aucun deploiement)
```

## Variables d'environnement
Voir `.env.example`. Le serveur refuse de demarrer si une variable obligatoire manque
(le message nomme la variable, jamais sa valeur).

- `NODE_ENV` : seules les valeurs explicites `development` et `test` desactivent le mode production
  (sinon : pas de stack dans les erreurs, cookie `Secure`). Valeur absente ou inconnue = production.
- `TRUST_PROXY` : nombre de sauts de reverse proxy a croire pour l'IP client (entier 0-10, defaut 0, jamais `true`).
- `JWT_SECRET` : 32 caracteres minimum.
- Le serveur se connecte a MongoDB (`MONGODB_URI`) au demarrage et s'arrete avec une erreur explicite si c'est impossible.
- Tests Mongo reels : uniquement avec `TEST_MONGO_URI` (base locale `portfolio_test`), sinon ignores explicitement.

## Avertissement
Ne jamais utiliser Atlas ni une base de production pour les tests : utiliser un MongoDB local
(base `portfolio_test`) et la variable `TEST_MONGO_URI`. Aucun vrai e-mail dans les tests
(domaine `example.test`).
