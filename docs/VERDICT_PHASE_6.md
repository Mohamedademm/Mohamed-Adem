# Verdict Phase 6 : prerendu, langue dans l'URL, SEO de production (Boss)

Verdict non applique sans l'accord de Mohamed. Aucun commit, aucun push, aucune dependance ajoutee, aucun reseau externe. Aucun defaut n'a ete corrige par Boss : ils sont listes avec correctif propose.

## Verdict par tache

| Tache | Verdict | Raison |
|---|---|---|
| T6.2 Langue dans l'URL, hreflang, sitemap | PASS avec reserves | hreflang fr/en/x-default reciproques sur 26 pages (relecteur 3). Reserve : lien mort `/en/404/` (D1). |
| T6.3a Image OG par defaut | PASS | `/og/default.jpg` presente (38 Ko), absolue dans les meta. Reserve : pas de `og:image:width/height` ni `twitter:image` (D7). |
| T6.1 Prerendu statique | PASS avec reserves | 28 pages en 200, 1 h1, canonical, `lang` conforme, contenu visible sans JS. Reserves D1, D5, D6. |
| T6.4 Garde-fous CI et build | PASS avec reserves | 17 regles testees et reproduites ; D2 (sitemap incomplet non detecte) et D1 (exemption) a traiter. |
| T6.3b Captures des projets | EN ATTENTE | Non lancee : exige l'accord ecrit de Mohamed, URL par URL. |
| T6.5 Revue independante | Realisee (3 relecteurs distincts des auteurs) | Securite, SEO/rendu, qualite T6.4. Pas de claude-security ni Strix lances. |
| **Global** | **PASS conditionnel** | Aucun bloquant de securite ni de rendu. Avant la phase 9 : corriger D1 et D2, stabiliser D3. |

## Constat

- T6.1/T6.2 (prerendu, routes, head) : relus et rejoues par les relecteurs 2 et 3, sur dist hors repo et sur copie. Boss n'a pas rejoue le prerendu lui-meme.
- T6.4 (dev) : crees `scripts/verify-dist.mjs` et `client/src/seo/verify-dist.test.js` ; modifies `scripts/build-prod.mjs`, `client/src/seo/build-prod.test.js`, `.github/workflows/ci.yml`, `package.json` (script `verify:dist` seulement).
- Le test vit dans `client/src/seo/` et non `scripts/` comme le plan le prevoyait : accepte (vitest n'inclut que `client/src/**`, sa config est hors perimetre).

## Preuve

- Rejoue par Boss : `npm run lint` propre ; `vitest run src/seo/verify-dist.test.js src/seo/build-prod.test.js` : 2 fichiers, 28 tests verts (21 + 7). Le test reel `build:prod ne modifie aucun fichier suivi (...)` passe en 18 s.
- `grep -c rejette client/src/seo/verify-dist.test.js` = 17 : un test `verify-dist: rejette <regle>` par regle, conforme au plan. `build:prod echoue sans VITE_SITE_URL` existe (`build-prod.test.js:51`).
- `scripts/build-prod.mjs` appelle `verifyDist(...)` et `fail(...)` sur violation ; `git diff --stat` : 4 fichiers suivis modifies (37 ajouts, 4 suppressions), aucun `package-lock.json` ni `client/package.json` touche.
- Relecteur 1 : `ALLOW_PROVISIONAL=1 VITE_SITE_URL=https://exemple.test npm run build:prod` sort `build:prod OK`, 28 pages, git status identique (md5). Mutations sur copies de dist : toutes les regles detectees, en mode noindex et indexable.
- Relecteur 2 : aucune traversee de chemin (`assertSlug`, `resolveInside`), JSON-LD sans casse de `<script>` (`<` devient `<`), aucun secret dans dist (3 valeurs factices cherchees, 0 fichier), aucun `fetch` dans prerender/verify-dist, CI sans secret, `permissions: contents: read`.
- Relecteur 3 : 28 corps de pages, sitemap (26 `loc`, 13 pages x 2 langues), robots, lus sur un `node:http` local sans repli SPA ; Chrome sans JS : h1, nav et liens presents ; 404 en `noindex, follow` ; hydratation sans erreur console.
- Preuve rouge de T6.4 : les tests sont passes verts du premier coup (pas de rouge sans correctif classique). Le dev a compense par deux mutations : bad rendu inopérant (18 rouges dont les 17 `rejette`), regle 404 neutralisee (rouge `verify-dist: rejette 404 sans noindex`), restauration verifiee par cmp. Boss n'a pas rejoue ces mutations (voir NON PROUVE).

## Defauts confirmes (a corriger, non corriges ici)

| Id | Severite | Defaut | Correctif propose |
|---|---|---|---|
| D1 | Moyen | `404.html` contient `href="/en/404/"` (bascule de langue), fichier inexistant ; `scripts/verify-dist.mjs:117-118` l'exempte volontairement ("ecart connu"). Defaut T6.1/T6.2 masque par T6.4. | Masquer la bascule sur la 404 ou la pointer vers `/en/` ; retirer l'exemption `verify-dist.mjs:117-118` et son test. |
| D2 | Moyen | Completude du sitemap non verifiee alors que l'en-tete de `verify-dist.mjs:4` annonce "sitemap complet". Une page retiree, ou un sitemap indexable vide, passe (relecteur 1, MISSED). | Regle "chaque `p.url` de `listPages` est dans les `loc`" en mode indexable, avec test `verify-dist: rejette sitemap incomplet`. |
| D3 | Moyen | `npm test` rouge une fois puis vert : `i18n.journey.test.jsx` ("/fr/ : bascule EN") et `provisional.journey.test.jsx` (badge), 5 a 6 s donc timeout de 5 s sous charge. Hors diff T6.4, mais la CI est exposee. | Timeout explicite de 15 s sur ces deux fichiers (agent distinct de T6.4), ou limiter la concurrence en CI. |
| D4 | Bas | `projectLd` (`client/src/seo/jsonld.js:32`) met `repos` brut dans `sameAs`, sans `safeHttpUrl` (preuve : `javascript:alert(1)` dans le JSON-LD d'un snapshot hostile ; non exploitable a l'affichage). | Filtrer `repos` avec `safeHttpUrl`. |
| D5 | Bas | Le texte provisoire reel ("La presentation personnelle sera ajoutee", "Emplacement reserve a la photo...") est dans le HTML indexable ; la regle `verify-dist` ne cherche que "Texte provisoire". Bloque en pratique par le registre provisoire de `build:prod`. | Etendre la regle aux phrases du registre ; retirer l'exemption (D1) en meme temps. |
| D6 | Bas | `build-prod.mjs:run` transmet tout `process.env` (secrets inclus) aux enfants ; `hydrate.test.jsx:47` et `ssr-child` aussi. Rien n'atteint dist (prouve). | Liste blanche (PATH, VITE_*, HOME). |
| D7 | Bas | Trous mineurs de `verify-dist` : 404 avec canonical non rejetee, `href='...'` en guillemets simples non analyse, og:image externe en `http://` non rejetee. SEO : `Person.url` pointe sur la racine qui redirige, pas `/fr/` ; 9 descriptions de projet de 37 a 60 caracteres ; titre sans mot-cle. | Etendre les regles ; `Person.url` = `/fr/` ; allonger les descriptions (contenu, cote Clients/SEO). |
| D8 | Bas | Focus place sur `<main>` apres la bascule de langue, pas sur le lien ; U+2028 brut dans le JSON-LD ; slugs `con`/`nul`/`aux`/`com1` acceptes par `SLUG_RE` ; `readSlugs` duplique dans verify-dist sans validation. | Decision design pour le focus ; `.replace(/ /g,'\\u2028')` dans `serializeLd` ; liste noire de noms reserves Windows dans `assertSlug` ; factoriser `readSlugs`. |
| D9 | Bas | Le job CI `prod-build` ne couvre que le mode noindex (`ALLOW_PROVISIONAL: '1'` au niveau du job) ; actions en `@v4`, non epinglees par SHA. | Etape indexable sur fixture ou apres la saisie du contenu reel ; epingler par SHA si souhaite. |

## Ameliorations proposees (au moins une)

1. D2 : regle de completude du sitemap (la plus rentable, comble le seul trou de couverture majeur).
2. Ajouter un test montrant que `build:prod` sort en 1 quand `verify-dist` echoue (aujourd'hui seule la fonction est testee, pas le cablage).
3. Retirer l'exemption 404 des qu'elle est corrigee, pour que `verify-dist` verifie tous les liens sans cas particulier.

## NON PROUVE

- Le job CI `prod-build` n'a jamais tourne sur GitHub (YAML non execute).
- Les mutations rouges de T6.4 (dev) n'ont pas ete rejouees par Boss ; relecteur 1 n'a mute que des copies de dist, pas le code des tests, et n'a pas relu `verify-dist.test.js` ligne a ligne.
- `build:prod` reel jamais execute en mode indexable (seulement un build manuel hors `build:prod`, par le dev et le relecteur 1).
- Le prerendu n'a pas ete rejoue par Boss ; il repose sur les relecteurs 2 et 3.
- Pas de claude-security ni de code-review plugin lances ; relecture manuelle. Le SKILL.md de searchfit-seo n'est pas installe localement : les controles SEO viennent du plan, pas du skill.
- Pas de test sur un vrai hote, pas de Core Web Vitals, pas de test d'hydratation automatise. `/admin` n'a pas de page statique (rewrite a traiter en phase 9).
- Aucun pentest en ligne (hors perimetre, interdit).

## Decisions pour Mohamed

1. Corriger D1, D2 et D3 maintenant (recommande : petit lot, agent distinct des auteurs) ou les reporter a la phase 9.
2. Valider ou changer le focus apres bascule de langue (D8) : design.
3. T6.3b : autoriser ou non, URL par URL, les captures (seule URL live du seed : `demo.url`) ; sinon laisser les projets sans capture.
4. Valider le visuel OG genere (T6.3a) ou fournir le sien ; fournir le contenu reel pour lever le mode noindex (registre provisoire, `VITE_SITE_URL` reel).
5. Autoriser un commit de la phase 6 (6 fichiers de T6.4 non commites).

## T6.3b en attente

Non lancee : necessite l'autorisation ecrite de Mohamed pour chaque URL, des pages deja deployees et publiques, puis la validation visuelle de chaque image et du texte alternatif FR/EN.
