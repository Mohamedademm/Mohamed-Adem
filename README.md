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

## Administration
Panneau sous `/admin` (connexion, tableau de bord, projets FR/EN, boite de messages). Un seul compte, aucune inscription publique.

- Variables serveur : `ADMIN_EMAIL` (e-mail du compte), `ADMIN_PASSWORD_HASH` (hash bcrypt), `JWT_SECRET` (32 caracteres min.), `CLIENT_ORIGIN`. Details : `docs/ENV.md`.
- Generer le hash : `node server/scripts/hash-password.js` (saisie masquee) ou `printf '%s' "$MOT_DE_PASSE" | node server/scripts/hash-password.js`. Le mot de passe est lu sur stdin uniquement, jamais affiche ni ecrit ; seul le hash sort. Copier ce hash dans `.env` (ignore par git), jamais le mot de passe.
- Session : JWT HS256 dans un cookie `httpOnly`, `SameSite=Strict`, `Secure` en production, 2 h. Toute mutation exige l'en-tete `X-Requested-With: portfolio` (403 `CSRF_REJECTED` sinon). Rien en `localStorage`/`sessionStorage`.
- Les pages `/admin` sont `noindex, nofollow` (balise posee par le JS de l'admin ; une balise statique n'est pas applicable a la SPA publique, donc `Disallow: /admin` dans `robots.txt` et dans le modele de `scripts/gen-sitemap.mjs`), absentes du sitemap et chargees dans un chunk separe, textes admin compris (`admin/registerLocales.js`). Pour un `noindex` serveur, ajouter `X-Robots-Tag: noindex` sur `/admin*` chez l'hebergeur. Le contenu des messages est affiche en texte, jamais en HTML.
- Session expiree (401 en cours d'usage) : retour a `/admin/login` avec le message « Votre session a expire » ; le brouillon du formulaire projet est garde en memoire React seulement (jamais en stockage), restaure au retour sur le meme formulaire, efface a la deconnexion volontaire.
- Erreurs 400 : le serveur les renvoie sous `error.details` (`{ "title.fr": "message" }`) ; `api/admin.js` les normalise en `err.fields` (verrouille par `ProjectForm.e2e.test.jsx`, vrai serveur).
- Test bout en bout : `server/tests/admin-e2e.test.js` (vrai client `api/admin.js` contre la vraie app Express, depots en memoire, e-mails en `example.test`).
- Deconnexion = revocation : un compteur de session cote serveur (en memoire) est incremente au logout (uniquement avec une session valide) et compare par `requireAdmin` ; un ancien jeton rejoue renvoie 401. Un redemarrage du serveur invalide aussi tous les jetons (identifiant de demarrage aleatoire).
- Limiteur de connexion : par IP (5 echecs / 15 min) ET par compte hache (10 echecs / 5 min, fenetre fixe courte que les requetes bloquees ne prolongent pas, remise a zero par un succes). Compromis : un tiers peut bloquer le compte au plus 5 min par fenetre, mais pas l'admin qui se connecte depuis l'IP de sa derniere connexion reussie (memorisee 24 h, en memoire). Derriere un proxy, regler `TRUST_PROXY` sinon toutes les IP se confondent.
- Reponses `/api/*` : `X-Robots-Tag: noindex, nofollow`. Le cout bcrypt du faux hash de login suit celui du hash configure (constante `server/src/config/bcrypt.js`).
- Limites : un seul compte, limiteurs et revocation en memoire (non partages entre instances, perdus au redemarrage), non teste contre une vraie base MongoDB ni en production.

## Avertissement
Ne jamais utiliser Atlas ni une base de production pour les tests : utiliser un MongoDB local
(base `portfolio_test`) et la variable `TEST_MONGO_URI`. Aucun vrai e-mail dans les tests
(domaine `example.test`).
