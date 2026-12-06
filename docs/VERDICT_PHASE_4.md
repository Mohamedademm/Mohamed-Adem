# Verdict Boss - Phase 4 (pages du portfolio avec textes provisoires)

Date : 2026-12-06. Rien n'est commite. Ce verdict n'est applique qu'avec l'accord de Mohamed.

## Constat
- T4.1 (dev) socle : i18n FR/EN, client API avec repli snapshot, registre `provisional.js` + `<Provisional/>`, Layout, routes.
- T4.2 (design) Accueil + A propos. T4.3 (design) Projets + detail. T4.4 (dev) Contact (CSRF, honeypot, etats 400/429/reseau).
- T4.5 (seo) `<Seo/>`, JSON-LD, sitemap, robots, 404 noindex. T4.6 (dev) 33 tests de parcours (`client/src/e2e/`).
- Revues independantes : design/a11y (56 captures Chrome), securite, preuves, SEO.

## Preuve
- Rejoue par Boss : `npx vitest run` dans `client/` = 19 fichiers, 186 tests verts.
- Rejoue par Boss : `grep -c example.invalid` donne robots.txt 1, sitemap.xml 13 (hote factice confirme).
- Rapportes par les agents (non rejoues par Boss) : eslint propre, `vite build` OK, mutations rouges nominatives puis restauration verifiee par `cmp` pour chaque tache (voir les comptes rendus T4.x et revue "proofs" : M1, M2, M3, R1 prouves).
- Revue securite : pas de `dangerouslySetInnerHTML`, JSON-LD echappe, CSRF client = serveur, aucun secret dans dist, rel noopener present sur les liens verifies.
- Revue design : 1 h1 et 1 main par page, pas de debordement 360-1920 px, contrastes mesures OK (hors degrades/images), focus visible, reduced-motion respecte.

## Verdicts
| Tache | Verdict | Raison |
|---|---|---|
| T4.1 | PASS | Socle teste, 7 rouges nommes. Ecarts documentes (/design hors Layout). |
| T4.2 | PASS | Mutations rouges nommees, aucun fait invente. Incident de mutation corrige (profile.js restaure). |
| T4.3 | PASS | Filtres/404/rel prouves. Le rouge signale pendant le parallele a disparu (suite finale verte). |
| T4.4 | PASS | 6 correctifs prouves rouges. Erreurs 400 serveur non affichees en detail (choix acceptable). |
| T4.5 | PASS conditionnel | Code correct, mais hreflang non fonctionnel et sitemap/robots sur hote factice : bloquant pour la mise en ligne, pas pour la phase. |
| T4.6 | PASS | 33 tests, aucun fichier de production touche, 6 mutations rouges. |
| **Global** | **PASS conditionnel** | Valable pour une phase a textes provisoires. NON publiable en production tant que SEO-1/2/3 ne sont pas traites. |

## Ameliorations proposees
1. Retirer la mention "Texte provisoire :" visible aux visiteurs (D3) ou la conditionner a DEV.
2. Prerendu statique des routes (SEO-1) avant toute publication.
3. Garde-fou CI : echec si `example.invalid` apparait dans `dist` en production.
4. Helper `safeHttpUrl` pour les href externes (S1).

## Defauts confirmes a corriger (prioritaires d'abord)
| # | Severite | Fichier | Correctif |
|---|---|---|---|
| SEO-1 | Majeur (bloque la prod) | `client/index.html`, `client/src/seo/Seo.jsx` | HTML vide sans JS : prerendre les routes (9 projets) ou migrer ; a minima meta description + noscript. Soft 404 : regle d'hebergement. |
| SEO-2 | Majeur (bloque la prod) | `client/src/seo/Seo.jsx:50-51` | hreflang tous identiques : URLs par langue (`/en/` ou `?lang=`) ou retirer hreflang. Decision requise. |
| SEO-3 / S2 | Majeur (bloque la prod) | `client/public/robots.txt`, `sitemap.xml`, `client/package.json` | Brancher `scripts/gen-sitemap.mjs` en `prebuild` avec `VITE_SITE_URL` obligatoire en prod. |
| P1 | Mineur (perimetre) | `.github/workflows/ci.yml`, `.github/dependabot.yml`, `.claude/launch.json` | Hors plan phase 4 : valider ou sortir de la phase. Ne pas les inclure dans un commit sans accord. |
| S1 | Mineur | `ProjectDetail.jsx:97,103`, `ProjectCard.jsx:9`, `api/client.js:9` | Filtrer les URL http/https uniquement + test `javascript:`. |
| S3 | Mineur | `locales/home.*.js:4`, `provisional.js`, `App.jsx:31` | Intitule "Developpeur full stack MERN" non declare : confirmer ou declarer `home.lead`. Route `/design` sous garde DEV. |
| P2 | Mineur | `locales/projects.en.js:23` | `detail.placeholder` hors prefixe `provisional.` : renommer ou ajouter un test anti "coming soon". |
| D3 | Mineur | `locales/home.fr.js`, `about.fr.js` | Prefixe "Texte provisoire" visible en prod : decision (voir ci-dessous). |
| D4 | Mineur | `client/src/components/about/skills.js` | Competences au-dela de la liste du plan : valider. |
| D2, D5, D6 | Mineur | `NotFound.jsx`, pages secondaires, `Contact.jsx` | Bouton 44 px sur la 404, taille de h1 unifiee, carte Coordonnees avec SocialLinks. |
| SEO-4, SEO-5, SEO-6, PERF-1 | Mineur | `Seo.jsx`, `ProjectDetail.jsx`, `App.jsx` | og:image provisoire ; Seo pendant chargement ; og:type website ; lazy() des routes. |

## Non prouve / non verifie
- Lint et build non rejoues par Boss (rapportes verts par les agents). Tests serveur non rejoues.
- Aucun test contre le vrai serveur (tout est mocke) ; etats 429/400 reels non vus en navigateur.
- Lecteur d'ecran, zoom 200 %, forced-colors, contrastes sur degrades/images, cibles tactiles < 44 px : non verifies.
- LCP/Lighthouse non mesures. JSON-LD non passe au Rich Results Test.
- Skills (searchfit-seo, design-critique, impeccable) non lus/lances : critique faite a la main. Pas de claude-security ni de pentest sur le build.
- Exploit `javascript:` non execute (constat par lecture).

## Contenu a fournir par Mohamed (source : `client/src/content/provisional.js`)
1. `home.intro` : texte d'accroche / presentation personnelle de l'accueil.
2. `about.bio` : biographie (quelques phrases a la premiere personne).
3. `about.photo` : photo de profil (fichier image et texte alternatif).
4. `about.education` : formation (diplomes, etablissements, annees).
5. `about.experience` : experiences (postes, employeurs, periodes, missions).
6. `about.journey` : parcours (fil de l'histoire professionnelle).
7. `about.cv` : fichier CV (PDF) a telecharger.
8. `projects.screenshots` : captures d'ecran et/ou demos des projets.
9. `projects.toConfirm` : relire et confirmer les textes des projets marques toConfirm dans le seed.
10. `contact.email` : adresse e-mail publique de contact.

Hors registre mais necessaire : domaine du site (`VITE_SITE_URL`), intitule de poste (S3), image Open Graph.

## Decisions pour Mohamed
1. Accepter ce PASS conditionnel et autoriser (ou non) le commit de la phase 4 ?
2. Langue dans l'URL (`/en/`) avec prerendu, ou retrait de hreflang ? (SEO-2)
3. Prerendu : script maison, plugin SSG, ou migration Next.js ? (SEO-1)
4. Garder le prefixe visible "Texte provisoire" ou le reserver a DEV ? (D3)
5. Valider la liste de competences etendue et l'intitule "Developpeur full stack MERN" ?
6. Valider ou retirer ci.yml / dependabot.yml / .claude/launch.json de la phase.
7. Nom de domaine final.

## Propositions suivantes
- Phase 5 : integration du contenu reel fourni (retrait progressif des entrees du registre).
- Phase 6 : prerendu + SEO production (domaine, sitemap au build, og:image, hreflang).
- Phase 7 : securite : claude-security sur le build, pentest en local isole uniquement (jamais la prod), `safeHttpUrl`.
- Phase 8 : performance (lazy routes, Lighthouse, LCP) et accessibilite (lecteur d'ecran, zoom, 44 px).
- Phase 9 : deploiement apres accord explicite (staging d'abord), puis veille et suivi.
- Ameliorations : test d'integration avec le vrai serveur sur base de test, captures responsives automatisees.
