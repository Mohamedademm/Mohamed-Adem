# Variables d'environnement (serveur)

Source de verite : `server/src/config/env.js`, modele : `.env.example` (valeurs factices uniquement). Le fichier `.env` est ignore par git ; ne jamais committer de secret.

| Variable | Role |
| --- | --- |
| `MONGODB_URI` | Base MongoDB (jamais la production pour des essais ; tests : `portfolio_test` locale). |
| `JWT_SECRET` | Secret HS256 des sessions admin, 32 caracteres minimum, aleatoire. |
| `ADMIN_EMAIL` | E-mail du seul compte admin (pas d'inscription publique). |
| `ADMIN_PASSWORD_HASH` | Hash bcrypt du mot de passe admin (voir ci-dessous). |
| `CLIENT_ORIGIN` | Origine du front (CORS + controle CSRF `Origin`). |

## Generer ADMIN_PASSWORD_HASH

Le script lit le mot de passe sur l'entree standard uniquement (jamais en argument ni en variable d'environnement), ne l'affiche pas, n'ecrit aucun fichier et n'imprime que le hash. Minimum 12 caracteres, 72 octets maximum (limite bcrypt).

- Interactif (saisie masquee) : `node server/scripts/hash-password.js`
- Via un tube : `printf '%s' "$MOT_DE_PASSE" | node server/scripts/hash-password.js`

Copier la ligne affichee dans `.env` (`ADMIN_PASSWORD_HASH=...`). Entourer la valeur de guillemets simples si votre outil d'hebergement interprete `$`. Le mot de passe, lui, ne doit etre note nulle part dans le depot.

## API admin (resume)

Toutes les routes ci-dessous exigent le cookie de session ; les mutations exigent en plus l'en-tete `X-Requested-With: portfolio` (403 `CSRF_REJECTED` sinon).

- `GET /api/projects/admin`, `GET /api/projects/admin/:slug` : projets y compris brouillons (`published: false`). Les routes publiques n'exposent jamais un brouillon.
- `POST /api/projects`, `PUT /api/projects/:slug`, `DELETE /api/projects/:slug` : champs `published`, `featured`, `order` (entier 0-10000). Les slugs `admin` et `import-github` sont reserves.
- `GET /api/messages?page=&limit=` (reponse : `messages`, `page`, `limit`, `total`, `unread`), `GET|PATCH|DELETE /api/messages/:id` ; PATCH n'accepte que `{ "read": boolean }`.

## Autres variables serveur

| Variable | Role |
| --- | --- |
| `NODE_ENV` | `development` ou `test` uniquement en local ; toute autre valeur (ou absente) = production (cookie `Secure`, pas de stack dans les erreurs, secret JWT faible refuse). Le modele `.env.example` fournit `production` : ne le passer a `development` que sur la machine de dev. |
| `PORT` | Port d'ecoute (defaut 4000). |
| `TRUST_PROXY` | Nombre de proxys inverses de confiance pour `req.ip` (entier 0-10, defaut 0, jamais `true`). Indispensable derriere un proxy, sinon toutes les IP sont celles du proxy. |
| `GITHUB_TOKEN` | Optionnel : jeton lecture seule pour l'import GitHub (limite de debit plus haute). |

Seed : `node server/src/seed/run.js` ne tourne qu'avec `NODE_ENV=development|test` et une URI locale (sinon `--force-i-know`) ; il ne cree que les slugs absents (`--overwrite` pour ecraser).

## Variable de build (`scripts/build-prod.mjs`)

| Variable | Role |
| --- | --- |
| `BUILD_PROD_OUTDIR` | Optionnel : dossier de sortie de `npm run build:prod` (defaut `client/dist`). Le build VIDE ce dossier : il doit etre absent, vide ou une ancienne sortie de build (`index.html`, `theme-init.js`, `assets/`). Refuse s'il contient la racine du projet, ou s'il contient ou se trouve dans un dossier source (`client/src`, `client/public`, `server`, `scripts`, `docs`, `.git`, `.github`, `node_modules`). |

## Note de dependances

`rollup` est epingle a 4.62.0 (devDependency racine + `overrides`) pour forcer une version corrigee ; a retirer quand vite impose lui-meme une version >= celle-ci. `npm audit` complet signale vitest/tinypool (chaine de test seulement) : montee vitest 3 -> 5 a planifier sur une branche, jamais `npm audit fix --force` sans test.

## Hebergement (modele, sans accord A1)

`render.yaml` (racine) est un MODELE inactif : valeurs factices, secrets en `sync: false` (a saisir dans le tableau de bord de l'hebergeur). `CLIENT_ORIGIN` doit etre l'origine https exacte du front. `TRUST_PROXY=1` derriere un seul proxy. Voir `docs/DEPLOIEMENT.md`.
