# Verdict Boss : phases 1 a 3 (Portfolio)

Date : 2026-12-06. Aucun commit. Verdict non applique sans accord de Mohamed.

## Phase 1 : fondations (deps, app Express, build)

**Constat** : dependances installees (client : gsap 3.15.1, @gsap/react, lucide-react, clsx ; serveur : mongoose 9.13.2, bcryptjs, jsonwebtoken, cookie-parser). `createApp({env, register})`, surcharge rollup 4.62.0, concurrently ajoute en devDependency racine.

**Preuve** : rejeu des revues : lint vert, 76 tests serveur et 35 client verts, build client vert (83 ko gz), `npm ls rolldown @tailwindcss/oxide lightningcss` vide, `npm audit --omit=dev` = 0. 3 vulnerabilites dev-only (vitest, tinypool, @vitest/mocker). `package.json:14,21,26-30`, `server/src/app.js:10,30`.

**Verdict : PASS conditionnel.** Raisons : criteres T1.1 respectes ; reserves : `trust proxy` absent, `server.js` ne branche rien (voir S1), decisions non consignees.

**Ameliorations** : test dedie "route enregistree via register renvoie son CORPS et precede le 404" ; note dans le README sur la surcharge rollup (liee a App Control, condition de retrait, integrite du lockfile verifiee).

## Phase 2 : design system (tokens, composants, Starfield, DesignDemo)

**Constat** : `tokens.css`, `base.css`, `tailwind.config.js`, 8 composants UI, Starfield, page DesignDemo (non routee).

**Preuve** : client 35/35 ; mutations nommees : `tokens: body text contrast >= 4.5 (dark)`, `tokens: no hardcoded hex outside tokens.css`, `Button renders <a> with href`, `Nav toggle sets aria-expanded`, `ThemeToggle persists data-theme`, `Starfield > does not start rAF under reduced motion`, `star count capped`, `DesignDemo reduced motion: states it and never loads gsap` ; `cmp` identique apres restauration. Chrome headless : pas de debordement a 360 px, cibles >= 44 px (rapport T2.4, non rejoue par Boss). Contrastes calcules par la revue design.

**Verdict : PASS avec reserves (2 defauts de contraste en theme clair, rendu non verifie).** Raisons : `base.css` non importe dans `main.jsx` (styles non charges en l'etat), route `/design` absente, polices non telechargees, theme clair sans rendu navigateur reel, Starfield ne suit pas le changement de theme.

**Ameliorations** : test Playwright (ou Chrome headless scripte) de debordement a 360/768/1280/1920 px + axe-core sur DesignDemo ; observer `data-theme` dans Starfield.

## Phase 3 : API serveur (schemas, auth, projets, contact, import GitHub, seed)

**Constat** : schemas Zod stricts, modeles Mongoose, depots memoire/Mongo, auth JWT cookie HttpOnly, CSRF par en-tete, CRUD projets, contact avec honeypot et quota par IP hashee, import GitHub a hote fixe, seed de 9 projets.

**Preuve** : serveur 76 tests verts. Sondes de securite : NoSQL injection, mass assignment, CSRF, brute force : tous rejetes (400/403/429) ; SSRF GitHub impossible par construction ; `npm audit --omit=dev` = 0. Mutations nommees dans les rapports T3.1 a T3.6 (ex. `project schema rejects unknown field`, `jwt signed with another HS algorithm is rejected`, `honeypot filled stores nothing`), `cmp` identique. Rejeu Boss-side (lens proofs) : 3 mutations tirees detectees (jwt, honeypot, plafond d'etoiles).

**Verdict : FAIL (en l'etat, non deployable).** Raisons : `server/src/server.js:11` ne monte aucune route ni connexion Mongo, donc tout `/api/*` hors health repond 404 en reel (S1, critique) ; les tests valident des assemblages de test. Code des routes par ailleurs solide. Le FAIL se leve par correction de S1 + S2 + S3.

**Ameliorations** : extraire `buildApp(env, repos)` commun a `server.js` et aux tests d'integration ; verifier `payload.sub === ADMIN_EMAIL`.

## Defauts confirmes a corriger (par priorite)

| # | Sev. | Fichier | Correctif propose |
|---|------|---------|-------------------|
| S1 | Critique | `server/src/server.js:11` | Connecter Mongo, creer les repos, `register` montant `/api/auth`, `/api/projects/import-github` AVANT `/api/projects`, `/api/projects`, `/api` (contact) ; test d'integration sur l'assemblage reel |
| S2/F4 | Majeur | `server/src/app.js:14` | Variable `TRUST_PROXY` (nombre de sauts, zod, 0 par defaut) + `app.set('trust proxy', n)` + test X-Forwarded-For ; documenter dans `.env.example` |
| S3 | Majeur | `server/src/config/env.js:4` | NODE_ENV obligatoire ou defaut `production` (fuite de stack, cookie sans Secure) |
| A1 | Majeur | `tokens.css` (clair) | `--color-success` vers `#166534` (4.24:1 actuel) + cas dans `tokens.test.js` |
| D-main | Majeur | `client/src/main.jsx` | `import './styles/base.css'` ; ajouter route lazy `/design` dans `App.jsx` |
| A2 | Mineur | `tokens.css` (clair) | `--color-border` vers `#7d6fa0` (2.96:1 actuel, seuil 3:1) |
| A3/A4 | Mineur | `Starfield.jsx:39-76` | Observer `data-theme`, attenuer le canvas en clair ; anti-rebond du resize (~150 ms) |
| S4 | Mineur | `controllers/contact.js:68` | `Cache-Control: no-store` sur `/api/auth/me` et `/api/messages`, pagination (max 100), TTL/plafond |
| S6 | Mineur | `middleware/requireAdmin.js:20` | Comparer `sub` a ADMIN_EMAIL, iss/aud, JWT_SECRET >= 32, cle HMAC IP derivee distincte |
| S7 | Mineur | `app.js:42`, `schemas/common.js` | Message fixe pour erreurs body-parser ; rejeter `username/password` dans `httpUrlSchema` |
| S5 | Mineur | client | Regle ESLint no-danger + test de rendu texte d'un message contenant `<script>` |
| T3.5 | Mineur | `tests/github.test.js` | Les tests `github 500 returns 502` et limite 1 Mo restent verts sans correctif : les durcir (corps JSON valide en 500, corps > 1 Mo reel) |
| T3.3 | Mineur | `tests/projects.test.js` | `PUT cannot change _id` ne depend pas du code T3.3 (schema strict) : test redondant, a assumer ou durcir |
| T3.2 | Mineur | `tests/auth.test.js` | Test de timing (seuil 20 ms) heuristique, fragile ; `jwt alg none` ne protege pas seul |
| F5 | Mineur | process | Depot sans commit : perimetre exclusif invisible dans git ; ecart `tokens.test.js` hors liste T2.1 |

## Non prouve / non verifie

- Depots Mongo reels (index uniques, 409 slug, `countSince`, seed sur base) : aucun test `TEST_MONGO_URI` (F2 proofs).
- Comportement derriere un vrai proxy ; cookie `Secure` en HTTPS reel.
- Rendu navigateur du theme clair, `color-mix` des halos, Starfield en mouvement reel, animations GSAP (captures masquees, cause supposee non confirmee).
- Debordement 360-1920 px : seul 360 px mesure par l'agent Design, aucune verification independante ; pas de Playwright installe.
- Critere T2.4 < 150 ko gz non teste (DesignDemo non routee, donc trivialement vrai).
- Rouge sans correctif non prouve pour `register` et la surcharge rollup.
- Skills : plusieurs SKILL.md non lus par les agents Dev ; frontend-design non lu par Design.
- Contenu du seed : 7 projets sur 9 `toConfirm:true`, medias vides, noms de depots multiples non confirmes.
- Les 3 vulnerabilites dev-only (vitest) non corrigees.
- Pas de scan claude-security complet ni de pentest isole effectue.

## Decisions a faire valider par Mohamed

1. **concurrently** (MIT, devDependency racine, pas de postinstall) : accepter ?
2. **Surcharge rollup 4.62.0** (contournement App Control) : accepter, avec note de condition de retrait ?
3. **Polices** Space Grotesk et Inter en woff2 auto-hebergees : autoriser le telechargement (source, nom, taille a fournir) ou rester sur pile systeme ?
4. **trust proxy** : plateforme de deploiement (Vercel/Render/nginx) et nombre de sauts.
5. **NODE_ENV** : defaut `production` ou obligatoire.
6. **vitest 5.x** (majeur, risque App Control/rolldown) ou accepter le risque dev-only par ecrit.
7. **Paquets non installes** : pino, @testing-library/user-event.
8. **Montage des routes et route `/design`** : autoriser Boss/Dev a modifier `server.js`, `app.js`, `App.jsx`, `main.jsx`.
9. **Style inline** `pointer-events:none` du Starfield (derogation) : tolere ?
10. **Cahier des charges** : BoutiqueKi est en PostgreSQL/Stripe selon le README (cahier dit MongoDB) : corriger le cahier.
11. **CSRF** ajoute sur `POST /api/contact` (non prevu au plan) : le front enverra `X-Requested-With: portfolio`.
12. Un premier commit pour rendre le perimetre verifiable par git (aucun commit sans votre demande).

## Propositions suivantes

Phases 4 a 9 (a confirmer avec le plan) :
- **Phase 4** : pages client (accueil, projets, detail, contact) branchees sur l'API, client HTTP avec en-tete CSRF.
- **Phase 5** : panneau admin (login, CRUD projets, liste messages en texte brut).
- **Phase 6** : i18n par un seul agent proprietaire des traductions.
- **Phase 7** : SEO (apres livraison des pages) : meta, sitemap, donnees structurees, Core Web Vitals.
- **Phase 8** : contenu, validation des 7 projets `toConfirm`, medias, textes marketing.
- **Phase 9** : deploiement (trust proxy, variables d'env, HTTPS, CI), pentest en environnement isole (jamais la production), claude-security.

Cinq ameliorations transverses :
1. Test d'integration `server.js` reel (buildApp commun) et tests Mongo conditionnes par `TEST_MONGO_URI` (conteneur jetable).
2. Test Playwright responsive 360/768/1280/1920 + axe-core, y compris theme clair.
3. Verdicts par phase systematiques dans `docs/` et en memoire partagee.
4. CI : lint, tests, build, `npm audit --omit=dev`, controle du perimetre.
5. Journal des decisions (concurrently, rollup, polices, trust proxy) dans `docs/DECISIONS.md`.
