# Deploiement (modele, hebergeur du back-end non choisi : accord A1)

Rien n'est deploye ni relie. Ce document decrit l'etat prepare et la procedure.

## Front (Vercel, statique)
- `vercel.json` : `npm ci`, `npm run build:prod` (exige `VITE_SITE_URL`, origine https seule), sortie `client/dist`.
- `/admin/` : page dédiée `admin/index.html` (coquille vide `noindex`, générée par le prérendu) ; `/admin/*` : rewrite `/admin/(.*)` vers cette page. `/index.html` ne convient pas (redirection vers `/fr/`). Vérifier après déploiement : `/admin/` et `/admin/login/` = 200.
- Sans serveur : tant que `vercel.json` ne reecrit pas `/api`, `build:prod` pose `VITE_NO_API=1`. Le formulaire de contact et le CV sont remplaces par les profils publics ; ils reviennent au build qui suit l'ajout du rewrite.
- En-tetes : CSP en Report-Only, Permissions-Policy, COOP, noindex et no-store sur `/admin*`.

## Back-end (apres A1)
`render.yaml` est un modele : renommer/activer apres accord, saisir les secrets dans le tableau de bord (`MONGODB_URI`, `JWT_SECRET` >= 32 caracteres aleatoires, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` via `docs/ENV.md`). Base : MongoDB Atlas, jamais la base de production pour des essais. Sante : `GET /api/health`.

## Brancher /api (un seul champ a remplir)
Le cookie de session est `SameSite=Strict` : l'API doit etre servie sur la MEME origine que le front, donc par un rewrite. Aucun n'est present, car l'URL n'existe pas encore. Une fois l'URL de l'API connue (`<URL_API>`, ex. fournie par l'hebergeur choisi), ajouter dans `vercel.json`, tableau `rewrites`, AVANT le repli /admin :

```json
{ "source": "/api/:path*", "destination": "<URL_API>/api/:path*" }
```

Puis : `CLIENT_ORIGIN` cote API = origine du front ; `TRUST_PROXY=1` ; la CSP `connect-src 'self'` reste valable (meme origine). Mettre a jour le test `hosting.test.js` (il interdit aujourd'hui tout rewrite /api) pour exiger ce rewrite.

## Verification en staging (jamais production, avec accord)
`curl -i` des CORPS et en-tetes : `/admin/` = 200 + index ; `/api/health` JSON ; login admin avec cookie ; PDF servi avec `nosniff` ; API eteinte = site public intact ; limite de taille du proxy sur un PDF de 5 Mo (NON mesuree). Lire les rapports CSP (console) puis passer en `Content-Security-Policy` bloquant.
