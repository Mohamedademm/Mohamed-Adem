# Plan Phase 8 : performances et accessibilite (Boss)

Statut : PLAN, rien n'est produit. Aucun fichier du repo n'a ete modifie par les mesures (lecture seule, dist hors repo).

## Prerequis bloquant
Lancer la phase 8 APRES le commit de la phase 7 (securite). Elle modifie client/src et server/src (arbre non commite : app.js, env.js, ContactForm possible, ProjectGallery.jsx, build-prod.mjs). Regle : ne rien lancer tant que `git status` n'est pas propre pour client/ ; sinon conflits de perimetre et risque d'ecraser des correctifs de securite. Si la phase 7 pose une CSP, T8.1 (script inline) doit s'y conformer (hash ou pas d'inline). Aucun commit/push/dependance sans accord de Mohamed.

## Constat chiffre
Perf (mobile 375x812 dpr2, CPU x4, 1,6 Mbps/150 ms, 3 runs/route, build depuis client/) :
- LCP 0,73 a 1,17 s, CLS 0, sur 4 routes : sous les seuils (2,5 s / 0,1). Pas de probleme de LCP/CLS a corriger.
- TBT 131 a 456 ms, 2 a 4 long tasks (120-280 ms, hydratation). C'est le point faible reel.
- JS initial 100-106 Ko gz par route (entree 96,2 Ko gz / 297,9 Ko brut ; GSAP 46 Ko gz, ~30 % du JS de /fr/ et /about/). CSS 5,7 Ko gz. Polices 0 fichier. Admin 6,3 Ko gz jamais precharge.
- Canvas etoiles : ~30 % du fil principal en mobile x4 (mesure gonflee, headless sans plafond rAF), extrapole ~7,5 % a 60 fps. Arret onglet cache et reduced-motion OK.
- GSAP met a opacity 0 des [data-reveal] deja visibles : clignotement (min 0,75), a confirmer a l'oeil.
- /favicon.ico 404 sur chaque page ; 1 a 2 fetch /api/projects apres hydratation.
- Non prouve : Brotli, en-tetes de cache (aucune config d'hebergeur), INP, Lighthouse, champ reel, flash de theme.

A11y (8 pages x 5 largeurs x 2 themes = 80 audits) : contraste 0 echec, cibles 0 < 44 px (sauf lien d'evitement), titres/reperes/lang/zoom/reduced-motion/focus OK. 9 defauts, 0 bloquant. Non lu : SKILL.md accessibility-audit (plugin absent), les criteres WCAG viennent de la mesure, pas du skill. Non mesure : lecteur d'ecran reel, vrai Contraste eleve Windows, texte sur cartes en verre, contenu API.

## Budget cible (a verifier apres, memes conditions de mesure)
- LCP <= 1,2 s et CLS = 0 inchanges (non-regression, pas d'amelioration visee).
- TBT /fr/ : mediane < 300 ms (actuel 342/456/379) ; long task max < 200 ms.
- JS initial gz : /fr/ <= 110 Ko avec GSAP retire de /fr/ (cible ~108 Ko hors GSAP, soit -46 Ko lazy) ; entree <= 96 Ko gz (pas de hausse). Plafond assertable en test : entree + vendor <= 100 Ko gz.
- CPU canvas : -50 % mesure a conditions egales (30 fps ou dpr 1).
- 0 requete 404 (favicon). 0 echec contraste. 0 defaut a11y Moyen restant.

## Taches (fichiers EXCLUSIFS ; un fichier n'appartient qu'a une tache)

### T8.1 Favicon, theme initial (Dev) - priorite 1, parallele
- Fichiers : client/index.html, client/public/favicon.* (a creer), client/src/components/ui/ThemeToggle.jsx, son test (nouveau : client/src/components/ui/theme.initial.test.jsx).
- Objet : favicon (+ link rel=icon), `<meta name="color-scheme">` et `theme-color`, theme initial = stockage sinon prefers-color-scheme, sans clignotement (script inline minimal OU CSS `@media (prefers-color-scheme)` sans inline si CSP stricte).
- Depend : phase 7 commitee (CSP). Decision Mohamed : l'icone (fournir un fichier ou accepter un monogramme genere).
- Acceptation : dist contient /favicon.* (200, corps image) ; 0 404 de page ; OS clair + stockage vide => data-theme light ; theme clair memorise => aucun frame sombre (mesure par capture au 1er paint).
- Tests rouges : `theme.initial.test` : "respecte prefers-color-scheme sans stockage", "applique le theme memorise avant hydratation" ; build-prod test existant doit verifier la presence du favicon (regle ajoutee a verify-dist : voir T8.9). Sans correctif : theme dark force, pas de link icon.

### T8.2 Canvas etoiles (Dev) - priorite 2, parallele
- Fichiers : client/src/components/fx/Starfield.jsx, client/src/components/fx/Starfield.test.jsx.
- Objet : plafond 30 fps (horodatage dans tick) et MAX_DPR = 1,5 voire 1 sur mobile ; conserver arret onglet cache et reduced-motion.
- Acceptation : rAF effectif <= 31/s mesure ; CPU canvas -50 % vs mesure de base (30,5 % mobile x4) ; 0 rAF en reduced-motion et onglet cache (inchange).
- Tests rouges : "limite la cadence a 30 images/s" (horloge factice : 10 frames en 100 ms => <= 3 dessins), "plafonne le DPR". Sans correctif : 10 dessins.
- Decision Mohamed (design) : acceptable visuellement a 30 fps ?

### T8.3 Revelation au defilement sans GSAP (Design + Dev) - priorite 3, sequentiel apres validation
- Fichiers : client/src/components/home/useScrollReveal.js, client/src/styles/base.css (zone reveal uniquement), tests home associes (client/src/pages/Home.test.jsx, About.test.jsx en lecture seule sauf ajout dans un NOUVEAU fichier client/src/components/home/reveal.test.jsx). package.json/lock : retrait de gsap et @gsap/react SEULEMENT apres accord explicite.
- Objet : IntersectionObserver + transition CSS ; elements deja visibles jamais mis a opacity 0 ; sans JS ou reduced-motion : visible.
- Depend : decision design de Mohamed (perdre ScrollTrigger/scrub ? garder l'effet actuel et seulement le differer ?). Option minimale : differer GSAP via requestIdleCallback.
- Acceptation : /fr/ et /about/ ne chargent plus GSAP (requete absente) ; JS /fr/ gz -40 Ko ou plus ; opacite min des elements visibles au chargement = 1 ; reduced-motion inchange.
- Tests rouges : "n'importe pas gsap", "ne masque pas un element deja dans le viewport", "revele a l'entree dans le viewport", "visible sans IntersectionObserver". Sans correctif : gsap importe, opacity 0 initiale.

### T8.4 En-tetes de cache et compression (Dev) - priorite 2, depend de l'hebergeur
- Fichiers : config d'hebergement (ex. client/vercel.json ou equivalent) et docs/SECURITE_HEBERGEMENT.md (a coordonner : fichier de la phase 7, ne le toucher qu'apres son commit).
- Objet : `Cache-Control: public, max-age=31536000, immutable` sur /assets/*, `no-cache` sur HTML, Brotli.
- Depend : hebergeur choisi par Mohamed (Vercel ? autre ?). Pas de deploiement sans accord. Verification sur copie locale ou staging, jamais la production.
- Acceptation : en-tetes lus sur reponse reelle (corps ET en-tetes) en staging ; test statique qui valide le JSON de config.
- Test rouge : "headers /assets immutables", "HTML no-cache" (sans fichier de config : echec).

### T8.5 Decoupage vendor et analyse de bundle (Dev) - priorite 3, parallele
- Fichiers : client/vite.config.js, client/src/seo/bundle-budget.test.js (nouveau).
- Objet : 1) mesurer le contenu de l'entree 298 Ko (analyse, resultat note dans le compte rendu) ; 2) manualChunks react/router (cache entre deploiements) ; 3) test de budget gz.
- Acceptation : entree + vendor <= 100 Ko gz ; 0 chunk prechargee inutile ; TBT /fr/ non degrade (mediane <= base). Si TBT non ameliore : le dire, ne pas pretendre un gain.
- Tests rouges : "budget JS initial par route" (echoue si un import lourd est ajoute a l'entree). Dependance d'analyse (visualizer) : interdite sans accord ; utiliser la sortie du build.

### T8.6 Formulaire de contact accessible (Dev) - priorite 1, parallele
- Fichiers : client/src/components/contact/ContactForm.jsx, client/src/components/contact/ContactForm.test.jsx et lotC.test.jsx (ajouts seulement).
- Objet : le focus ne se perd plus apres envoi (aria-disabled + blocage du double envoi au lieu de disabled, OU rendre le focus au bouton/statut) ; spellcheck=false sur l'e-mail ; reduire les zones aria-live (une seule region pour un envoi vide).
- Acceptation : activeElement != body apres succes, 429 et 500 (mesure reelle 1280 et 360) ; 1 seule region live annoncee a l'envoi vide ; double clic = 1 seul POST (non-regression phase 7).
- Tests rouges : "garde le focus apres succes", "garde le focus apres 429/500", "n'envoie qu'une fois en double clic", "email spellcheck off". Sans correctif : activeElement = body.
- Depend : phase 7 (ContactForm/anti-spam peut avoir change).

### T8.7 Navigation : ordre, langue, lien d'evitement (Dev) - priorite 1, parallele
- Fichiers : client/src/components/ui/Nav.jsx, client/src/i18n/LanguageToggle.jsx, client/src/layout/Layout.jsx (lien d'evitement seulement), tests correspondants (ajouts), fichiers de traduction : UN SEUL agent (celui de T8.7 si nouveau libelle, les autres tâches n'y touchent pas).
- Objet : ordre Tab = ordre visuel a 768 px (retirer `md:order-last` ou deplacer le DOM) ; libelle de la bascule FR/EN dans la langue cible (ou lang sur l'aria-label) en gardant "(EN)" dans le nom ; lien d'evitement >= 44 px.
- Acceptation : a 768 et 1280 px, ordre Tab = ordre de x croissant (mesure par script) ; cible >= 44 px ; 2.5.3 conserve.
- Tests rouges : "ordre DOM = ordre visuel", "aria-label de la bascule en langue cible", "lien d'evitement min-h-touch". Sans correctif : 3 echecs.

### T8.8 Contraste fort, forced-colors, base CSS (Design) - priorite 3, parallele
- Fichiers : client/src/components/ui/Button.jsx, client/src/styles/base.css (hors zone reveal de T8.3 : section a delimiter par commentaire avant lancement), client/src/styles/tokens.test.js (ajouts).
- Objet : bordure transparente 1-2 px (visible en forced-colors) sur Button ; `@media (forced-colors: active)` ; touch-action: manipulation ; scroll-margin-top (en-tete fixe) ; overscroll-behavior ; tabular-nums ; prefers-contrast. Option : translate="no" sur noms propres (attribut, a coordonner).
- Acceptation : capture forced-colors du bouton avec contour visible ; contraste 0 echec reconfirme (80 audits rejoues) ; reflow 320/640@2x inchange.
- Tests rouges : "Button a une bordure", "base.css contient les regles forced-colors / touch-action". Sans correctif : absentes.
- Note : conflit base.css avec T8.3 => T8.8 s'execute APRES T8.3 ou sur sections distinctes validees par Boss.

### T8.9 Garde-fous et verification finale (Boss + Dev) - sequentiel, dernier
- Fichiers : scripts/build-prod.mjs (regles verify-dist : favicon, en-tetes de config), client/src/seo/verify-dist.test.js, client/src/seo/build-prod.test.js (ajouts), docs/VERDICT_PHASE_8.md (Boss).
- Objet : rejouer les mesures perf et les 80 audits a11y a l'identique ; verdict ecrit avec cmp, noms des tests rouges et chiffres avant/apres ; claude-security sur le diff ; code-review ; accessibility-audit (installer le plugin design-skills ? decision Mohamed, sinon dire non lu).
- Depend : T8.1 a T8.8 terminees.

### Hors plan, a trancher plus tard
- Fetch /api apres hydratation (gain faible, effort moyen) : reporte tant que le contenu vient de l'API (rapport phase 4/5).
- width/height + srcset/AVIF galerie : preventif, a faire a l'arrivee des medias (ProjectGallery.jsx).
- Defaut a11y 8 (debordement a 360 px/texte x2 sur fiche projet, element non localise) : T8.10 de diagnostic seulement (client/src/pages/ProjectDetail.jsx) ; localiser d'abord, corriger ensuite si confirme.

## Ordre d'execution
0. Attendre commit phase 7 puis `git status` propre pour client/.
1. Vague A parallele (perimetres disjoints) : T8.6, T8.7, T8.1, T8.2, T8.5.
2. Vague B apres decisions de Mohamed : T8.3 (design), puis T8.8 (meme base.css), T8.4 (hebergeur), T8.10 (diagnostic).
3. T8.9 : mesures rejouees + verdict Boss.
Securite en continu pendant l'ecriture ; l'auteur ne note jamais son propre travail ; suites lancees une seule fois a la fin.

## Ce qui depend de Mohamed
- Icone/favicon (fichier ou monogramme).
- Design : 30 fps acceptable ? abandon de ScrollTrigger pour IntersectionObserver ? retrait des dependances gsap (package.json) ?
- Hebergeur (en-tetes, Brotli) et accord avant tout deploiement.
- Polices : aucune a telecharger actuellement (2 @font-face en local()). Si une police web est voulue : accord de telechargement (source, nom, taille), licence, subset woff2 + preload ; sinon rien.
- Installation du plugin design-skills (accessibility-audit) : accord requis.
- Tout commit/push.

## Non prouve (heritage des mesures)
Brotli et cache, INP, Lighthouse, champ reel, flash de theme, lecteur d'ecran, vrai Contraste eleve, fond des cartes en verre, contenu API. A mesurer en T8.9 quand possible, sinon rester listes comme non verifies.
