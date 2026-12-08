# Verdict Phase 5 : Administration (Boss)

Verdict non applique sans l'accord de Mohamed. Aucun commit/push effectue.

## Verdict par tache

| Tache | Verdict | Raison |
|---|---|---|
| T5.1 Serveur admin | PASS avec reserves | 148 tests verts, rouge sans correctif cite (requireAdmin, CSRF, brouillons, PATCH strict, slugs reserves, hash-password). Reserves : S1, S2 ci-dessous. |
| T5.2 Socle client | PASS avec reserves | Chunk admin separe, noindex, pas de localStorage, 12 tests rouges sous mutation. Reserves : R2 (session expiree), locales dans le bundle public. |
| T5.3 Login/Dashboard/Messages | PASS | 22 tests, rendu texte seul, dialogue valide en vrai Chrome (piege de focus, Echap, retour du focus). |
| T5.4 Projets admin | FAIL partiel | Le Defaut D3 (erreurs de champ `details` vs `fields`) casse l'affichage des erreurs 400 en reel. Textes sans accents hors catalogues (D5). |
| T5.5 Integration + README | PASS | 8 tests sans fetch mocke ; rouge sans CSRF (6 tests) et sans requireAdmin. |
| **Global** | **FAIL conditionnel** | Fonctionnel et solide sur CSRF/auth/injection, mais S1, S2 et D3 sont a corriger avant toute mise en ligne. Utilisable en local en l'etat. |

## Constat et preuves

- Rejoue par la revue integrite : lint propre, client 34 fichiers / 375 tests verts, serveur 15 fichiers / 156 tests verts (1 skip = `describe.skip` sans `TEST_MONGO_URI`), `build` et `build:prod` OK, arbre git identique avant/apres. Chunk `AdminRoutes-*.js` separe (7,21 kB), `/admin` absent du sitemap.
- Mutations sur copie, toutes detectees : DELETE message sans `requireAdmin` ('admin messages > every route answers 401 without cookie'), en-tete CSRF retire (7 rouges client, 6 serveur dont 'CSRF : mutation avec cookie valide mais sans en-tete refusee 403, rien cree'), liste publique avec brouillons ('public list never returns a draft').
- Pentest local par supertest (sans toucher a la production) : 11 routes admin en 401 sans cookie valide (expire, falsifie, alg none, mauvais role) ; 6 mutations en 403 sans CSRF ou avec Origin hostile ; injections `$`, `__proto__`, `tech[$ne]` refusees ; brouillons absents du public ; URL `javascript:`/`data:` refusees ; cookie httpOnly, Secure, SameSite=Strict ; pas de stack en prod.
- Design en Chrome headless : 30 combinaisons (360/768/1440, clair/sombre), sans debordement, cibles >= 44 px, contraste calcule >= 4.5:1, dialogue et resume d'erreurs accessibles, reduced-motion respecte.
- Aucun `dangerouslySetInnerHTML`/`innerHTML`/jeton en localStorage dans l'admin.

## Defauts confirmes a corriger (priorises)

1. **S1 (majeur)** : logout ne revoque pas le JWT. Le cookie rejoue reste valide jusqu'a 2 h (`/api/auth/me` et `/api/messages` repondent 200). Corriger : jti avec liste de revocation, ou compteur de session ; test de rejeu apres logout. Fichiers : `server/src/controllers/auth.js`, `server/src/middleware/requireAdmin.js`.
2. **S2 (majeur)** : oracle de temporisation sur l'e-mail. `DUMMY_HASH` au cout 10 contre un hash reel au cout 12 (environ 64 ms contre 284 ms). Corriger : deduire le cout via `bcrypt.getRounds` du hash configure. Fichiers : `server/src/controllers/auth.js:9`, `server/scripts/hash-password.js:11`.
3. **D3 (majeur)** : le serveur renvoie les erreurs de champ dans `error.details` (chaines) alors que `client/src/api/admin.js` lit `error.fields` (tableaux). En reel, les erreurs 400 par champ n'apparaissent pas. Le test passe seulement avec un `fields` simule. Corriger l'adaptateur et ajouter un test e2e contre le vrai serveur.
4. **R2 (majeur)** : session expiree en cours d'usage, redirection muette vers login ; `common.sessionExpired` existe mais n'est jamais utilise. Contenu de formulaire perdu sans message.
5. **D5 / R1 design (majeur)** : `Projects/strings.js` sans accents ('Reessayer', 'Publie', 'Identite') et hors catalogues ; a migrer dans `admin.fr.js`/`admin.en.js` par un seul agent (T5.2).
6. S3 : pas de `Disallow: /admin` dans robots.txt ni de `X-Robots-Tag` serveur (noindex seulement en JS).
7. S4 : verrouillage login par IP seule ; le bon mot de passe est refuse en 429 apres 5 echecs ; documenter `TRUST_PROXY`.
8. R3, R4, R5 design : validation vide du login uniquement native ; etat d'erreur de la liste projets sans distinction reseau/500 ; fond du dialogue non inerte, focus sur body apres connexion.
9. Mineurs : locales admin (environ 4,8 Ko) dans le bundle d'entree public ; slug `new` non reserve cote serveur ; fichiers hors perimetre modifies (`.env.example`, `Project.js`, `i18n.test.jsx`, `catalog.js`) ; ordre des projets par champ numerique seulement.

## Non prouve

- Mongoose contre une vraie base MongoDB (requetes construites avec modeles factices uniquement).
- Mode TTY (saisie masquee) de `hash-password.js`.
- Rendu navigateur reel des messages XSS stockes, CSP, logs serveur en production.
- Lecteur d'ecran, Firefox/Safari, flux 'Mettre en avant' / 'Repasser en brouillon', echec de suppression, thème clair vu a l'oeil.
- Le premier `npm test` de la revue integrite a affiche 'Lifecycle script test failed' une fois ; deux rejeux verts, non reproduit (flaky possible de `startup.test.js`).
- La validation d'id (400/404) n'a pas de test rouge propre.
- Correctif d'espacement des liens du resume d'erreurs (44 px) non remesure.

## Ameliorations proposees

- Ajouter un test e2e 'erreur 400 par champ' (vrai serveur, vrai `api/admin.js`) pour verrouiller D3.
- CSP stricte (`script-src 'self'`) et `X-Robots-Tag: noindex` sur `/admin*` au niveau de l'hebergeur.
- Limiteur de connexion par e-mail en plus de l'IP, avec delai progressif.
- Rendre le fond inerte (`inert`) quand le dialogue est ouvert et rendre le focus a `main` apres connexion.

## Mode d'emploi : lancer l'admin en local (sans secret dans ce fichier)

Prerequis : Node, et **MongoDB local en marche** (par exemple `mongodb://localhost:27017/portfolio`). Jamais la base de production.
1. Copier `.env.example` vers `.env` (ignore par git) et definir : `NODE_ENV=development`, `PORT`, `MONGODB_URI` (base locale), `JWT_SECRET` (chaine aleatoire longue, propre a toi), `ADMIN_EMAIL` (adresse a toi), `ADMIN_PASSWORD_HASH`, `CLIENT_ORIGIN=http://localhost:5173`, `TRUST_PROXY=0`.
2. Generer le hash : depuis `server/`, lancer `node scripts/hash-password.js`, saisir le mot de passe (12 caracteres minimum, saisie masquee) ou le passer par tube sur stdin. Le script n'imprime que le hash bcrypt. Le mettre dans `ADMIN_PASSWORD_HASH`. Ne jamais mettre le mot de passe en argument ni dans un fichier. Details : `docs/ENV.md`.
3. Lancer le serveur et le client (scripts npm du README, section Administration), puis ouvrir `http://localhost:5173/admin/login`.
4. Limite connue : 5 echecs de login par IP verrouillent la connexion (429) pendant la fenetre du limiteur ; le jeton reste valide apres logout tant que S1 n'est pas corrige.

## Decisions pour Mohamed

1. Faire corriger S1, S2, D3, R2 et D5 avant toute mise en ligne (recommande : oui) ?
2. Autoriser un pentest Strix/claude-security complet, uniquement sur copie locale ou conteneur jetable avec MongoDB de test (accord explicite requis) ?
3. Accepter ou non la valeur par defaut `published=true` (l'admin choisit 'brouillon' explicitement) et les slugs reserves `admin`, `import-github` (et ajouter `new`) ?
4. Autoriser un commit de la phase 5 apres corrections (aucun commit effectue a ce jour).

## Propositions suivantes

- Phase 5b (corrections) : S1, S2, D3, R2, D5, S3, avec tests rouge/vert ; un seul agent sur les traductions.
- Test d'integration contre une vraie MongoDB locale (`TEST_MONGO_URI`) pour lever le non-prouve mongoose.
- Revue design-critique en navigateur non headless et audit accessibilite complet avant livraison.
- Remplacer `testUtils.jsx` par `@testing-library/user-event` (installation soumise a verification Boss et a ton autorisation).
