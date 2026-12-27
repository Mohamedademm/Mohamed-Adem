# Verdict Phase 9 (Boss) - style ancien site, Resume, About, admin contenu et CV

Date : 2026-12-15. Plan : docs/PLAN_PHASE_9.md. Rien n'est applique sans l'accord de Mohamed. Rien n'est commite (HEAD = f53c200, vagues 1 et 2 ; la vague 3 est dans l'arbre de travail).

## VERDICT GLOBAL : FAIL (phase non cloturable)
Raisons : 2 defauts bloquants verifies (crash de l'About, `client/dist` ecrase par un build de developpement), plusieurs criteres d'acceptation non prouves (rendu navigateur, mesures de perf, rouge sans correctif), accords A1, A4, A6 en attente. Securite : PASS (pas de critique ni d'eleve).

## Constat
- T9.12 (hebergement, en-tetes, CSP) et T9.13 (garde-fous SEO) livres par deux agents Dev/SEO ; securite (sondes locales supertest, sans reseau ni Mongo) et qualite (revue HEAD~1..HEAD, lecture seule) par deux agents independants. Les auteurs n'ont pas note leur travail.
- Les resultats ci-dessous sont ceux des agents. Boss a relu la source pour 3 points critiques (preuves) ; il n'a PAS rejoue lui-meme les suites dans ce cycle : les chiffres de tests sont ceux rapportes par l'agent qualite.

## Preuve (verifiee par Boss dans le code)
- Crash About : `client/src/components/about/Journey.jsx:36-38` rend `{l.name}` et `{l.level}` bruts, alors que le schema serveur impose `{name: loc, level: loc}` (`server/src/schemas/site.js:64`, rapporte par la qualite) et que l'admin enregistre `{fr,en}`. React leve "Objects are not valid as a React child" (reproduit par l'agent qualite avec `renderToString`). Aucun ErrorBoundary dans `client/src`. Le test `About.test.jsx:32` utilise des chaines (contrat faux), donc vert par accident.
- dist de dev : `client/src/seo/build-prod.test.js:62` lance le build avec `{ ...process.env, VITE_SITE_URL, ALLOW_PROVISIONAL }` dans le vrai `client/dist` ; sous vitest NODE_ENV=test est herite. Mesure de l'agent qualite : vendor-react 469 Ko brut / 142,6 Ko gz apres la suite, contre 261,8 Ko / 83,3 Ko apres un build prod.
- PDF : `server/src/controllers/cv.js:38` sert `Content-Security-Policy: default-src 'none'; sandbox`. Compatibilite avec la visionneuse `<object>` de /resume non prouvee (aucun navigateur).
- Suites rejouees par l'agent qualite (une fois, racine) : client 671 verts ; serveur 243 verts, 1 ignore. T9.13 : 55 tests verts (verify-dist 43, jsonld 5, build-prod). T9.12 : 5 tests `hosting.test.js` verts.

## PASS / FAIL par tache
| Tache | Verdict | Raisons principales |
|---|---|---|
| T9.0 Cloture phase 8, A1-A11 | FAIL | Aucun `docs/VERDICT_PHASE_8_CLOTURE.md` dans le depot ; A1-A11 non tranches ; seule reference de non-regression = rejeu a posteriori par la qualite (671 + 243 verts). |
| T9.1 API contenu du site | PASS | `GET /api/site` ne laisse pas sortir e-mail/telephone masques ; 401 sans session, 403 sans CSRF/origine ; cles `__proto__`, `$`, pointees refusees (sondes securite). Reserve : rouge sans correctif non rejoue ; F7 (e-mail `a@b.co?bcc=...` accepte cote serveur). |
| T9.2 API du CV | PASS (reserves) | Limites taille/type/encodage, 415 avant lecture, limiteur coupe au 11e envoi, ids invalides indistinguables. F1 : filtre actif contourne par noms hex (`/J#53`, `/Open#41ction`...) et `/GoToR`, `/SubmitForm`, `/RichMedia`, `/XFA` : limite assumee au plan, mitigee par nosniff + sandbox, a durcir. F3 : 304 relit 5 Mo en base (`getBytes` appele 2 fois pour 2 requetes). F2 : sandbox CSP a tester. |
| T9.3 Export / import | FAIL | `server/src/controllers/backup.js:203-205` ecrit le site puis `replaceAll` des projets sans retour arriere (plan : remplacement atomique) ; une liste de projets vide supprime tous les projets (F6, non prouve sans vrai Mongo). Points tenus : jeton lie au contenu/etat, rejeu refuse, 709 Ko rejete en 91 ms. F5 : `JWT_SECRET` reutilise comme cle HMAC. |
| T9.4 Style, jetons, polices | FAIL | Raleway non livree (A4) : rendu reel = Arial via repli aux metriques estimees. `--section-overlay` seulement sur /resume ; `--color-footer` jamais utilise ; `background-attachment: fixed` (base.css:58) non mesure. Acceptation (capture cote a cote, contraste rejoue) non realisee. Aucune police ni lib PDF dans dist (OK), CSS 7,1 Ko gz (OK). |
| T9.5 Fond etoile, Nav, Footer | FAIL | `layout/Footer.jsx:1,18` lit `PROFILE` fige, pas `useSite()` ; la section admin "Pied de page" n'est lue par aucun composant. Soulignement du lien actif 2 px (`Nav.jsx:84`) au lieu de 5 px, pas d'etat au survol. CPU canvas mobile x4 non mesure (demande depuis la phase 8). |
| T9.6 Couche contenu client | PASS (reserves) | Snapshot sans e-mail/telephone, filtre cote client verifie par l'agent qualite. CLS 0 au remplacement non mesure ; snapshot `skills: []` provoque le repli ci-dessous (voir T9.7). |
| T9.7 About identique | FAIL | Bloquant B1 (crash dès qu'une langue est saisie). `SkillGrid.jsx:16` retombe sur `FALLBACK_SKILLS` (JS, TS, Flutter, MQTT...) publie dans le HTML prerendu, contredit la bio (A6). `iconKey` obligatoire ignore, monogrammes ambigus (NE/NO, TY/TA). Portrait vers `/images/<cle>` : `client/public/images/` n'existe pas. Tests faibles : `About.test.jsx:94` (lit le monogramme aria-hidden), `:122` ("classe presente", interdit par le plan). |
| T9.8 Page Resume | FAIL (acceptation non prouvee) | Budget respecte : /fr/resume/ 99,7 Ko gz (<= 105), chunk Resume 1,1 Ko, aucune lib PDF dans dist. Mais visionneuse PDF non prouvee en navigateur (sandbox, F2), bouton affiche a l'etat `init` puis retire (risque CLS non mesure, plan = CLS 0), lien de repli "nouvel onglet" sans `target="_blank"`, textes `unavailable` FR/EN divergents, menu "CV"/"Resume" vs titre "Resume". |
| T9.9 Accueil et contact | FAIL | `HERO_STACK` reste en dur dans `Hero.jsx` (acceptation : aucune chaine de profil en dur). e-mail/telephone absents du snapshot (OK). |
| T9.10 Admin editeur de contenu | FAIL | Pas de garde de navigation interne (seul `beforeunload`, `Content/index.jsx:70`) alors que le plan exige ConfirmDialog. A11y : texte sr-only "Replier/Deplier" dans le nom du bouton d'accordeon (nom contradictoire avec `aria-expanded`, `index.jsx:39`), saut h2 vers h4 (`SectionEditor.jsx:137`), zone live qui change de role (`:156`), pas d'annonce du nouvel ordre. Lecture du code, non rejoue. |
| T9.11 Admin CV et sauvegarde | FAIL | `Cv/index.jsx:279` : `setSelectedId` ne remet pas `confirmPublish` a false : on peut publier un autre brouillon sans re-cocher la case de confirmation (garde-fou RGPD du plan ; lecture, non rejoue). `Backup/index.jsx:13-27` : table `LOCAL` fr/en en dur qui contourne le catalogue i18n. Zones live montees avec leur texte (annonce non garantie). |
| T9.12 Hebergement, CSP, en-tetes | PASS (partie statique) ; tache NON close | `vercel.json` valide ; repli `/admin`, CSP Report-Only sans `unsafe-inline` hors `style-src-attr`, Permissions-Policy, COOP, noindex et no-store sur /admin ; `render.yaml` inactif sans secret ; 4 tests rouges sur 5 avant correctif, mutation `unsafe-inline` rouge (nom : "CSP en Report-Only, sans unsafe-inline hors style-src-attr, sans inline script"), `cmp` OK. Manque : rewrite `/api` (attend A1 ; le plan exigeait un test "rewrite /api present", remplace ici par un test qui l'interdit), staging jamais teste (aucun curl), limite de taille du proxy non mesuree, `/admin/` = 200 non verifie. |
| T9.13 SEO et garde-fous | PASS | 12 tests ajoutes ; 7 rouges sous mutation (e-mail, telephone, igsh=, utm_, S0umyajit, JSON-LD Person, sameAs non sur) ; `/resume` dans sitemap fr/en ; `verify-dist` OK sur le vrai dist en ALLOW_PROVISIONAL=1. Reserves : mutation non rejouee sur les 2 regles `/api` (rouges vus avant correctif seulement) ; JS exempte (un e-mail n'est detecte que dans le HTML prerendu) ; `Disallow: /api` non exige. |
| T9.14 Securite, pentest, qualite, verdict | FAIL (incomplet) | Securite locale PASS (docs/PENTEST_PHASE_9.md). Non fait : claude-security quorum 2/3, Strix en conteneur jete (accord requis), accessibility-audit (A11), design-critique avec captures, 80 audits de contraste, mesures LCP/CLS/TBT, rouge sans correctif de chaque test. |

## Chiffres
- JS initial gz : entree 15,6 Ko + vendor-react 83,0 Ko = 98,5 Ko (budget 100 : marge 1,5 Ko) ; /fr/resume/ 99,7 ; /fr/about/ 102,2 ; /fr/ environ 108,9 Ko (budget route 105 : DEPASSE, ecart avec HEAD~1 non mesure, a traiter).
- Securite : aucun critique/eleve ; F1, F2, F3 faibles ; F4-F8 informatifs ; aucun secret dans le diff.
- Tests : client 671, serveur 243 (1 ignore), T9.12 5, T9.13 55.

## Non prouve / non verifie
Rendu navigateur (visionneuse PDF, Raleway, comparaison avec l'ancien site) ; LCP, CLS, TBT, CPU canvas ; comportement sur un vrai MongoDB (import non atomique, projets vides) ; compteurs de rate-limit multi-instances ; en-tetes derriere l'hebergeur, `/admin/` = 200, taille du proxy sur 5 Mo ; defauts 12 a 15 de la revue (lecture du code, non rejoues) ; rouge sans correctif de la phase entiere ; `seo.test.jsx` (echoue depuis la racine, `public/sitemap.xml` introuvable ; non investigue). Boss n'a pas rejoue les suites ce cycle. `client/dist` contient actuellement un build de developpement : le reconstruire avant toute mesure ou livraison.

## Decisions en attente de Mohamed (A1-A11) et propositions
- A1 hebergeur back-end : propose Render + Atlas M0 ; debloque le rewrite `/api`, le staging, T9.12 complete, F2.
- A2 e-mail/telephone : ne pas publier le telephone ; e-mail non (formulaire). T9.13 refuse tout `mailto:` par defaut : confirmer.
- A3 vrai CV : Mohamed l'envoie par l'admin ; Boss ne le republie pas sans controle.
- A4 Raleway auto-hebergee (OFL, <= 60 Ko) : oui recommande ; ferme l'ecart design majeur (T9.4).
- A5 images (portrait, avatar, favicon) : reprendre seulement ce qu'il confirme comme sien ; le portrait actuel pointe vers un fichier absent.
- A6 liste de competences : recommande de RETIRER `FALLBACK_SKILLS` et de ne rien afficher tant que la liste est vide ; Mohamed fournit la liste.
- A7 Days I Code : non en v1 (lien GitHub).
- A8 fond etoile (160 points, 30 fps) : oui ; mesure CPU a faire.
- A9 dependances : aucune nouvelle ; refus react-pdf/multer/S3 sauf accord.
- A10 titre/etudes : formulation neutre ou date a confirmer.
- A11 commit/push/deploiement et plugin accessibility-audit : aucun commit sans demande ; installer apres lecture du vrai SKILL.md par Boss.
- Decisions issues des agents : confier a Dev F1, F3, F7 (test rouge d'abord) ; `Disallow: /api` dans `gen-sitemap.mjs` + `robots.txt` puis exigence dans `verify-dist` ; ajouter snapshot/contenu admin dans `docs/DEPLOIEMENT.md` ; CSP bloquante apres observation (retirer d'abord le style en ligne `pointer-events:none`) ; HSTS une fois le domaine https fixe ; pentest dynamique en conteneur jete (accord ecrit).

## Ameliorations proposees (ordre de correction)
1. B1 : `Journey.jsx` lit `name`/`level` localises `{fr,en}` (cle stable sans objet) ; corriger la fixture de `About.test.jsx` ; ajouter un test aller-retour "payload admin -> rendu About" ; ErrorBoundary par route publique.
2. B2 : `build-prod.test.js` construit vers un `tmpdir` avec `NODE_ENV=production`, sans toucher `client/dist` ; test qui echoue si dist contient "Rendered more hooks".
3. Retirer `sandbox` du CSP du PDF ou le prouver en navigateur (Chrome, Firefox, mobile) ; ajouter un test sur l'en-tete ; repondre 304 avant `getBytes` (F3).
4. Import atomique par section (ou transaction) et refus d'une liste de projets vide sans confirmation explicite ; cle HMAC dediee (F5).
5. Footer et `site.footer.text` via `useSite()` ; `confirmPublish` remis a false au changement de brouillon ; i18n Backup via le catalogue ; garde de navigation interne par ConfirmDialog.
6. Remplacer les tests "classe presente" (`About.test.jsx:122`) et le test monogramme (`:94`) par des tests de comportement, puis rejouer les mutations "rouge sans correctif" et verifier par `cmp`.
7. Mesurer /fr/ (108,9 Ko gz vs budget 105) et LCP/CLS/TBT/CPU canvas sur un build prod propre.

## Memoire
Verdict et decisions NON encore enregistres dans claude-mem / memory : a faire apres validation de Mohamed, pour eviter de redemander les memes accords.

## Addendum 2026-12-25 (Boss, relecteur independant)

Le verdict du 2026-12-15 ci-dessus reste comme historique ; cet addendum le met a jour. Rien n'est commite ni applique sans l'accord de Mohamed.
Rejoue par moi : client 10 fichiers cibles 102/102 ; serveur `backup-api` + `admin-hash-password` 36/36 ; eslint sur les 7 derniers fichiers modifies sans erreur. Suite complete non rejouee par moi (rapportee par la session principale : client 701, serveur 250 + 1 ignore). Rouge sans correctif NON rejoue par moi.

### Derniers correctifs (tentative de refutation)
- Garde UNC (`checkOutDir`) : PASS. Sonde : `\\?\`, `\\.\` vers les sources, `\\127.0.0.1\c$`, `\\?\UNC\`, casse differente : tous refuses. Limite : un projet situe sur un partage reseau verrait tout `BUILD_PROD_OUTDIR` refuse.
- `projectsWritten` avant `replaceAll` : PASS (reserve). Si l'echec n'a rien ecrit, l'ancienne liste est reecrite : contenu identique, mais `updatedAt` change, une ecriture admin concurrente peut etre ecrasee, et base indisponible = audit `rollback-failed` a tort. Non prouve sur vrai MongoDB.
- Attente robots (`/api/`, `/admin`) : PASS (conforme a `gen-sitemap.mjs:43` et `verify-dist.mjs:188-190`).
- Processus asynchrones : PASS. Code de sortie et stderr propages. Mineur : un echec de lancement (code texte, stderr vide) perd son message.
- Timeout 30 s `hash-password` : PASS.
- Secrets et donnees personnelles : PASS sur recherche par motifs (e-mails, telephones et mots de passe trouves = valeurs de test factices ; l'URL LinkedIn publique de `seo.test.jsx:120` n'est pas ajoutee par ce diff). Pas un scan claude-security.

### Constats bloquants
- B1 crash About : PASS (`Journey.jsx` utilise `pick` ; test "aller-retour : payload valide du schema serveur" vert ; `RouteErrorBoundary`).
- B2 `client/dist` ecrase : PASS (build de test vers un tmpdir, `NODE_ENV=production`, empreinte de `client/dist` verifiee, vendor-react < 350 Ko ; `build-prod.test.js` 12/12).

### Taches qui etaient FAIL
| Tache | Verdict | Preuve / reste |
|---|---|---|
| T9.0 | FAIL | Pas de `docs/VERDICT_PHASE_8_CLOTURE.md`, cloture non faite. |
| T9.3 | PASS (reserves) | Projets puis site avec restauration, liste vide refusee sans drapeau lie au jeton ; `backup-api` 30/30. MongoDB reel non teste ; F5 non revu. |
| T9.4 | FAIL | Raleway (A4), overlay, couleur pied de page, capture et contraste non traites. |
| T9.5 | FAIL | Pied de page corrige (`contentFromSite.test.jsx`, "Footer : lit footer.text...") ; soulignement nav et CPU canvas ouverts. |
| T9.7 | FAIL | B1 et repli de competences corriges ; comparaison visuelle, `iconKey`, monogrammes et test de classe (`About.test.jsx:123`) ouverts. |
| T9.8 | FAIL | `/resume` : visionneuse PDF et CLS non prouves en navigateur. |
| T9.9 | PASS | `HERO_STACK` retire ; 3 tests "Hero : ..." verts. |
| T9.10 | FAIL | Garde de navigation interne et sr-only corriges (Content 14/14) ; bouton Precedent non garde, saut h2 vers h4 (`SectionEditor.jsx:137`) et zone live a role variable (`:156`) ouverts. |
| T9.11 | FAIL | Confirmation de publication liee a la version (2 tests Cv ajoutes, verts) ; table `LOCAL` en dur dans `Backup/index.jsx:13` et zones live ouvertes. |
| T9.14 | FAIL | claude-security quorum 2/3, Strix, accessibilite, captures, mesures, rouge sans correctif non faits. |

### VERDICT GLOBAL : FAIL pour la cloture de la phase 9
Aucun defaut bloquant trouve dans les derniers correctifs : un commit intermediaire est acceptable si Mohamed le demande, sans declarer la phase terminee.

### Reste ouvert
A4 Raleway, overlay, couleur du pied de page, soulignement nav, captures et mesures navigateur, contraste, T9.0, bouton Precedent, budget /fr/ (dernier chiffre 108,9 Ko gz pour 105, non remesure ; verifier aussi le seuil 110 evoque), MongoDB reel, rewrite `/api` (A1) et staging, plantage intermittent du pool Vitest (`ERR_IPC_CHANNEL_CLOSED`, suite complete pas fiable a 100 %).

### Ameliorations proposees
1. `backup.js` : ne restaurer que si la liste relue differe de l'instantane (supprime la reecriture et la fausse alerte quand rien n'a ete ecrit), avec un test "replaceAll echoue sans ecrire : aucune seconde ecriture".
2. Isoler les tests qui construisent (`build-prod`, `prerender`, `hydrate`) dans un projet Vitest execute en serie, pour traiter le plantage sous charge.
