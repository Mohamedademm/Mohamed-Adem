# Verdict des correctifs phase 4

Source : dossier des lots A/B/C et 3 revues (regression, securite, design-SEO). Boss n'a pas rejoue les suites lui-meme : les chiffres sont ceux des agents/relecteurs.

## Statut par defaut
| # | Statut | Preuve |
|---|---|---|
| SEO-1 | PARTIEL | `index.html` : description, OG par defaut (`data-seo-default`, retires au montage), noscript (relecteur design-SEO). Pas de prerendu : le HTML reste vide sans JS hors noscript. |
| SEO-2 | CORRIGE | hreflang retire de `Seo.jsx` ; test « aucun hreflang... » ; 0 hreflang mesure en build prod. |
| SEO-3 / S2 | CORRIGE | `scripts/build-prod.mjs` + `npm run build:prod` : exige https hors example.invalid, echoue si registre provisoire non vide, scan de `dist`. 4 tests rouges sans correctif (noms cites par lot A), `cmp` ok ; 3 mutations rejouees par la revue regression. Effet de bord F1 (voir restants). |
| SEO-4 | CORRIGE | `<Seo>` noindex pendant le chargement de `ProjectDetail` ; test « titre et robots definis des le chargement (noindex)... » rouge sans correctif. |
| SEO-5 | CORRIGE | og:type `website` partout ; test mute. |
| SEO-6 (og:image) | REPORTE | Aucun element dans le dossier : non traite. |
| S1 | CORRIGE | `content/safeUrl.js` branche dans `api/client.js`, `ProjectCard`, `ProjectDetail` ; 8 tests rouges sur mutation (revue securite : 15 entrees). Reserves S1/S2 de la revue (voir restants). |
| S3 | CORRIGE | `/design` limite a DEV (absent du build prod, test « hors DEV : /design est une 404 ») ; `PROFILE.headline` documente + test de coherence. |
| P1 | REPORTE | `ci.yml`, `dependabot.yml`, `launch.json` inchanges ; decision de perimetre a Mohamed. |
| P2 | CORRIGE | `provisional.placeholder` au registre ; test anti « a venir / coming soon » hors `provisional.*`. |
| D2 | CORRIGE | 404 en `NavButton`, 44 px mesures ; `lotC.test.jsx` rouge sans correctif. |
| D3 | CORRIGE | Prefixe « Texte provisoire » uniquement en DEV via `useT` ; test « hors DEV : texte sans prefixe... ». |
| D4 | CORRIGE | Libelle « Technologies utilisees dans mes projets » FR/EN ; liste `skills.js` inchangee : validation du contenu a Mohamed. |
| D5 | CORRIGE | `.page-title` : 32/41,6/48 px mesures sur 4 pages ; test lotC. |
| D6 | CORRIGE | `SocialLinkList` dans Contact ; test lotC rouge sans correctif. |
| PERF-1 | PARTIEL | 6 pages en `lazy()`, fallback `role=status` (test mute). Mais regression D1 : CLS 0,114 a 0,330 sur 6 pages sur 8 (fallback min-h 50vh). |

## Verdict global : PASS avec reserves (non publiable en l'etat)
Aucune regression bloquante rapportee (client 226/226, serveur 90 + 1 ignore, lint et build OK, par la revue regression). La publication reste bloquee par les decisions ci-dessous et SEO-1.

## Defauts restants (priorises)
1. SEO-1 : pas de prerendu (HTML vide pour les robots sans JS) - bloque la prod.
2. D1 (majeur) : CLS du fallback Suspense `App.jsx` (`PageFallback`) ; fixer la hauteur ou precharger les chunks.
3. F1 : `build:prod` reecrit `client/public/robots.txt` et `sitemap.xml` (suivis) ; ecrire dans `dist` ou restaurer + test.
4. SEO-6 : og:image absent. P1 : perimetre CI non tranche.
5. Mineurs : S1 (renvoyer `new URL().href`, refuser user:pw@), S2 (`media[].src` non filtre), S4 (point final dans l'hote), D2-revue (liens-titres des cartes 27 px).

## Non prouve
Rendu navigateur de `ProjectDetail` ; canonical et og:url avec vraie URL ; contrastes en valeur ; tests contre un vrai serveur ; historique git et `.env` pour les secrets ; SKILL.md searchfit-seo non lu (lot A de memoire) ; 21 captures sur 24 non relues (lot C).

## Ameliorations proposees
- Faire ecrire `gen-sitemap` dans `dist` pendant `build:prod` et ajouter un test « git status propre apres build ».
- Donner au `PageFallback` la hauteur `100vh - header - footer` et mesurer le CLS (cible < 0,1).

## Decisions pour Mohamed
- Langue dans l'URL (`/en/` ou `?lang=`) + prerendu statique : hreflang reintroduit seulement avec ce choix.
- Nom de domaine definitif (`VITE_SITE_URL`) ; sans lui `build:prod` echoue.
- Contenu : vider les 12 entrees provisoires (11 + `projects.placeholder`), valider l'intitule et les competences, fournir l'og:image ; valider ou sortir `ci.yml`/`dependabot.yml`/`launch.json`.
