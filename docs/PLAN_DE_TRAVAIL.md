# Plan de travail — Phases 1 a 3 (Boss, 2026-12-06)

Statut : plan a valider par Mohamed. Aucun bot ne produit avant accord. Pas de commit/push sans demande.
Source : docs/CAHIER_DES_CHARGES.md. Aucune installation hors liste ci-dessous sans verdict Boss + accord utilisateur (source, nom, taille).

## 0. Regles communes
- Machine : pas de binaire natif. Versions figees : Vite 7, @vitejs/plugin-react (variante Babel/SWC-free), Tailwind 3.4 (+ postcss, autoprefixer), Vitest 3, ESLint 9 (flat config), Node 24, Express 5, Mongoose 9, Zod. INTERDIT : rolldown, @tailwindcss/oxide, lightningcss, esbuild-wasm de remplacement non verifie, mongodb-memory-server.
- Reseau lent : un seul `npm install` par workspace, `package-lock.json` commite, pas de `npx` externe. Aucune dependance ajoutee hors liste sans Boss.
- Tests API : couche `repositories/` injectable. Tests unitaires/HTTP avec un depot en memoire (fake). Tests d'integration Mongo = optionnels, actifs seulement si `TEST_MONGO_URI` est defini (MongoDB local ou conteneur jetable, base nommee `portfolio_test`, jamais Atlas). Absent = `describe.skip` explicite, signale dans le verdict comme "non prouve".
- Secrets : seulement `.env.example` (valeurs factices `change-me`). `.env` dans `.gitignore`. Mot de passe admin fourni sous forme de hash bcrypt via variable d'environnement. Aucun e-mail reel dans tests/seed (domaine `example.test`).
- Contenu seed : descriptions d'apres README, tout chiffre non verifiable marque `"toConfirm": true`, jamais invente.
- Skills a lire par les agents : Dev = react-best-practices, composition-patterns, webapp-testing, core-web-vitals, performance ; Design = frontend-design, design-skills, gsap-core, gsap-react, gsap-scrolltrigger, fixing-motion-performance, improve-ui, /web-interface-guidelines ; Boss = code-review, claude-security (+ security-guidance si installe).
- Revue : l'agent auteur ne note jamais. Securite : relecture manuelle des Edit/Write de T3.x par Boss pendant l'ecriture.
- Preuve "rouge sans correctif" : pour chaque tache, l'auteur retire le correctif, cite les NOMS des tests en echec, restaure, verifie par `cmp` ; Boss rejoue.

## 1. Graphe d'execution
```
T1.1 -> T1.2 -> T1.3 (socle, sequence)
T1.3 -> [ Phase 2 : T2.1 -> T2.2/T2.3 -> T2.4 ]   (agent design)
T1.3 -> [ Phase 3 : T3.1 -> T3.2 -> T3.3/T3.4 -> T3.5 -> T3.6 ]   (agent dev)
Phases 2 et 3 en PARALLELE (dossiers disjoints : client/ vs server/).
Verdict Boss apres chaque phase. SEO : hors phases 1-3 (apres pages, phase 7).
```

## 2. Phase 1 — Socle (agent dev, sequence stricte)

### T1.1 Monorepo et outillage
- Fichiers exclusifs : `package.json` (racine, workspaces client/server, scripts `dev`, `lint`, `test`, `build`), `.gitignore`, `.editorconfig`, `.nvmrc`, `eslint.config.js` (racine), `.prettierrc`.
- Dependances : aucune. Sortie : arborescence `client/`, `server/` vides avec leur `package.json`.
- Acceptation : `npm install` OK sans binaire natif (`npm ls rolldown @tailwindcss/oxide lightningcss` vide) ; `.gitignore` ignore `.env`, `node_modules`, `dist`, `coverage`.
- Test qui echoue sans correctif : `scripts/check-repo.test.js`? Non — `server/tests/repo-hygiene.test.js` (T1.3) verifie `.gitignore` et absence de binaires natifs.

### T1.2 Squelettes client et serveur
- Fichiers exclusifs : `client/package.json`, `client/vite.config.js`, `client/index.html`, `client/src/main.jsx`, `client/src/App.jsx` (page vide + route `*`), `client/postcss.config.js`, `client/tailwind.config.js` (vide, rempli par T2.1), `server/package.json`, `server/src/app.js` (createApp sans listen), `server/src/server.js` (listen), `server/src/config/env.js` (validation Zod des variables, echec explicite si manquantes).
- Depend de : T1.1.
- Acceptation : `npm run dev` lance Vite (5173) et API (4000, proxy `/api`) ; `GET /api/health` renvoie le CORPS `{"status":"ok"}` (pas seulement 200) ; helmet, cors restreint a `CLIENT_ORIGIN`, rate-limit global, `express.json({limit:"100kb"})`, handler d'erreur sans stack en production.
- Tests (T1.3) rouges sans correctif : `health returns body {status:ok}`, `unknown route returns JSON 404 body`, `error handler hides stack when NODE_ENV=production`, `env refuses missing JWT_SECRET`.

### T1.3 Tests, CI, README, .env.example
- Fichiers exclusifs : `server/vitest.config.js`, `server/tests/health.test.js`, `server/tests/env.test.js`, `server/tests/repo-hygiene.test.js`, `client/vitest.config.js`, `client/src/App.test.jsx`, `.github/workflows/ci.yml`, `.env.example`, `README.md`.
- Depend de : T1.2.
- Acceptation : `npm test` vert ; CI = checkout, setup-node 24, `npm ci`, lint, test, build, avec actions epinglees par version majeure et `permissions: contents: read` ; aucun secret ni deploiement dans la CI ; `.env.example` contient toutes les variables lues par `env.js` (PORT, MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD_HASH, CLIENT_ORIGIN, GITHUB_TOKEN optionnel) avec valeurs factices ; README : prerequis, installation, scripts, structure, avertissement "jamais Atlas pour les tests".
- Tests rouges sans correctif : `repo-hygiene: .env is gitignored`, `repo-hygiene: .env.example has no real-looking secret (regex)`, `repo-hygiene: every env var read in env.js is documented in .env.example`.

## 3. Phase 2 — Design system (agent design ; depend de T1.3 ; parallele a la phase 3)
Perimetre exclusif : `client/src/styles/`, `client/src/components/ui/`, `client/src/components/fx/`, `client/src/pages/DesignDemo.jsx`, `client/tailwind.config.js`, `client/public/fonts/`. Interdit : `server/`, i18n, `App.jsx` sauf une route `/design` ajoutee par T2.4 (T1.2 en reste proprietaire, coordination via Boss).

### T2.1 Tokens et typographie
- Fichiers : `client/src/styles/tokens.css`, `client/src/styles/base.css`, `client/tailwind.config.js`.
- Contenu : couleurs (fond nuit, accent `#c770f0`, indigo, etats), espacements, rayons, ombres/halos, durees/easings, themes sombre (defaut) et clair via `data-theme`, Space Grotesk + Inter auto-heberges (fichiers woff2 telecharges avec accord utilisateur ; sinon pile systeme en repli, pas de Google Fonts distant), `font-display: swap`.
- Acceptation : contraste texte/fond >= 4.5:1 et accent sur fond >= 3:1 prouve par un test calculant les ratios depuis les tokens ; aucun hex code en dur hors `tokens.css`.
- Test rouge sans correctif : `tokens: body text contrast >= 4.5 (dark and light)`, `tokens: no hardcoded hex outside tokens.css`.

### T2.2 Composants UI (parallele avec T2.3 apres T2.1)
- Fichiers : `client/src/components/ui/{Button,Card,GlassCard,BentoGrid,Nav,Tag,Section,ThemeToggle}.jsx` + `*.test.jsx`.
- Skills : composition-patterns, frontend-design, improve-ui, /web-interface-guidelines.
- Acceptation : navigation clavier complete, focus visible, `aria-*` corrects, cibles tactiles >= 44 px, bouton rendu en `<a>` ou `<button>` selon `href`, aucun style inline en dur, menu mobile 360 px sans debordement.
- Tests rouges : `Button renders <a> with href`, `Button disabled is not focusable-activatable`, `Nav toggle sets aria-expanded`, `ThemeToggle persists data-theme`, `BentoGrid has no horizontal overflow at 360px (class contract)`.

### T2.3 Starfield canvas
- Fichiers : `client/src/components/fx/Starfield.jsx`, `client/src/components/fx/useReducedMotion.js`, `client/src/components/fx/Starfield.test.jsx`.
- Skills : fixing-motion-performance, core-web-vitals.
- Acceptation : un seul canvas `aria-hidden`, `pointer-events:none`, nombre d'etoiles borne et proportionnel a la surface (plafond), boucle `requestAnimationFrame` suspendue si onglet cache (visibilitychange) et annulee au demontage, aucune boucle si `prefers-reduced-motion` (image fixe), DPR plafonne a 2.
- Tests rouges : `Starfield does not start rAF under reduced motion`, `Starfield cancels rAF and listeners on unmount`, `Starfield star count capped`.

### T2.4 Page de demonstration
- Fichiers : `client/src/pages/DesignDemo.jsx` (+ ligne de route sous accord Boss), `client/src/pages/DesignDemo.test.jsx`.
- Depend de : T2.2, T2.3.
- Acceptation : montre tokens, tous les composants, deux themes, etat reduit-mouvement ; build sans avertissement ; entree JS initiale < 150 ko gz (GSAP charge en dynamique, pas dans le bundle initial).
- Preuve : captures Playwright 360/768/1440 uniquement si Playwright est deja present, sinon marque "non verifie" (pas d'installation sans accord). Critique : design-critique + accessibility-audit par Boss.

## 4. Phase 3 — API (agent dev ; depend de T1.3 ; parallele a la phase 2)
Perimetre exclusif : `server/src/{models,schemas,repositories,routes,controllers,middleware,services,seed}/` et `server/tests/`. Interdit : `client/`, fichiers de la phase 1 sauf ajout de variables a `env.js` / `.env.example` coordonne via Boss.

### T3.1 Modeles et schemas Zod
- Fichiers : `server/src/models/{Project,Message,Admin}.js`, `server/src/schemas/{project,message,auth}.js`, `server/src/repositories/{index,memory}.js`, `server/tests/schemas.test.js`.
- Project : `slug` unique, `title{fr,en}`, `summary{fr,en}`, `problem/solution/result{fr,en}`, `stack[]`, `role`, `repos[]` (URL https github), `demo{type,url}`, `media[]`, `featured`, `order`, `toConfirm`. Message : nom, email, sujet, corps, `ip` hachee, `createdAt`, `read`. Admin : email, `passwordHash`.
- Acceptation : schemas `.strict()` (champs inconnus refuses, anti mass-assignment), URLs limitees a http(s), longueurs bornees, slug `^[a-z0-9-]+$`.
- Tests rouges : `project schema rejects unknown field`, `project schema rejects javascript: URL`, `message schema rejects 10k body`, `slug rejects uppercase and path chars`.

### T3.2 Auth JWT cookie httpOnly
- Fichiers : `server/src/routes/auth.js`, `server/src/controllers/auth.js`, `server/src/middleware/{requireAdmin,loginLimiter,csrf}.js`, `server/tests/auth.test.js`.
- Acceptation : `POST /api/auth/login` : bcrypt compare (bcryptjs, pur JS, pas bcrypt natif), message d'erreur identique pour e-mail inconnu et mauvais mot de passe, cookie `HttpOnly; SameSite=Strict; Secure` en production, expiration courte (2 h), JWT algorithme fige HS256 et verifie avec `algorithms:['HS256']`, limiteur 5 essais/15 min, `POST /api/auth/logout` efface le cookie, protection CSRF par en-tete personnalise ou verification Origin sur les methodes d'ecriture.
- Tests rouges : `login sets httpOnly cookie and body has no token`, `login wrong password and unknown email return identical body`, `jwt alg none is rejected`, `expired jwt rejected`, `6th login attempt returns 429 with JSON body`, `write without CSRF header returns 403`, `protected route without cookie returns 401 body`.

### T3.3 API projets (publique + CRUD admin) — parallele a T3.4 apres T3.2
- Fichiers : `server/src/routes/projects.js`, `server/src/controllers/projects.js`, `server/tests/projects.test.js`.
- Acceptation : `GET /api/projects` (liste triee par `order`, filtre `?tech=`), `GET /api/projects/:slug` (404 JSON si absent), CRUD protege par `requireAdmin`, requetes Mongo construites uniquement a partir de valeurs validees (pas d'operateurs `$` acceptes : sanitisation et refus des cles commencant par `$`), pas de champs internes dans les reponses publiques.
- Tests rouges : `GET list returns seeded body sorted by order`, `GET unknown slug returns 404 JSON`, `POST without cookie returns 401`, `POST with $ne operator in filter is rejected 400`, `PUT cannot change _id or createdAt`.

### T3.4 Contact
- Fichiers : `server/src/routes/contact.js`, `server/src/controllers/contact.js`, `server/tests/contact.test.js`.
- Acceptation : `POST /api/contact` : validation Zod, champ piege honeypot (reponse 201 factice, rien stocke), limite 3 messages/heure/IP, aucun e-mail envoye (stockage seul ; SMTP = hors perimetre), contenu stocke tel quel mais echappe a l'affichage (prevu phase 5), liste `GET /api/messages` reservee a l'admin.
- Tests rouges : `valid message stored and body {ok:true}`, `honeypot filled stores nothing`, `4th message in an hour returns 429`, `invalid email returns 400 with field errors`, `GET /api/messages requires admin`.

### T3.5 Import GitHub
- Fichiers : `server/src/services/github.js`, `server/src/routes/importGithub.js`, `server/tests/github.test.js`.
- Acceptation : `POST /api/projects/import-github` (admin) ; proprietaire GitHub fige en config (`Mohamedademm`), jamais pris de la requete (anti-SSRF) ; `fetch` vers `api.github.com` uniquement, timeout 5 s, taille bornee, cache memoire 10 min, jeton GitHub optionnel via env, mappe seulement nom/langage/URL/date ; en echec reseau renvoie 502 JSON sans fuite d'erreur interne. Tests avec `fetch` mocke (aucun appel reseau reel en CI).
- Tests rouges : `import ignores owner in request body`, `import uses cache within TTL (fetch called once)`, `import maps github payload to draft projects`, `github 500 returns 502 JSON no stack`, `non-admin gets 401`.

### T3.6 Seed des 9 projets
- Fichiers : `server/src/seed/projects.seed.js`, `server/src/seed/run.js`, `server/tests/seed.test.js`.
- Acceptation : exactement 9 projets du cahier des charges (§4), slugs uniques, FR et EN non vides, chaque projet a au moins un depot ou une demo, URLs live uniquement pour AL_amin, ayoub-PFE ; idempotent (relancer = 9, pas 18) ; `run.js` refuse de s'executer si `MONGODB_URI` contient `mongodb+srv` ou `NODE_ENV=production` sans `--force-i-know`.
- Tests rouges : `seed yields 9 unique slugs`, `seed is idempotent`, `seed refuses atlas uri`, `every project has fr and en text`, `no project invents a metric without toConfirm`.

## 5. Criteres de sortie par phase (verdict Boss)
- Phase 1 : `npm ci && npm run lint && npm test && npm run build` verts, rejoues par Boss ; `git status` ne montre aucun `.env`, `node_modules`.
- Phase 2 : tests verts, critique design + accessibilite ecrite, aucune boucle d'animation en mouvement reduit.
- Phase 3 : tests verts avec CORPS verifies, `claude-security` ou relecture manuelle sur auth/import/seed, pentest uniquement sur copie locale (`localhost`), jamais Atlas ni production, avec autorisation explicite.
- Chaque verdict : docs/VERDICT_PHASE_N.md (constat, preuve, PASS/FAIL, >= 1 amelioration, reste a faire) + note memoire.

## 6. Risques
1. Pas de MongoDB local (`mongod` introuvable) : integration reelle non prouvee sans Docker (Docker Desktop instable sur cette machine) ni accord ; les tests sur depot en memoire ne valident pas les index uniques ni les requetes Mongoose.
2. App Control peut bloquer une dependance transitive native non listee : verifier `npm ls` apres installation.
3. Polices : telechargement des woff2 necessite accord ; repli systeme sinon.
4. Collision de fichiers : `App.jsx`, `env.js`, `.env.example` touches par deux phases ; regle : proprietaire unique (T1.2/T1.3), autres via Boss.
5. Express 5 / Mongoose 9 : API recentes, agents risquent d'ecrire du code Express 4 ; imposer lecture Context7 avant code.
6. Contenu seed fabrique par erreur : descriptions a valider par Mohamed avant publication.
7. Cookie `SameSite=Strict` + front/API sur domaines differents en production (Vercel/Render) : decision a trancher avant phase 9 (meme site via proxy ou `SameSite=None` + CSRF).

## 7. Ameliorations proposees
1. Ajouter un test de contrat OpenAPI minimal (schemas Zod partages client/serveur dans un paquet `shared/`) pour eviter la derive des types.
2. Script `npm run audit:deps` (`npm audit --omit=dev` + verification de l'absence de binaires natifs) execute en CI.
3. Journal d'erreurs structure (pino) avec masquage des champs sensibles, teste par un test qui echoue si un mot de passe ou un cookie apparait dans les logs.
