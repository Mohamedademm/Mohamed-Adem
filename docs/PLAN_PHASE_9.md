# Plan Phase 9 : style de l'ancien site, page Resume, page About identique, admin du contenu et du CV (Boss)

Statut : PLAN, rien n'est produit. Aucun fichier du repo hors docs/ n'a ete modifie. Auteur : Boss. Date : 2026-12-14.
Sources lues : docs/PLAN_PHASE_8.md, docs/VERDICT_PHASE_8.md, docs/ancien-site/DESIGN.md et CONTENU.md, vercel.json, server/src (app, env, csrf, routes/projects, repositories, schemas/project, controllers/auth), client/src (App.jsx, AdminRoutes.jsx, api/client.js, api/admin.js, content/profile.js, locales/about.fr.js, i18n/paths.js, seo/site.js), scripts/lib/routes.mjs.

## Demande de Mohamed (6 points)
1. Page /resume au meme style que l'ancien site.
2. Admin : ajouter, remplacer, importer, exporter, telecharger le CV.
3. Tout le contenu variable du site fonctionnel, modifiable depuis l'admin, simple.
4. Retrouver les couleurs et le style de l'ancien site.
5. Page About identique a l'ancien About.
6. Plan de travail professionnel. Contrainte : le front est sur Vercel (statique), l'API Express/Mongo n'y est pas hebergee.

## Prerequis bloquant
- Phase 8 : les commits 6fb695d (T8.7b, T8.9b), ee11b01 (T8.3, GSAP retire) et fb8e8c5 (vercel.json) traitent une partie du FAIL de VERDICT_PHASE_8. Aucun verdict de cloture n'est ecrit apres ces commits : T8.8 (scroll-padding double, prefers-contrast), T8.10 et le rejeu des 80 audits de contraste sont NON VERIFIES. T9.0 (Boss) fait ce verdict de cloture AVANT de lancer la vague 1.
- `git status` : seul `docs/ancien-site/` est non suivi. A commiter (accord Mohamed) avant la vague 1 pour que chaque tache parte d'un arbre propre.
- Aucun commit, push, deploiement, dependance ou telechargement (police, images, CV) sans accord explicite de Mohamed.

## Constat (code actuel)
- Front : React + Vite + Tailwind, i18n FR/EN par URL (`/fr/...`, `/en/...`), prerendu (`scripts/prerender.mjs`, `scripts/lib/routes.mjs` : STATIC_PATHS = `/`, `/about`, `/projects`, `/contact`), garde-fous `verify-dist`. Pas de route `/resume`. Admin phase 5 (Login, Dashboard, Projects, Messages, ConfirmDialog) decouvert par `import.meta.glob`.
- Contenu variable : seuls les projets viennent de l'API (repli sur `projects.snapshot.json`, `client/src/api/client.js`). Tout le reste est en dur : `content/profile.js` (nom, intitule, 3 liens), `locales/about.*.js` (textes provisoires, `toConfirm`), competences dans `components/about/skills.js`, Journey vide ("sera complete").
- Back : Express 5 + Mongoose + zod, cookie de session `SameSite=Strict` + `Secure` (controllers/auth.js:25-26), CSRF par en-tete `X-Requested-With` + controle `Origin` = `CLIENT_ORIGIN`, `express.json({limit:'100kb'})`, dep. memoire de test (`repositories/memory.js`). Aucun upload, aucune route CV, aucun contenu de site.
- Design : ancien = Raleway 500 seule, fond degrade #1b1429 vers #140f23, navbar #181a27, bouton #623686, ombres violettes, sombre uniquement. Nouveau = Space Grotesk + Inter, fond plat #0b0716, accent identique #c770f0, theme clair en plus (docs/ancien-site/DESIGN.md section 7).
- Contrastes recalcules par Boss (WCAG, script) : blanc sur #623686 = 8,78:1 ; #c770f0 sur #1b1429 = 5,94:1 et sur #140f23 = 6,24:1 ; #cd5ff8 sur #1b1429 = 5,59:1 ; blanc sur #181a27 = 17,27:1 ; soulignement #c95bf5 sur #181a27 = 5,18:1 (non-texte, seuil 3:1). Tous conformes AA ; l'estimation "9:1" du releve est corrigee en 8,78:1.
- `/resume` ancien = PDF `CV2025.pdf` (130 729 octets) rendu par react-pdf entre deux boutons "Download CV". Le fichier n'est PAS dans le repo et n'a pas ete lu.
- Cookie `SameSite=Strict` : si le front (xxx.vercel.app) et l'API (autre domaine) sont de sites differents, le navigateur n'enverra pas le cookie, et l'admin en ligne ne marchera pas. C'est le point d'architecture central (voir Decision D1).
- Defaut preexistant du releve : l'ancien About dit "diplome cette annee" (date du releve inconnue, nous sommes en decembre 2026) : ne pas reprendre sans confirmation. Le footer "SB", le titre "S0umyajit", les 5 projets du template et le texte tape (Freelancer, Open Source Contributor) ne sont pas a reprendre.
- Non verifie : rendu visuel de l'ancien site (aucune capture), noms des icones de competences, contenu du PDF, existence d'un hebergeur back-end, licence de la police a utiliser.

## Decisions deja prises (Mohamed delegue le meilleur choix ; a confirmer dans la section "Accord requis")
- D1 Architecture : le front reste statique sur Vercel ; l'API est hebergee ailleurs et exposee en MEME ORIGINE via `rewrites` Vercel (`/api/*` vers l'hebergeur). Le cookie `SameSite=Strict` et la verification `Origin` restent inchanges (le navigateur ne voit qu'un seul site). Pas de `SameSite=None`.
- D2 Contenu : un document unique `SiteContent` (singleton, bilingue FR/EN) en base, valide par zod strict, expose en lecture par `GET /api/site` et modifie par l'admin. Le front garde un snapshot commite (`site.snapshot.json`) pour le prerendu et le repli (meme patron que les projets). Aucun contenu inventé : textes de depart = ancien About traduit, marques `toConfirm`.
- D3 CV : envoi en corps BRUT `application/pdf` (`express.raw`, 5 Mo max), SANS multipart ni nouvelle dependance. Nom de fichier genere par le serveur. Stockage en MongoDB (collection dediee, versions conservees, derniere 3). Deux temps : "Envoyer" (brouillon, apercu admin) puis "Publier". Retour arriere en un clic.
- D4 Visionneuse : v1 = integration native du navigateur (`<object>`) dans un cadre style ancien site + boutons "Telecharger" haut et bas + repli lien si non supporte (mobile). Zero dependance, pas de worker. react-pdf/pdfjs-dist = option seulement avec accord (poids, mesure).
- D5 Style : sombre par defaut, theme clair conserve (acquis phase 8), Raleway remplace Space Grotesk + Inter, jetons de l'ancien site ajoutes (liste DESIGN.md section 7), degrade de fond, ombres violettes, navbar #181a27 avec flou 15 px.
- D6 Coordonnees : e-mail et telephone en base avec `visible:false` par defaut ; l'API publique les OMET tant que `visible` n'est pas vrai ; jamais ecrits dans le HTML prerendu (affichage au chargement cote client). Le formulaire de contact existant reste le canal par defaut.
- D7 Un seul agent par fichier ; i18n : chaque tache possede ses propres fichiers de traduction (espaces de noms nouveaux) ; l'enregistrement dans `catalog.js` est fait UNE fois par T9.6.
- D8 "Days I Code" (calendrier GitHub) : hors vague 1 ; voir risques (appel tiers).

## Accord de Mohamed requis (rien ne demarre sans ces reponses)
| # | Decision | Recommandation Boss | Bloque |
|---|---|---|---|
| A1 | Hebergeur du back-end | Option 1 ci-dessous (Render, gratuit puis payant) + MongoDB Atlas M0 | T9.12, test en ligne, import/upload en ligne |
| A2 | Publier e-mail et/ou telephone | Ne PAS publier le telephone. E-mail : non, garder le formulaire (ou e-mail dedie jetable) | T9.1 (valeur par defaut), T9.9 |
| A3 | Vrai CV : fournir le PDF (ou autoriser Boss a lire l'ancien `CV2025.pdf` pour verifier ce qu'il contient) | Mohamed envoie lui-meme le PDF via l'admin ; Boss ne le republie pas sans controle | donnees reelles, pas le code |
| A4 | Police Raleway (Google Fonts / fontsource, licence OFL) : telecharger woff2 latin + latin-ext, 2 graisses, auto-heberge | Oui, auto-heberge, taille a mesurer apres subset, budget 60 Ko max | T9.4 |
| A5 | Images de l'ancien site (avatar home-main.svg, portrait about.png, favicon) : reprendre, et ce sont bien des images a lui (le portrait est une donnee personnelle) | Reprendre seulement ce qu'il confirme comme sien | T9.7, T9.9 |
| A6 | Liste des competences et outils (noms + icone) : l'ancien site n'a que des icones sans texte, noms NON lus | Mohamed donne la liste ; sinon Boss propose celle des depots (profile.js dit deja : technologies des depots) | T9.7 |
| A7 | Calendrier "Days I Code" : oui/non | Non en v1 (appel tiers ou jeton GitHub, hors budget perf) ; remplacer par lien "GitHub" | T9.7 |
| A8 | Fond etoile : 160 points, taille 1, derive vers la droite, clic = +1 etoile, plafond 30 fps (decision phase 8 toujours ouverte) | Oui | T9.5 |
| A9 | Dependances : aucune nouvelle prevue. react-pdf, multer, ou un client S3/Blob seraient refuses sauf accord | - | - |
| A10 | Titre/etudes : "diplome cette annee" a remplacer par date ou formulation neutre ; nom de l'ecole/diplome exact | Mohamed confirme | T9.7 |
| A11 | Tout commit/push/deploiement ; plugin accessibility-audit (design-skills) a installer ou non | Installer (lecture du vrai SKILL.md par Boss d'abord) | T9.14 |

## Options d'hebergement du back-end (A1)
Contrainte : l'API est un serveur Express long (cookie de session, rate-limit en memoire, throttle de compte en memoire). Sur du serverless, ces compteurs en memoire sont remis a zero a chaque instance et ne protegent plus du brute-force.
1. **Render (service web Node) + MongoDB Atlas M0 + rewrite Vercel `/api/*`** - RECOMMANDE. Garde le code tel quel (processus unique, compteurs valides), `TRUST_PROXY` a regler (1 hop, a mesurer), HTTPS fourni, variables d'environnement hors depot. Gratuit : mise en veille apres inactivite (premier appel de 30 a 60 s, non verifie ce jour), donc l'admin est lente au reveil et les pages publiques DOIVENT rester servies par snapshot. Prix et quotas a verifier sur la page officielle le jour de la decision.
2. **Railway ou Fly.io + Atlas** : meme architecture, sans veille ou avec credit d'essai ; conditions tarifaires a verifier le jour meme (non verifie ici).
3. **Vercel Functions + Atlas** : un seul hebergeur, mais reecriture du serveur en fonctions (app.js est un `express()` : adaptable via un point d'entree unique), compteurs en memoire inefficaces (a remplacer par un stockage partage), corps limite (~4,5 Mo non verifie : doit couvrir un PDF de 5 Mo), demarrage a froid. Plus de travail et un risque securite accru : a eviter en v1.
Dans tous les cas : base `portfolio_prod` distincte de `portfolio_test`, jamais de production pour les essais, secrets uniquement dans l'hebergeur, `NODE_ENV=production`, mot de passe admin >= 12 caracteres (script `hash-password.js`). Le site public continue de fonctionner API eteinte (snapshot) : c'est une exigence testee.

## Contrat de donnees (fige ici pour permettre le travail en parallele)
`SiteContent` (tout champ texte = `{fr,en}` borne par zod, tout URL = http(s) sans identifiants ni parametre de suivi `igsh`/`utm_*`) :
`profile {name, headline, location, photoKey}` ; `home {greeting, intro[], typed[]}` ; `about {title, bio[], study, hobbies[], quote, portraitKey}` ; `skills [{id, label, group:'skill'|'tool', iconKey, order}]` ; `education [{school, degree, field, start, end|null, note}]` ; `experience [{org, role, start, end|null, summary, order}]` ; `languages [{name, level}]` ; `social [{id, label, url, order}]` ; `contact {email{value,visible}, phone{value,visible}, city}` ; `footer {text}` ; `meta {updatedAt, version}`. Limite du document : 200 Ko. Tout `iconKey` est cle d'un jeu local d'icones SVG commite (pas de balise HTML venant de la base).
`Cv` : `{id, status:'draft'|'published'|'archived', sha256, size, uploadedAt, publishedAt, bytes}` ; `GET /api/cv` (metadonnees publiques de la version publiee : taille, date, sha256) ; `GET /api/cv/file` (public, PDF publie) ; `GET /api/cv/admin` (liste), `GET /api/cv/admin/:id/file` (brouillon/archive, session), `PUT /api/cv` (corps brut, cree un brouillon), `POST /api/cv/:id/publish`, `DELETE /api/cv/:id`.
`GET /api/admin/export` (contenu + projets, SANS messages ni secrets ; `?messages=1` explicite), `POST /api/admin/import?dryRun=1|0`.

## Taches (fichiers EXCLUSIFS ; un fichier n'appartient qu'a une tache)

### T9.0 Cloture phase 8 et cadrage (Boss) - vague 0, sequentiel
- Fichiers : docs/VERDICT_PHASE_8_CLOTURE.md, docs/CONTENU_A_FOURNIR.md (ajout des questions A1 a A11).
- Objet : rejouer la suite client+serveur une fois ; verifier T8.7b/T8.8/T8.10 ; recueillir A1-A11.
- Acceptation : verdict ecrit, suites rejouees par Boss, liste des accords tranchee ou reportee noir sur blanc.
- Test : la suite complete est verte AVANT la vague 1 (reference de non-regression).

### T9.1 Modele et API du contenu du site (Dev back) - vague 1, premier de la chaine serveur
- Fichiers : server/src/models/SiteContent.js, server/src/schemas/site.js, server/src/controllers/site.js, server/src/routes/site.js, server/src/seed/site.seed.js (textes de l'ancien About traduits, `toConfirm`), server/tests/site-*.test.js. Edite aussi server/src/repositories/memory.js et index.js (contrat `site`), server/src/server.js (montage) : PROPRIETAIRE UNIQUE de ces trois fichiers jusqu'a la fin de T9.1 ; T9.2 puis T9.3 les reprennent ensuite, jamais en parallele.
- Objet : `GET /api/site` (public, `Cache-Control: no-cache` + ETag, sans `contact.*` non visible) ; `GET|PUT /api/site/admin` (session + CSRF, validation stricte, `PUT` remplace par section : pas d'ecrasement total involontaire) ; `version` incrementale (409 si ecriture sur une version perimee).
- Acceptation : le corps de `GET /api/site` ne contient JAMAIS `email.value` ni `phone.value` tant que `visible:false` (verifier le CORPS) ; refus des champs inconnus, des URL `javascript:`/`data:`, des chaines > bornes, du JSON > 200 Ko.
- Tests rouges (sans correctif : echec) : "GET /api/site omet email et phone non visibles", "PUT /api/site/admin refuse javascript: dans social", "PUT sans cookie 401", "PUT sans X-Requested-With 403", "PUT version perimee 409", "champ inconnu 400".

### T9.2 API du CV : envoi, publication, telechargement (Dev back + securite) - vague 1, apres T9.1
- Fichiers : server/src/models/Cv.js, server/src/schemas/cv.js, server/src/controllers/cv.js, server/src/routes/cv.js, server/src/middleware/pdfUpload.js, server/src/middleware/uploadLimiter.js, server/tests/cv-*.test.js ; reprend repositories/memory.js, index.js, server.js APRES T9.1.
- Regles de validation (toutes obligatoires, cote serveur uniquement) :
  - Content-Type exact `application/pdf` ; autre = 415. Taille <= 5 Mo (`express.raw({limit})`) ; 413 sinon ; corps vide 400.
  - Magic bytes : les 5 premiers octets = `%PDF-` ; `%%EOF` dans les 1024 derniers octets ; version <= 2.0.
  - Heuristique anti-actif : rejet si le fichier contient `/JavaScript`, `/JS`, `/Launch`, `/OpenAction`, `/AA`, `/EmbeddedFile` en clair. Limite ASSUMEE : une obfuscation (flux compresses, noms hexadecimaux) peut passer ; ce n'est pas un antivirus. Mitigation reelle = en-tetes de service ci-dessous.
  - Nom de fichier : jamais celui du client (pas de multipart, pas de `filename`). Nom servi genere : `CV-<slug du nom>.pdf` ; sha256 calcule cote serveur ; doublon (meme sha256 publie) = 200 sans nouvelle version.
  - Rate-limit dedie : 10 envois/heure/IP (+ compte). Session obligatoire + CSRF. Audit : journal (sans contenu) de chaque envoi/publication/suppression.
- Service : `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline` (apercu) ou `attachment` (`?download=1`), `Cache-Control: public, max-age=300, must-revalidate` + ETag sha256, `X-Robots-Tag: noindex` (deja pose sur /api). Pas de redirection ni de chemin construit depuis l'entree (aucun systeme de fichiers : octets lus en base par id). Compatibilite d'une CSP restrictive sur le PDF avec le lecteur integre : a mesurer en navigateur reel (non prouve).
- Acceptation : lire le CORPS : `GET /api/cv/file` renvoie les octets exacts envoyes (sha256 egal) ; envoi d'un `.exe`/HTML renomme en `.pdf` = 400 ; PDF de 5 Mo + 1 octet = 413 ; brouillon invisible en public ; publier une 4e version archive la plus ancienne.
- Tests rouges : "refuse un corps sans magic bytes %PDF-", "refuse un PDF contenant /JavaScript", "refuse > 5 Mo (413)", "refuse Content-Type text/html (415)", "ignore tout nom de fichier du client", "brouillon non servi en public", "GET /api/cv/file renvoie nosniff et application/pdf", "sans session 401 / sans CSRF 403", "11e envoi en une heure 429". Sans correctif (fichier absent) : tous rouges.

### T9.3 Export / import global (Dev back) - vague 1, apres T9.2
- Fichiers : server/src/routes/backup.js, server/src/controllers/backup.js, server/src/schemas/backup.js, server/tests/backup-*.test.js ; reprend server.js une derniere fois.
- Objet : export JSON (contenu + projets, `version` de format, `exportedAt`), SANS messages ni secrets ni hash admin ; `?messages=1` explicite avec avertissement (donnees de tiers). Import : validation stricte par les memes schemas zod, `dryRun=1` renvoie le diff (sections modifiees) sans ecrire, `dryRun=0` exige un jeton de confirmation renvoye par le dry-run (evite l'import involontaire), limite 1 Mo, pas de `__proto__`/cles `$`/`.` (aucun operateur Mongo injectable), remplacement atomique par section.
- Acceptation : round-trip export puis import dryRun = diff vide ; un export modifie a la main avec `{"$ne":1}` ou `__proto__` = 400 ; fichier > 1 Mo = 413.
- Tests rouges : "round-trip sans diff", "import refuse les cles $ et __proto__", "import sans dry-run prealable refuse", "export sans messages par defaut", "export sans cookie 401".

### T9.4 Style de l'ancien site : jetons, polices, composants de base (Design) - vague 1, parallele
- Fichiers : client/src/styles/tokens.css, client/src/styles/base.css, client/tailwind.config.js, client/src/styles/tokens.test.js, client/public/fonts/* (A4), client/index.html (preload d'UNE police), client/src/components/ui/Button.jsx, Card.jsx, GlassCard.jsx, Tag.jsx.
- Jetons a ajouter (noms figes pour les autres taches) : `--gradient-body`, `--section-overlay`, `--color-nav`, `--color-nav-sticky`, `--color-footer`, `--color-button`, `--color-button-hover`, `--shadow-card`, `--shadow-card-hover`, `--border-tech`, `--radius-xs`, `--scrollbar-track`, `--scrollbar-thumb`. Valeurs : DESIGN.md sections 1 a 3. Theme clair : jetons equivalents deduits, contraste verifie (accent clair #9333c9 conserve).
- Polices : Raleway (400, 500, 700 selon besoin ; tests de poids reels), `font-display: swap`, `size-adjust`/`ascent-override` sur la police de repli pour CLS = 0, pas d'`@import` externe (aucun appel Google).
- Acceptation : capture de /fr/ et /fr/projects/ a cote d'une capture de l'ancien site (la comparaison visuelle est faite par Mohamed, pas par un test) ; 0 echec de contraste (rejeu des 80 audits) ; focus visible conserve (l'ancien n'en avait pas) ; reduced-motion et forced-colors inchanges.
- Tests rouges : "tokens.css definit --gradient-body, --color-nav, --color-footer, --color-button, --shadow-card", "contraste texte blanc / --color-button >= 4.5", "contraste accent / fond >= 4.5 en sombre et clair", "aucune @import ni URL externe dans les CSS", "@font-face avec font-display swap".

### T9.5 Fond etoile, barre de navigation, pied de page (Design + Dev) - vague 1, apres T9.4 (jetons) sinon parallele avec noms figes
- Fichiers : client/src/components/fx/Starfield.jsx et son test, client/src/components/ui/Nav.jsx, client/src/layout/Footer.jsx, client/src/layout/Layout.jsx, tests correspondants (ajouts), client/src/locales/common.fr.js et common.en.js (propriete exclusive).
- Objet : etoiles = 160 points, taille 1, derive lente vers la droite (vitesse equivalente a .05), opacite clignotante, clic = +1 etoile (borne), 30 fps, arret onglet cache et reduced-motion (acquis) ; navbar fixe sticky (flou 15 px au defilement), lien actif a barre violette, lien "Resume" ajoute ; tabulation = ordre visuel conserve (regression T8.7) ; footer : "Designed and Developed by BEN AMARA Mohamed" + copyright avec le NOM (plus "SB") et l'annee courante.
- Acceptation : mesure CPU canvas en mobile x4 (non mesuree en phase 8 : a faire enfin) ; ordre Tab a 375/768/1280 ; 0 rAF en reduced-motion.
- Tests rouges : "clic ajoute une etoile et plafonne a N", "derive vers la droite", "nav contient /resume", "footer sans 'SB'", "ordre DOM = ordre visuel sous md menu ouvert".

### T9.6 Couche contenu cote client (Dev front) - vague 1, apres T9.1 (contrat fige ci-dessus)
- Fichiers : client/src/api/site.js, client/src/content/SiteContext.jsx, client/src/content/site.snapshot.json (genere), client/src/content/site.js (selecteurs, `safeHttpUrl` reutilise), scripts/gen-snapshot.mjs, client/src/i18n/catalog.js, client/src/admin/registerLocales.js (declare tous les namespaces : resume, aboutV2, adminContent, adminCv, adminBackup), tests associes.
- Objet : `getSite()` : API si corps valide, sinon snapshot (meme patron que `getProjects`) ; premier rendu = snapshot synchrone (hydratation identique cote prerendu), puis remplacement par l'API sans saut de mise en page ; `contact.*` jamais ecrit dans le snapshot (filtre au script) ; remplace `content/profile.js` (supprime ou reduit a un alias teste).
- Acceptation : API eteinte (fetch rejette) = site complet en snapshot ; corps API invalide ou vide = snapshot ; aucune valeur `email`/`phone` dans `site.snapshot.json` ; CLS 0 au remplacement.
- Tests rouges : "repli snapshot si fetch rejette", "repli si corps invalide", "snapshot sans email/phone", "URL non http(s) rejetee", "premier rendu serveur = premier rendu client".

### T9.7 Page About identique a l'ancien About (Design + Dev) - vague 2, apres T9.4, T9.6
- Fichiers : client/src/pages/About.jsx, client/src/pages/About.test.jsx, client/src/components/about/* (Intro, Skills, Journey remplaces ou supprimes ; nouveaux : KnowWho.jsx, Hobbies.jsx, Quote.jsx, SkillGrid.jsx), client/src/components/about/skills.js, client/src/locales/about.fr.js et about.en.js (propriete exclusive).
- Ordre des sections de l'ancien About (CONTENU.md) : "Know Who I'M" (presentation + ville) ; etudes ; competences ; loisirs (jeux, nouvelles experiences, voyages) ; citation ; "Professional Skillset" (grille d'icones) ; "Tools I use" ; portrait. "Days I Code" selon A7. Sections etudes/experiences/langues ajoutees seulement si remplies dans l'admin (vide = non rendu, plus de "sera complete").
- Textes FR + EN : l'ancien site est en anglais seul ; la traduction FR est a valider par Mohamed. Texte d'accueil du template ("fluent in Javascript, PHP and Go" etc.) non repris tel quel : a confirmer (A6/A10).
- Acceptation : chaque section de l'ancien About existe dans le meme ordre ; chaque icone a un nom accessible (l'ancien n'en avait pas) ; grille a 320 px sans debordement ; texte x2 sans coupure.
- Tests rouges : "ordre des sections = ordre de l'ancien About", "chaque pastille de competence a un libelle", "section vide non rendue", "donnees venues de SiteContext".

### T9.8 Page Resume (Dev front + Design) - vague 2, apres T9.2 (API) et T9.4
- Fichiers : client/src/pages/Resume.jsx, client/src/pages/Resume.test.jsx, client/src/components/resume/* (CvViewer.jsx, DownloadButton.jsx), client/src/locales/resume.fr.js et resume.en.js, client/src/App.jsx (route), scripts/lib/routes.mjs (STATIC_PATHS += '/resume'), client/src/seo/meta.js (route "resume"), client/public/sitemap.xml via scripts/gen-sitemap.mjs (ajout de la route).
- Objet : `/fr/resume/` et `/en/resume/` : titre, bouton "Telecharger le CV" haut et bas (style `--color-button`, max 250 px), cadre violet (`--section-overlay`) contenant `<object type="application/pdf" data="/api/cv/file">` avec repli lien ; etat "CV non disponible" si `GET /api/cv` = 404 ou API injoignable ; `Cache`: l'URL du PDF porte `?v=<sha8>` pour contourner le cache apres remplacement. Le HTML prerendu contient le titre, la description et le lien de telechargement (SEO), jamais les octets du PDF.
- Acceptation : page affichee avec CV publie (corps verifie : `object[data]` pointe l'API) ; sans CV ou API eteinte : message, bouton masque, 0 erreur console ; 0 chargement de bibliotheque PDF ; JS initial /fr/resume/ <= 105 Ko gz.
- Tests rouges : "affiche le bouton de telechargement avec ?v=sha", "etat sans CV", "etat API injoignable", "aucune dependance pdf dans le chunk Resume", "route /resume prerendue fr et en".

### T9.9 Accueil et contact alimentes par le contenu (Dev front) - vague 2, apres T9.6, parallele a T9.7 et T9.8
- Fichiers : client/src/pages/Home.jsx (+ test), client/src/components/home/* (Hero, SocialLinks, ...), client/src/pages/Contact.jsx (+ test), client/src/components/contact/ContactInfo.jsx (nouveau), client/src/locales/home.fr.js, home.en.js, contact.fr.js, contact.en.js (proprietes exclusives).
- Objet : nom, intitule, texte tape (remplace les 4 libelles du template par ceux saisis dans l'admin), liens sociaux, ville depuis SiteContext ; ContactInfo affiche e-mail/telephone SEULEMENT si `visible` et fourni par l'API (jamais prerendu) ; lien de contact avec pre-remplissage du sujet interdit (injection d'en-tete).
- Acceptation : aucune chaine "en dur" restante de profil (grep test) ; texte tape respecte reduced-motion (statique) ; `igsh`/`utm_` absents des liens rendus.
- Tests rouges : "aucun 'Freelancer' ni 'Open Source Contributor' en dur", "ContactInfo n'affiche rien si visible=false", "liens sans igsh".

### T9.10 Admin : editeur de contenu (Dev + Design) - vague 2, apres T9.1 et T9.6
- Fichiers : client/src/admin/pages/Content/* (index, sections : Profil, Accueil, A propos, Competences et outils, Parcours (etudes/experiences/langues), Liens et coordonnees, Pied de page), client/src/admin/validation/site.js (+ test), client/src/admin/AdminRoutes.jsx (declare Content, Cv, Backup), client/src/admin/components/AdminLayout.jsx (menu), client/src/locales/adminContent.fr.js et .en.js.
- Principe "simple" : une page, des sections repliables, FR et EN cote a cote, un seul bouton Enregistrer par section, apercu du texte tel qu'il apparaitra, champs obligatoires signales, messages d'erreur du serveur affiches champ par champ, perte de modifications non enregistrees signalee (ConfirmDialog existant), liste de competences reordonnable au clavier, suppression avec confirmation. Les cases "Publier mon e-mail / mon telephone" sont decochees par defaut avec avertissement (D6). Gestion du conflit de version (409 : "ce contenu a change, recharger").
- Acceptation : modifier un champ, enregistrer, recharger la page publique : valeur changee (corps verifie) ; toute action reste utilisable au clavier ; labels lies ; contraste admin 0 echec.
- Tests rouges : "enregistre une section et envoie la version", "affiche l'erreur du serveur sur le bon champ", "email/phone decoches par defaut", "alerte avant de quitter avec changements", "reordonne au clavier".

### T9.11 Admin : CV et sauvegarde (Dev + Design) - vague 2, apres T9.2 et T9.3
- Fichiers : client/src/admin/pages/Cv/*, client/src/admin/pages/Backup/*, client/src/api/admin.js (ajout `putRaw`/`download`, envoi du fichier en corps brut avec `X-Requested-With`), client/src/admin/pages/Dashboard/index.jsx (carte "CV actuel : date, taille"), client/src/locales/adminCv.fr.js, adminCv.en.js, adminBackup.fr.js, adminBackup.en.js, tests.
- Objet CV : zone "Choisir un fichier" (accessible au clavier, pas seulement glisser-deposer), controle local type/taille avant envoi (confort, la securite est cote serveur), brouillon + apercu, case obligatoire "J'ai verifie que ce CV ne contient que les informations que je veux rendre publiques (telephone, e-mail, adresse)", bouton Publier, liste des versions (date, taille, empreinte courte), Telecharger, Retablir une ancienne version, Supprimer (confirmation). Import/Export : Exporter le CV (telecharge le PDF publie) et Importer (= envoyer un nouveau). Sauvegarde : Exporter tout (JSON), Importer (apercu des changements puis confirmation).
- Acceptation : envoyer, previsualiser, publier, voir /resume change, retablir : parcours complet ; un fichier non PDF affiche l'erreur serveur (400/415) lisible ; 0 erreur console.
- Tests rouges : "refuse un fichier non PDF avec le message du serveur", "publier exige la case a cocher", "affiche le brouillon sans le publier", "retablir une version", "import affiche le diff avant de confirmer", "envoi en corps brut avec X-Requested-With".

### T9.12 Hebergement, proxy /api, en-tetes et CSP (Dev + Boss) - vague 3, apres accord A1
- Fichiers : vercel.json (racine), docs/DEPLOIEMENT.md (nouveau), docs/ENV.md et docs/SECURITE_HEBERGEMENT.md (ajouts), fichier de config de l'hebergeur choisi (ex. render.yaml ou server/Dockerfile : seulement si A1), `.env.example` (variables factices).
- Objet : `rewrites` `/api/:path*` vers l'URL du back-end (variable de projet, jamais en dur ni secret), repli SPA pour `/admin/*` (le prerendu ne genere pas /admin : sans rewrite vers l'index, l'admin donne 404 sur Vercel), CSP en Report-Only puis bloquante (`default-src 'self'`, `object-src 'self'` pour le PDF integre, `frame-ancestors 'none'`, `connect-src 'self'`, pas d'inline, aucun tiers), `Permissions-Policy`, `Cross-Origin-Opener-Policy`, noindex sur /admin. `CLIENT_ORIGIN` = domaine du front, `TRUST_PROXY` a mesurer.
- Acceptation (STAGING uniquement, jamais production, avec accord) : `curl` des CORPS et en-tetes ; login admin depuis le domaine du front fonctionne (cookie envoye) ; PDF servi avec nosniff ; `/admin/` direct = 200 ; API eteinte = site public intact ; mesure de la limite de taille du proxy sur un PDF de 5 Mo (non prouvee ce jour).
- Tests rouges : test statique "vercel.json a le rewrite /api et le repli /admin", "CSP presente et sans unsafe-inline", "aucun secret dans le depot" (hygiene existante repo-hygiene.test.js).

### T9.13 SEO, prerendu et garde-fous du contenu dynamique (SEO) - vague 3, apres T9.7 a T9.9
- Fichiers : scripts/prerender.mjs, scripts/verify-dist.mjs, client/src/seo/jsonld.js, client/src/seo/head.js, tests seo/verify-dist.test.js, jsonld.test.js (ajouts), client/src/locales/seo* si existants.
- Objet : prerendu avec `site.snapshot.json` (contenu a jour au moment du build ; le contenu modifie dans l'admin apres le build apparait au chargement via l'API : decision documentee, pas de reconstruction automatique) ; page /resume dans le sitemap et les hreflang ; JSON-LD Person (nom, intitule, `sameAs` = liens sociaux) SANS e-mail ni telephone ; `verify-dist` : refus d'un e-mail ou d'un numero dans `dist/`, de `igsh=`, de `utm_`, de la chaine "S0umyajit" ; /admin et /api en noindex.
- Option (accord requis) : hook de deploiement Vercel appele depuis le bouton "Publier le site" de l'admin (jeton stocke dans l'hebergeur API ; hors v1 par defaut).
- Tests rouges : "verify-dist rejette un e-mail dans le HTML", "rejette igsh=", "rejette S0umyajit", "sitemap contient /fr/resume/ et /en/resume/", "JSON-LD sans telephone".

### T9.14 Securite, pentest local, qualite et verdict (Boss) - derniere, sequentielle
- Fichiers : docs/VERDICT_PHASE_9.md, docs/PENTEST_PHASE_9.md (traces sans secret).
- Securite en continu : relecture de chaque Edit/Write de T9.2, T9.3, T9.10, T9.11, T9.12 par un agent different de l'auteur (secrets, injection, auth, crypto, dependances, `npm audit`).
- Pentest : claude-security (quorum 2/3) sur le diff, puis essais dans un conteneur jetable ou une copie locale uniquement, avec accord ecrit de Mohamed : PDF malforme, PDF a `/JavaScript` obfusque, polyglotte PDF/HTML servi avec nosniff, bombe de decompression, envoi 5 Mo + 1, boucle d'envois (rate-limit), CSRF sans en-tete, import avec `$ne`/`__proto__`, brute-force du login (throttle de compte), enumeration de versions de CV par id, `?download=1` avec injection d'en-tete, XSS stockee dans chaque champ du contenu (rendu React + `<` dans JSON-LD). Strix et tout pentest : jamais la production.
- Qualite : code-review ; design-critique comparant ancien/nouveau (captures) ; accessibility-audit (si plugin accorde, A11 ; sinon dit "non lu") ; rejeu des mesures perf et des 80 audits ; chaque test rouge rejoue sans correctif en citant son nom, restauration verifiee par cmp.
- Acceptation : verdict ecrit au format Boss (constat, preuve, PASS/FAIL, ameliorations, non prouve) ; memoire mise a jour ; jamais applique sans accord.

## Ordre d'execution et parallelisme
0. T9.0 (Boss) : cloture phase 8, reponses A1-A11 utiles (A1 peut attendre la vague 3).
1. Vague 1 : serveur en chaine T9.1 -> T9.2 -> T9.3 (fichiers partages repositories/server.js : jamais en parallele) ; EN PARALLELE front : T9.4 (style), puis T9.5 ; T9.6 des que le contrat T9.1 est merge. Securite en continu sur T9.2.
2. Vague 2 (apres T9.1, T9.2, T9.4, T9.6) : T9.7, T9.8, T9.9, T9.10 en parallele (fichiers disjoints) ; T9.11 apres T9.2 et T9.3.
3. Vague 3 : T9.12 (apres A1) et T9.13 (SEO, apres les pages) ; staging.
4. T9.14 : mesures, pentest local, verdict. Suites lancees une seule fois a la fin, cibles pendant le travail. L'auteur ne note jamais son propre travail.
Pages sans API (T9.4, T9.5, T9.7 hors donnees) avancent meme si A1 n'est pas tranche ; seul le test en ligne de l'admin attend l'hebergeur.

## Budget performance et accessibilite
- LCP <= 1,2 s et CLS = 0 sur /fr/, /fr/about/, /fr/resume/, /fr/projects/, /fr/contact/ (memes conditions que la phase 8 : mobile 375x812, CPU x4, 1,6 Mbps/150 ms, 3 passes). TBT /fr/ mediane < 300 ms (phase 8 : 96 ms apres correctifs, cause non isolee).
- JS initial gz : entree + vendor <= 100 Ko (acquis 96,4) ; chaque route <= 105 Ko ; aucun chunk PDF ; chunks admin Content, Cv, Backup <= 15 Ko gz chacun, jamais precharges ; `site.snapshot.json` <= 20 Ko gz (a mesurer).
- Police : <= 60 Ko woff2 au total, 1 seul `preload`, `font-display: swap` avec repli ajuste (CLS 0). 0 requete 404, 0 requete vers un tiers (Google Fonts, GitHub, CDN) : test de verify-dist.
- Remplacement snapshot -> API : 0 saut de mise en page (CLS 0 mesure).
- A11y : 0 echec de contraste (80 audits rejoues + nouvelles pages), cibles >= 44 px, focus visible, ordre Tab = ordre visuel, nom accessible de toute icone, `lang` correct par page, formulaire d'envoi du CV utilisable au clavier et annonce de l'etat (progression, erreur) par une seule region live, reflow 320 px, texte x2, forced-colors. PDF integre : alternative textuelle = lien de telechargement toujours present (un PDF non balise est inaccessible a un lecteur d'ecran : le dire dans la page admin).

## Risques et parades
- Upload PDF (fichier actif, polyglotte, bombe) : voir T9.2 ; parade principale = service avec `nosniff` + type fige + aucune execution serveur + taille bornee ; heuristique non fiable seule (assume). Option ulterieure : analyse ClamAV dans l'hebergeur (non incluse).
- Stockage : octets en base (pas de disque ephemere de l'hebergeur) ; quota Atlas M0 (512 Mo) a surveiller : 4 versions x 5 Mo = 20 Mo max.
- RGPD / donnees personnelles : e-mail, telephone et adresse du CV sont des donnees personnelles de Mohamed publiees volontairement ; les messages du formulaire sont des donnees de tiers (export desactive par defaut). Visiteurs UE : RGPD ; residence en Tunisie : loi organique 2004-63 (a verifier juridiquement, non verifie). Case de confirmation obligatoire avant publication d'un CV. Mention de confidentialite pour le formulaire : hors phase, a decider. Le LinkedIn contient deja un identifiant public ; `igsh` retire.
- Prerendu et contenu dynamique : le HTML prerendu est fige au build ; une modification admin apparait apres chargement (API) mais pas dans le HTML indexe tant qu'on ne reconstruit pas. Parade : snapshot regenere avant chaque deploiement (`gen-snapshot`), hook de deploiement en option (option T9.13, accord requis). Risque d'incoherence snapshot/API visible (flash) mitige par test CLS.
- Cookie et origine : rewrite meme-origine (D1). Si Mohamed prefere un sous-domaine d'API, il faudra un domaine propre (non verifie : domaines vercel.app et render.com sont des sites distincts) ; ne jamais passer en `SameSite=None` sans CSRF renforce.
- Render gratuit : veille, premier appel lent ; les pages publiques ne dependent pas de l'API (snapshot). Compteurs de rate-limit en memoire : un seul processus.
- Faux positifs de tests : les tests "classe presente" sont interdits (lecon phase 8) ; chaque test rouge doit echouer sur un comportement reel, et la preuve "rouge sans correctif" est rejouee par Boss.
- Portee : 6 demandes en 14 taches ; un seul agent par fichier ; aucune tache sans verdict. Si un budget est tenu en echec, la tache est refusee, pas negociee.
- Fidelite visuelle : le rendu de l'ancien site n'a pas ete capture ; la validation finale du style est visuelle, par Mohamed, sur captures cote a cote (non automatisable).

## Ce qui n'est PAS dans cette phase
Calendrier "Days I Code" (A7), blog, import de photos depuis l'admin (images commitees d'abord), visionneuse PDF avec rendu page par page, antivirus, double authentification admin, deploiement en production, nom de domaine.

## Non prouve a ce jour
Rendu visuel de l'ancien site ; contenu du CV ; noms des icones ; tarifs/quotas/veille des hebergeurs ; limite de taille d'un corps via le rewrite Vercel ; compatibilite CSP et lecteur PDF integre ; comportement du lecteur PDF sur mobile ; poids reel de Raleway apres subset ; cause du gain de TBT de la phase 8 ; mesures CPU canvas.
