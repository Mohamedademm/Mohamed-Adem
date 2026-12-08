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
