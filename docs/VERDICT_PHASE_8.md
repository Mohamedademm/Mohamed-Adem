# VERDICT PHASE 8 - Performances et accessibilite (T8.1 a T8.10)

Auteur : Boss. Date : 2026-12-13. Aucun commit, aucune dependance ajoutee, aucune production touchee. Le verdict n'est pas applique : rien ne se fusionne sans accord de Mohamed.

## Constat
- Commite (572c996) : T8.1, T8.6, T8.7. Arbre non commite : T8.2 (Starfield), T8.5 (vite.config.js + bundle-budget.test.js), T8.8 (Button.jsx, base.css, tokens.test.js), T8.10 (ProjectDetail.jsx + test), T8.9 partie code (scripts/verify-dist.mjs + verify-dist.test.js).
- Non faites : T8.3 (GSAP, decision design en attente), T8.4 (en-tetes de cache/Brotli, hebergeur non choisi ; ni `client/vercel.json` ni `client/dist/_headers`).
- Les auteurs ne notent pas leur travail : mesures, revue securite et code-review faites par des agents distincts des auteurs ; Boss a relu les lignes citees ci-dessous.

## Preuve
- Rejoue par Boss (cible, une fois) : `npm test --workspace client -- src/seo/verify-dist.test.js src/styles/tokens.test.js src/components/fx/Starfield.test.jsx src/pages/ProjectDetail.overflow.test.jsx src/components/ui/nav.t87.test.jsx` = 5 fichiers, 60/60 verts. Suite complete client rapportee par la code-review : 52 fichiers, 508 verts (non rejouee par Boss).
- Relu par Boss : `client/src/styles/base.css:88-91` (`scroll-padding-top` sur html) ET `:104-106` (`scroll-margin-top` sur `[id]`), meme variable `--header-offset` jamais definie ailleurs (grep client/src : uniquement base.css) ; `base.css:114-118` (`:root` specificite 0,1,0 dans `prefers-contrast`) contre `tokens.css:3` et `:30` (`:root[data-theme=...]`, 0,2,0, et le theme est toujours pose) ; `Nav.jsx:41-57` (DOM : `<ul>` avec `order-last` sous md, puis `<div>` des actions/bouton menu).
- Securite : revue du diff HEAD~2 + arbre non commite : PASS, aucune vulnerabilite critique/haute/moyenne. `theme-init.js` externe, valeur de localStorage validee ; JSON-LD seul script sans `src` (`<` echappe, `jsonld.js:38`) ; `favicon.svg` statique.
- Mesures (build frais, Chrome headless, mobile 375x812 dpr2, CPU x4, 1,6 Mbps/150 ms, 3 passes, gzip local) : voir tableau.
- verify-dist (T8.9 code) : 5 tests rouges sans le code, par nom : "rejette favicon non declare", "rejette favicon declare sans fichier dans dist", "rejette theme-init.js absent du dist", "rejette page sans script externe theme-init.js", "rejette script inline (hors JSON-LD)". Mutation (regles favicon et script inline neutralisees) : 3 rouges ; restauration verifiee par cmp (rapport de l'agent ; non rejoue par Boss). verify-dist + build-prod : 34 verts.

## Chiffres avant / apres
| Mesure | Avant (plan) | Apres | Cible | Statut |
|---|---|---|---|---|
| LCP 4 routes | 0,73-1,17 s | 0,64-0,89 s | <= 1,2 s | atteint |
| CLS | 0 | 0 (12 passes) | 0 | atteint |
| TBT /fr/ (mediane) | 379 ms | 96 ms | < 300 ms | atteint (cause non isolee) |
| Long task max /fr/ | 120-280 ms | 93-107 ms | < 200 ms | atteint |
| JS initial gz /fr/ | 100-106 Ko | 148,1 Ko (GSAP charge) | <= 110 Ko | NON atteint (T8.3 non faite) |
| /about/ | 100-106 Ko | 143,1 Ko | idem | NON atteint |
| /projects/, /contact/ | 100-106 Ko | 101,8 / 99,0 Ko | - | stable |
| Entree + vendor gz | entree 96,2 Ko | 13,4 + 83,0 = 96,4 Ko | <= 100 Ko | atteint |
| Favicon / 404 | 404 par page | 200 image/svg+xml, 0 404 sur 26 pages | 0 | atteint |
| CPU canvas | ~30 % (mobile x4) | non mesure | -50 % | NON prouve |
| Debordement 360 px, texte x2 | defaut | 0 sur 36 cas | 0 | observe, cause non localisee |
| Focus apres envoi | body | reste sur le bouton (succes, 429, 500, 400 ; 1280 et 360) | != body | atteint |
| Theme clair memorise | non prouve | aucun frame sombre du site | - | atteint (methode screencast, limites) |
| Contraste (80 audits) | 0 echec | NON rejoue | 0 | NON reconfirme |

## Verdict par tache
- **T8.1 Favicon et theme initial : PASS (reserves).** Favicon 200, 0 x 404, theme clair memorise sans frame sombre, script externe compatible CSP. Reserves : `<meta name="theme-color">` suit seulement `prefers-color-scheme` et pas le theme memorise ; `ThemeToggle.initial()` duplique la logique de `theme-init.js` (deux sources de verite) ; `theme-init.js` sans empreinte de hash (risque de cache perime).
- **T8.2 Canvas etoiles : PASS du code, acceptation NON PROUVEE.** Plafond 30 images/s, `MAX_DPR` abaisse ; le test 60 Hz (28 a 31 dessins) est solide. Mais "plafonne le DPR" relit la constante (tautologique), "limite la cadence" ne verrait pas un bug de rattrapage ; le -50 % de CPU n'est pas mesure ; decision design (30 fps, etoiles floues en dpr 1 sur ecran 3x) non validee.
- **T8.3 GSAP : NON LIVREE.** Budget JS /fr/ et /about/ non atteint (148/143 Ko). Bloquee par la decision design.
- **T8.4 Cache/Brotli : NON LIVREE.** Bloquee par le choix d'hebergeur.
- **T8.5 Decoupage vendor : PASS (reserves).** Budget 96,4 Ko <= 100 Ko. Reserves : le test "gsap reste hors du JS initial" passe sans correctif (GSAP deja importe dynamiquement ; GSAP reste telecharge apres affichage) = faux sentiment de couverture ; le decoupage ne reduit pas le total, pas de gain de TBT a revendiquer ; le test lance un `vite build` complet (timeout 180 s) et alourdit la suite.
- **T8.6 Formulaire : PASS.** Focus conserve (mesure reelle 1280 et 360 px), double clic = 1 POST (anti double envoi par `inFlight`, ref synchrone), 1 seule region live, `spellcheck="false"`.
- **T8.7 Navigation : FAIL (regression sous md).** A 768 et 1280 px l'ordre Tab suit x croissant et le lien d'evitement fait 44 px. Mais sous md, `<ul order-last>` visuellement apres le bouton de menu alors que le DOM le met avant : l'ordre de focus contredit l'ordre visuel (WCAG 2.4.3), exactement le defaut qu'on voulait corriger. `nav.t87.test.jsx` ne teste que le cas large.
- **T8.8 Contraste fort / forced-colors / base CSS : FAIL.** (1) `scroll-padding-top` + `scroll-margin-top` s'additionnent : 10 rem de decalage sur chaque ancre/focus pour un en-tete qui n'est pas fixe, avec `--header-offset` indefinie. (2) `prefers-contrast: more` ne s'applique jamais (specificite 0,1,0 contre 0,2,0). (3) `overscroll-behavior-y: none` sur html desactive le pull-to-refresh partout, alors que le plan visait les zones defilantes. (4) Regle `forced-colors` `button { border-color }` trop large, `a[class*='min-h-touch']` fragile. Les tests ne verifient que la presence de mots-cles. Bouton principal : bordure 1 px visible en forced-colors (emulation) ; 80 audits de contraste non rejoues, contraste non reconfirme.
- **T8.9 Garde-fous : PASS partiel (code seul).** 4 regles verify-dist avec tests rouges nommes. Reserve : la regle "script inline interdit" cassera le build si le prerendu injecte un jour un script inline legitime (a documenter). Non fait : regles d'en-tetes de config (depend de T8.4), 80 audits a11y, accessibility-audit (plugin non installe, decision Mohamed), rouge sans correctif non rejoue par Boss.
- **T8.10 Debordement fiche projet : FAIL (preuve).** Le plan imposait "localiser d'abord". `break-words` a ete ajoute sans localisation de l'element ; le test verifie seulement la classe CSS (ne peut pas echouer sur un vrai debordement). Observe : 0 debordement sur 36 cas apres correctif, mais pas de mesure "avant" : causalite non prouvee.

## Verdict global : FAIL (non fusionnable en l'etat)
Raisons : trois regressions ou defauts reels dans le code non commite/commite (T8.7 mobile, T8.8 double decalage 10 rem, T8.8 prefers-contrast mort), T8.10 sans diagnostic, budget JS /fr/ non tenu faute de T8.3. Les elements PASS (T8.1, T8.5, T8.6, partie code T8.9, securite) peuvent etre gardes. Aucune vulnerabilite de securite : pas de veto securite.

## Ameliorations proposees (concretes)
1. T8.8 : supprimer `scroll-padding-top` OU `scroll-margin-top` (ou ne les poser qu'une fois l'en-tete fixe, avec `--header-offset` definie) ; ecrire un test qui verifie qu'une seule des deux regles existe.
2. T8.8 : cibler `:root[data-theme]` dans `@media (prefers-contrast: more)` ; ajouter un test qui calcule le sélecteur effectif ; restreindre `overscroll-behavior` aux conteneurs defilants.
3. T8.7 : placer le bouton de menu avant la liste dans le DOM (ou retirer `order-last` en dessous de md) ; ajouter un test sous md (ordre DOM = ordre visuel, menu ouvert).
4. T8.10 : mesurer d'abord (script `scrollWidth > clientWidth` a 360 px, element nomme), puis ecrire le test sur cet element, avec rouge sans `break-words` si c'est bien la cause.
5. T8.5 : remplacer le test gsap par une assertion sur les requetes reseau de /fr/ une fois T8.3 faite ; deplacer le test de build dans un projet vitest separe.
6. Securite : CSP en `Content-Security-Policy-Report-Only` puis bloquante apres controle navigateur ; `theme-init.js` servi en `no-cache` ; ajouter a verify-dist un controle d'absence de `<style>` et d'attributs `on*=`.
7. T8.1 : faire suivre le `theme-color` au theme memorise (mise a jour par `theme-init.js`).

## Reste a faire et non prouve
- Non prouve : CPU canvas (-50 %), Brotli et en-tetes de cache, INP, Lighthouse, champ reel, lecteur d'ecran, vrai mode Contraste eleve Windows (emulation seule), 80 audits de contraste, clignotement GSAP sur elements visibles, CSP en navigateur reel, cause du gain de TBT (T8.2, bruit entre machines, ou autre), flash de theme au-dela du screencast.
- Mesure "avant" non rejouee (chiffres du plan, machine inconnue). Hashes du build mesure (`index-DJr-wdFV`, `vendor-react-DemYoUaM`) differents d'un build anterieur modifie en cours de route par un autre processus : `client/dist` doit etre reconstruit avant toute conclusion definitive.
- Rouge sans correctif non rejoue par Boss pour T8.8, T8.10 et T8.9 (rapport de l'agent seulement). Pas de `npm audit` ni de scan claude-security.

## Decisions en attente de Mohamed
1. Design : 30 fps acceptable ? dpr 1 sur mobile (etoiles floues) ?
2. T8.3 : abandonner ScrollTrigger pour IntersectionObserver ? retirer `gsap`/`@gsap/react` de package.json ? ou seulement differer GSAP (requestIdleCallback) ?
3. Hebergeur (en-tetes, Brotli, CSP) pour T8.4 ; aucun deploiement sans accord.
4. Installer le plugin design-skills (accessibility-audit) ?
5. `overscroll-behavior-y: none` global voulu ou non ?
6. Accord pour corriger T8.7/T8.8/T8.10 (agent de correction) puis commit ; tout commit/push.
